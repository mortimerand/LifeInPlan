import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { isDateKey, localDateKey } from "@contracts/dates";
import {
  nextRoutineDate,
  sortRoutineDates,
  validateGeneratedDatesRetained,
  validateRoutineDates,
} from "@contracts/routines";
import { backlogItems, routineDates, routineRules } from "@db/schema";
import { generateTodayQuietly } from "./lib/routines";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

const titleSchema = z.string().trim().min(1, "惯例名称不能为空").max(200);
const dateSchema = z.string().refine(isDateKey, "日期格式应为 YYYY-MM-DD");
const datesSchema = z
  .array(dateSchema)
  .max(366, "一个惯例最多设置 366 个日期")
  .refine(dates => validateRoutineDates(dates) === null, "惯例日期不能重复")
  .transform(sortRoutineDates);

async function findRoutine(userId: string, id: string) {
  const [routine] = await getDb()
    .select()
    .from(routineRules)
    .where(and(eq(routineRules.id, id), eq(routineRules.userId, userId)))
    .limit(1);
  if (!routine) {
    throw new TRPCError({ code: "NOT_FOUND", message: "惯例不存在" });
  }
  return routine;
}

export const routinesRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    const today = localDateKey(new Date(), ctx.user.timezone);
    await generateTodayQuietly(ctx.user.id, today);
    const db = getDb();
    const [rules, dateRows] = await Promise.all([
      db
        .select()
        .from(routineRules)
        .where(eq(routineRules.userId, ctx.user.id))
        .orderBy(asc(routineRules.createdAt), asc(routineRules.id)),
      db
        .select({ date: routineDates, instanceId: backlogItems.id })
        .from(routineDates)
        .innerJoin(routineRules, eq(routineDates.routineId, routineRules.id))
        .leftJoin(backlogItems, eq(backlogItems.routineDateId, routineDates.id))
        .where(eq(routineRules.userId, ctx.user.id))
        .orderBy(asc(routineDates.scheduledDate)),
    ]);
    const counts = { enabled: 0, disabled: 0 };
    const routines = rules.map(rule => {
      const rows = dateRows.filter(row => row.date.routineId === rule.id);
      const dates = rows.map(row => row.date.scheduledDate);
      counts[rule.enabled ? "enabled" : "disabled"] += 1;
      return {
        ...rule,
        dates,
        nextDate: rule.enabled ? nextRoutineDate(dates, today) : null,
        generatedTotal: rows.filter(row => row.instanceId).length,
      };
    });
    return { routines, counts, today };
  }),

  get: authedQuery
    .input(z.object({ id: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const today = localDateKey(new Date(), ctx.user.timezone);
      await generateTodayQuietly(ctx.user.id, today);
      const routine = await findRoutine(ctx.user.id, input.id);
      const rows = await getDb()
        .select({ date: routineDates, instance: backlogItems })
        .from(routineDates)
        .leftJoin(backlogItems, eq(backlogItems.routineDateId, routineDates.id))
        .where(eq(routineDates.routineId, routine.id))
        .orderBy(asc(routineDates.scheduledDate));
      return {
        routine,
        today,
        dates: rows.map(row => ({ ...row.date, instance: row.instance })),
        generatedTotal: rows.filter(row => row.instance).length,
      };
    }),

  create: authedQuery
    .input(z.object({ title: titleSchema, dates: datesSchema }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const routine = await db.transaction(async tx => {
        const [created] = await tx
          .insert(routineRules)
          .values({ userId: ctx.user.id, title: input.title })
          .returning();
        if (input.dates.length > 0) {
          await tx.insert(routineDates).values(
            input.dates.map(scheduledDate => ({
              routineId: created.id,
              scheduledDate,
            }))
          );
        }
        return created;
      });
      await generateTodayQuietly(
        ctx.user.id,
        localDateKey(new Date(), ctx.user.timezone)
      );
      return routine;
    }),

  update: authedQuery
    .input(z.object({ id: z.uuid(), title: titleSchema, dates: datesSchema }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db.transaction(async tx => {
        const [routine] = await tx
          .select()
          .from(routineRules)
          .where(
            and(
              eq(routineRules.id, input.id),
              eq(routineRules.userId, ctx.user.id)
            )
          )
          .limit(1)
          .for("update");
        if (!routine) {
          throw new TRPCError({ code: "NOT_FOUND", message: "惯例不存在" });
        }
        const existing = await tx
          .select({ date: routineDates, instanceId: backlogItems.id })
          .from(routineDates)
          .leftJoin(
            backlogItems,
            eq(backlogItems.routineDateId, routineDates.id)
          )
          .where(eq(routineDates.routineId, routine.id));
        const generatedDates = existing
          .filter(row => row.instanceId)
          .map(row => row.date.scheduledDate);
        const retentionError = validateGeneratedDatesRetained(
          generatedDates,
          input.dates
        );
        if (retentionError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: retentionError });
        }
        const submitted = new Set(input.dates);
        const removable = existing
          .filter(
            row => !row.instanceId && !submitted.has(row.date.scheduledDate)
          )
          .map(row => row.date.id);
        if (removable.length > 0) {
          await tx
            .delete(routineDates)
            .where(
              and(
                eq(routineDates.routineId, routine.id),
                inArray(routineDates.id, removable)
              )
            );
        }
        const currentDates = new Set(
          existing.map(row => row.date.scheduledDate)
        );
        const added = input.dates.filter(date => !currentDates.has(date));
        if (added.length > 0) {
          await tx.insert(routineDates).values(
            added.map(scheduledDate => ({
              routineId: routine.id,
              scheduledDate,
            }))
          );
        }
        await tx
          .update(routineRules)
          .set({ title: input.title, updatedAt: new Date() })
          .where(
            and(
              eq(routineRules.id, routine.id),
              eq(routineRules.userId, ctx.user.id)
            )
          );
      });
      await generateTodayQuietly(
        ctx.user.id,
        localDateKey(new Date(), ctx.user.timezone)
      );
      return findRoutine(ctx.user.id, input.id);
    }),

  setEnabled: authedQuery
    .input(z.object({ id: z.uuid(), enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const [routine] = await getDb()
        .update(routineRules)
        .set({ enabled: input.enabled, updatedAt: new Date() })
        .where(
          and(
            eq(routineRules.id, input.id),
            eq(routineRules.userId, ctx.user.id)
          )
        )
        .returning();
      if (!routine) {
        throw new TRPCError({ code: "NOT_FOUND", message: "惯例不存在" });
      }
      if (input.enabled) {
        await generateTodayQuietly(
          ctx.user.id,
          localDateKey(new Date(), ctx.user.timezone)
        );
      }
      return routine;
    }),
});
