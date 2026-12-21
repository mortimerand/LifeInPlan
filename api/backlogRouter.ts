import { and, asc, count, desc, eq, max, ne } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { partitionBacklog, validateBacklogReorder } from "@contracts/backlog";
import { isDateKey, localDateKey } from "@contracts/dates";
import {
  DEFAULT_VISIBLE_LIMIT,
  ITEM_STATUSES,
  type ItemStatus,
} from "@contracts/types";
import {
  backlogItems,
  goals,
  routineDates,
  routineRules,
  userSettings,
} from "@db/schema";
import { generateTodayQuietly } from "./lib/routines";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

const dateSchema = z.string().refine(isDateKey, "日期格式应为 YYYY-MM-DD");
const contentSchema = z.string().trim().min(1, "待办正文不能为空").max(2000);
const statusSchema = z.enum(ITEM_STATUSES);

async function visibleLimitFor(userId: string): Promise<number> {
  const [settings] = await getDb()
    .select({ limit: userSettings.backlogVisibleLimit })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return settings?.limit ?? DEFAULT_VISIBLE_LIMIT;
}

export const backlogRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    await generateTodayQuietly(
      ctx.user.id,
      localDateKey(new Date(), ctx.user.timezone)
    );
    const db = getDb();
    const [items, visibleLimit] = await Promise.all([
      db
        .select({
          item: backlogItems,
          goalTitle: goals.title,
          routineTitle: routineRules.title,
          routineDate: routineDates.scheduledDate,
        })
        .from(backlogItems)
        .leftJoin(goals, eq(backlogItems.goalId, goals.id))
        .leftJoin(routineDates, eq(backlogItems.routineDateId, routineDates.id))
        .leftJoin(routineRules, eq(routineDates.routineId, routineRules.id))
        .where(
          and(
            eq(backlogItems.userId, ctx.user.id),
            eq(backlogItems.status, "active")
          )
        )
        .orderBy(asc(backlogItems.sortOrder), asc(backlogItems.id)),
      visibleLimitFor(ctx.user.id),
    ]);
    return partitionBacklog(
      items.map(row => ({
        ...row.item,
        goalTitle: row.goalTitle,
        routineTitle: row.routineTitle,
        routineDate: row.routineDate,
      })),
      visibleLimit
    );
  }),

  ended: authedQuery.query(({ ctx }) =>
    getDb()
      .select()
      .from(backlogItems)
      .where(
        and(
          eq(backlogItems.userId, ctx.user.id),
          ne(backlogItems.status, "active")
        )
      )
      .orderBy(desc(backlogItems.updatedAt), desc(backlogItems.id))
  ),

  create: authedQuery
    .input(
      z.object({
        content: contentSchema,
        dueDate: dateSchema.optional(),
        goalId: z.uuid().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      return db.transaction(async tx => {
        if (input.goalId) {
          const [goal] = await tx
            .select({ id: goals.id })
            .from(goals)
            .where(
              and(
                eq(goals.id, input.goalId),
                eq(goals.userId, ctx.user.id),
                eq(goals.status, "active")
              )
            )
            .limit(1);
          if (!goal) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "目标不存在或已结束",
            });
          }
        }
        const visibleLimit = await visibleLimitFor(ctx.user.id);
        const [position] = await tx
          .select({
            total: count(),
            maximum: max(backlogItems.sortOrder),
          })
          .from(backlogItems)
          .where(
            and(
              eq(backlogItems.userId, ctx.user.id),
              eq(backlogItems.status, "active")
            )
          );
        const [item] = await tx
          .insert(backlogItems)
          .values({
            userId: ctx.user.id,
            content: input.content,
            dueDate: input.dueDate,
            goalId: input.goalId ?? null,
            sortOrder: (position.maximum ?? 0) + 10,
          })
          .returning();
        return {
          item,
          placement:
            position.total >= visibleLimit
              ? ("remaining" as const)
              : ("visible" as const),
        };
      });
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.uuid(),
        content: contentSchema,
        dueDate: dateSchema.nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [item] = await getDb()
        .update(backlogItems)
        .set({
          content: input.content,
          dueDate: input.dueDate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(backlogItems.id, input.id),
            eq(backlogItems.userId, ctx.user.id),
            eq(backlogItems.status, "active")
          )
        )
        .returning();
      if (!item) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "待办不存在或已结束",
        });
      }
      return item;
    }),

  reorder: authedQuery
    .input(
      z.object({
        itemIds: z.array(z.uuid()).min(1).max(5000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db.transaction(async tx => {
        const existing = await tx
          .select({ id: backlogItems.id })
          .from(backlogItems)
          .where(
            and(
              eq(backlogItems.userId, ctx.user.id),
              eq(backlogItems.status, "active")
            )
          )
          .for("update");
        const validationError = validateBacklogReorder(
          existing.map(item => item.id),
          input.itemIds
        );
        if (validationError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: validationError,
          });
        }
        for (const [index, id] of input.itemIds.entries()) {
          await tx
            .update(backlogItems)
            .set({ sortOrder: (index + 1) * 10 })
            .where(
              and(eq(backlogItems.id, id), eq(backlogItems.userId, ctx.user.id))
            );
        }
      });
      return { ok: true };
    }),

  setStatus: authedQuery
    .input(z.object({ id: z.uuid(), status: statusSchema }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      return db.transaction(async tx => {
        const [existing] = await tx
          .select()
          .from(backlogItems)
          .where(
            and(
              eq(backlogItems.id, input.id),
              eq(backlogItems.userId, ctx.user.id)
            )
          )
          .limit(1);
        if (!existing) {
          throw new TRPCError({ code: "NOT_FOUND", message: "待办不存在" });
        }
        if (existing.status === input.status) return existing;

        const now = new Date();
        let sortOrder = existing.sortOrder;
        if (input.status === "active") {
          const [position] = await tx
            .select({ maximum: max(backlogItems.sortOrder) })
            .from(backlogItems)
            .where(
              and(
                eq(backlogItems.userId, ctx.user.id),
                eq(backlogItems.status, "active")
              )
            );
          sortOrder = (position.maximum ?? 0) + 10;
        }
        const timestamps: {
          completedAt: Date | null;
          abandonedAt: Date | null;
        } = {
          completedAt: input.status === "completed" ? now : null,
          abandonedAt: input.status === "abandoned" ? now : null,
        };
        const [item] = await tx
          .update(backlogItems)
          .set({
            status: input.status as ItemStatus,
            sortOrder,
            ...timestamps,
            updatedAt: now,
          })
          .where(eq(backlogItems.id, existing.id))
          .returning();
        return item;
      });
    }),
});
