import { and, asc, eq, inArray, isNull, lt, max } from "drizzle-orm";
import { localDateKey } from "@contracts/dates";
import {
  backlogItems,
  routineDates,
  routineGenerationRuns,
  routineRules,
  users,
} from "@db/schema";
import { getDb } from "../queries/connection";
import { log } from "./logger";

async function failedRecoveryDates(userId: string, today: string) {
  const runs = await getDb()
    .select({
      date: routineGenerationRuns.localRunDate,
      success: routineGenerationRuns.success,
    })
    .from(routineGenerationRuns)
    .where(
      and(
        eq(routineGenerationRuns.userId, userId),
        lt(routineGenerationRuns.localRunDate, today)
      )
    )
    .orderBy(asc(routineGenerationRuns.createdAt));
  const failed = new Set<string>();
  for (const run of runs) {
    if (run.success) failed.delete(run.date);
    else failed.add(run.date);
  }
  return [...failed];
}

export async function generateRoutineInstancesForUser(
  userId: string,
  today: string,
  options: { recovery?: boolean; recordRun?: boolean } = {}
): Promise<number> {
  const db = getDb();
  try {
    const recoveryDates = options.recovery
      ? await failedRecoveryDates(userId, today)
      : [];
    const targetDates = [today, ...recoveryDates];
    const created = await db.transaction(async tx => {
      const candidates = await tx
        .select({
          id: routineDates.id,
          scheduledDate: routineDates.scheduledDate,
          title: routineRules.title,
        })
        .from(routineDates)
        .innerJoin(routineRules, eq(routineDates.routineId, routineRules.id))
        .leftJoin(backlogItems, eq(backlogItems.routineDateId, routineDates.id))
        .where(
          and(
            eq(routineRules.userId, userId),
            eq(routineRules.enabled, true),
            inArray(routineDates.scheduledDate, targetDates),
            isNull(backlogItems.id)
          )
        )
        .orderBy(asc(routineDates.scheduledDate), asc(routineDates.id));
      if (candidates.length === 0) return 0;

      const [position] = await tx
        .select({ maximum: max(backlogItems.sortOrder) })
        .from(backlogItems)
        .where(
          and(
            eq(backlogItems.userId, userId),
            eq(backlogItems.status, "active")
          )
        );
      let sortOrder = position.maximum ?? 0;
      let createdCount = 0;
      for (const candidate of candidates) {
        sortOrder += 10;
        const inserted = await tx
          .insert(backlogItems)
          .values({
            userId,
            routineDateId: candidate.id,
            content: candidate.title,
            dueDate: candidate.scheduledDate,
            sortOrder,
          })
          .onConflictDoNothing()
          .returning({ id: backlogItems.id });
        createdCount += inserted.length;
      }
      return createdCount;
    });

    if (options.recordRun) {
      await db.insert(routineGenerationRuns).values([
        {
          userId,
          localRunDate: today,
          reason: "scheduled" as const,
          success: true,
        },
        ...recoveryDates.map(date => ({
          userId,
          localRunDate: date,
          reason: "recovery" as const,
          success: true,
        })),
      ]);
    }
    return created;
  } catch (error) {
    if (options.recordRun) {
      await db.insert(routineGenerationRuns).values({
        userId,
        localRunDate: today,
        reason: "scheduled",
        success: false,
        errorMessage: "惯例待办生成失败，将自动重试",
      });
    }
    throw error;
  }
}

export async function generateTodayQuietly(userId: string, today: string) {
  try {
    await generateRoutineInstancesForUser(userId, today);
  } catch (error) {
    log.error("routine generation failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function runScheduledGeneration() {
  const db = getDb();
  const owners = await db
    .select({ userId: routineRules.userId, timezone: users.timezone })
    .from(routineRules)
    .innerJoin(users, eq(routineRules.userId, users.id))
    .where(eq(routineRules.enabled, true))
    .groupBy(routineRules.userId, users.timezone);

  for (const owner of owners) {
    const today = localDateKey(new Date(), owner.timezone);
    try {
      const [completed] = await db
        .select({ id: routineGenerationRuns.id })
        .from(routineGenerationRuns)
        .where(
          and(
            eq(routineGenerationRuns.userId, owner.userId),
            eq(routineGenerationRuns.localRunDate, today),
            eq(routineGenerationRuns.reason, "scheduled"),
            eq(routineGenerationRuns.success, true)
          )
        )
        .limit(1);
      if (completed) continue;
      const created = await generateRoutineInstancesForUser(
        owner.userId,
        today,
        { recovery: true, recordRun: true }
      );
      if (created > 0) {
        log.info("routine backlog instances generated", { count: created });
      }
    } catch (error) {
      log.error("routine generation failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

let workerTimer: NodeJS.Timeout | null = null;

export function startRoutineWorker() {
  if (workerTimer) return;
  void runScheduledGeneration().catch(error => {
    log.error("routine worker failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  });
  workerTimer = setInterval(
    () => {
      void runScheduledGeneration().catch(error => {
        log.error("routine worker failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    },
    60 * 60 * 1000
  );
  workerTimer.unref();
}
