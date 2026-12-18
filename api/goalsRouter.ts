import { TRPCError } from "@trpc/server";
import { and, asc, count, eq, max } from "drizzle-orm";
import { z } from "zod";
import {
  cascadeConfirmMessage,
  childrenStatusForRestore,
  requiresChildrenConfirmation,
} from "@contracts/goals";
import { ITEM_STATUSES } from "@contracts/types";
import { backlogItems, goals } from "@db/schema";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

const titleSchema = z.string().trim().min(1, "目标标题不能为空").max(200);
const descriptionSchema = z.string().trim().max(2000);
const yearSchema = z.number().int().min(2000).max(2100);
const statusSchema = z.enum(ITEM_STATUSES);

export const goalsRouter = createRouter({
  list: authedQuery
    .input(z.object({ status: statusSchema.default("active") }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const [items, counts] = await Promise.all([
        db
          .select()
          .from(goals)
          .where(
            and(eq(goals.userId, ctx.user.id), eq(goals.status, input.status))
          )
          .orderBy(asc(goals.sortOrder), asc(goals.id)),
        db
          .select({ status: goals.status, total: count() })
          .from(goals)
          .where(eq(goals.userId, ctx.user.id))
          .groupBy(goals.status),
      ]);
      const summary = { active: 0, completed: 0, abandoned: 0 };
      for (const row of counts) summary[row.status] = row.total;
      return { goals: items, counts: summary };
    }),

  get: authedQuery
    .input(z.object({ id: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const [goal] = await db
        .select()
        .from(goals)
        .where(and(eq(goals.id, input.id), eq(goals.userId, ctx.user.id)))
        .limit(1);
      if (!goal) {
        throw new TRPCError({ code: "NOT_FOUND", message: "目标不存在" });
      }
      const children = await db
        .select()
        .from(backlogItems)
        .where(
          and(
            eq(backlogItems.goalId, goal.id),
            eq(backlogItems.userId, ctx.user.id)
          )
        )
        .orderBy(asc(backlogItems.sortOrder), asc(backlogItems.id));
      return {
        goal,
        children,
        activeChildren: children.filter(child => child.status === "active")
          .length,
      };
    }),

  create: authedQuery
    .input(
      z.object({
        title: titleSchema,
        description: descriptionSchema.optional(),
        targetYear: yearSchema.optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [position] = await db
        .select({ maximum: max(goals.sortOrder) })
        .from(goals)
        .where(eq(goals.userId, ctx.user.id));
      const [goal] = await db
        .insert(goals)
        .values({
          userId: ctx.user.id,
          title: input.title,
          description: input.description || null,
          targetYear: input.targetYear ?? null,
          sortOrder: (position.maximum ?? 0) + 10,
        })
        .returning();
      return goal;
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.uuid(),
        title: titleSchema,
        description: descriptionSchema.nullable(),
        targetYear: yearSchema.nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [goal] = await getDb()
        .update(goals)
        .set({
          title: input.title,
          description: input.description || null,
          targetYear: input.targetYear,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(goals.id, input.id),
            eq(goals.userId, ctx.user.id),
            eq(goals.status, "active")
          )
        )
        .returning();
      if (!goal) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "目标不存在或已结束",
        });
      }
      return goal;
    }),

  setStatus: authedQuery
    .input(
      z.object({
        id: z.uuid(),
        status: statusSchema,
        confirmActiveChildren: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      return db.transaction(async tx => {
        const [existing] = await tx
          .select()
          .from(goals)
          .where(and(eq(goals.id, input.id), eq(goals.userId, ctx.user.id)))
          .limit(1);
        if (!existing) {
          throw new TRPCError({ code: "NOT_FOUND", message: "目标不存在" });
        }
        if (existing.status === input.status) {
          return { goal: existing, affectedChildren: 0 };
        }

        const now = new Date();
        if (input.status === "completed" || input.status === "abandoned") {
          const activeChildren = await tx
            .select({ id: backlogItems.id })
            .from(backlogItems)
            .where(
              and(
                eq(backlogItems.goalId, existing.id),
                eq(backlogItems.userId, ctx.user.id),
                eq(backlogItems.status, "active")
              )
            );
          if (
            requiresChildrenConfirmation(input.status, activeChildren.length) &&
            input.confirmActiveChildren !== true
          ) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: cascadeConfirmMessage(activeChildren.length),
            });
          }
          const timestamps = {
            completedAt: input.status === "completed" ? now : null,
            abandonedAt: input.status === "abandoned" ? now : null,
          };
          const [goal] = await tx
            .update(goals)
            .set({ status: input.status, ...timestamps, updatedAt: now })
            .where(
              and(eq(goals.id, existing.id), eq(goals.userId, ctx.user.id))
            )
            .returning();
          const cascaded = await tx
            .update(backlogItems)
            .set({ status: input.status, ...timestamps, updatedAt: now })
            .where(
              and(
                eq(backlogItems.goalId, existing.id),
                eq(backlogItems.userId, ctx.user.id),
                eq(backlogItems.status, "active")
              )
            )
            .returning({ id: backlogItems.id });
          return { goal, affectedChildren: cascaded.length };
        }

        const previousStatus = childrenStatusForRestore(existing.status);
        if (previousStatus === null) {
          return { goal: existing, affectedChildren: 0 };
        }
        const [goal] = await tx
          .update(goals)
          .set({
            status: "active",
            completedAt: null,
            abandonedAt: null,
            updatedAt: now,
          })
          .where(and(eq(goals.id, existing.id), eq(goals.userId, ctx.user.id)))
          .returning();
        const restoring = await tx
          .select({ id: backlogItems.id })
          .from(backlogItems)
          .where(
            and(
              eq(backlogItems.goalId, existing.id),
              eq(backlogItems.userId, ctx.user.id),
              eq(backlogItems.status, previousStatus)
            )
          )
          .orderBy(asc(backlogItems.sortOrder), asc(backlogItems.id));
        if (restoring.length > 0) {
          const [position] = await tx
            .select({ maximum: max(backlogItems.sortOrder) })
            .from(backlogItems)
            .where(
              and(
                eq(backlogItems.userId, ctx.user.id),
                eq(backlogItems.status, "active")
              )
            );
          let nextOrder = position.maximum ?? 0;
          for (const child of restoring) {
            nextOrder += 10;
            await tx
              .update(backlogItems)
              .set({
                status: "active",
                completedAt: null,
                abandonedAt: null,
                sortOrder: nextOrder,
                updatedAt: now,
              })
              .where(
                and(
                  eq(backlogItems.id, child.id),
                  eq(backlogItems.userId, ctx.user.id)
                )
              );
          }
        }
        return { goal, affectedChildren: restoring.length };
      });
    }),
});
