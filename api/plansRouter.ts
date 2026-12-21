import { and, asc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  canEditPlanContentOn,
  canTogglePlanSlot,
  getPlanDateState,
  isBeyondTomorrow,
  isDateKey,
  localDateKey,
} from "@contracts/dates";
import {
  dailyPlans,
  dailySlots,
  scheduleSlots,
  scheduleTemplates,
} from "@db/schema";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { findPlanWithSlots } from "./queries/plans";

const dateSchema = z.string().refine(isDateKey, "日期格式应为 YYYY-MM-DD");

function assertDateWriteAllowed(
  planDate: string,
  timezone: string,
  operation: "content" | "done"
) {
  const today = localDateKey(new Date(), timezone);
  const state = getPlanDateState(planDate, today);
  if (operation === "content" && isBeyondTomorrow(planDate, today)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "首版不提供后天及更远日期的计划编辑",
    });
  }
  const allowed =
    operation === "content"
      ? canEditPlanContentOn(planDate, today)
      : canTogglePlanSlot(state);
  if (!allowed) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        operation === "content"
          ? "只有明天的计划可以编辑正文，今天和过去按计划原样保留"
          : "只有今天的计划可以勾选",
    });
  }
  return { today, state };
}

export const plansRouter = createRouter({
  getOrCreate: authedQuery
    .input(z.object({ date: dateSchema }))
    .query(async ({ ctx, input }) => {
      const today = localDateKey(new Date(), ctx.user.timezone);
      if (isBeyondTomorrow(input.date, today)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "首版只提供今天和明天的日计划",
        });
      }
      const state = getPlanDateState(input.date, today);
      let plan = await findPlanWithSlots(ctx.user.id, input.date);

      if (!plan && state !== "past") {
        const db = getDb();
        await db.transaction(async tx => {
          const [template] = await tx
            .select()
            .from(scheduleTemplates)
            .where(
              and(
                eq(scheduleTemplates.userId, ctx.user.id),
                eq(scheduleTemplates.isDefault, true),
                eq(scheduleTemplates.enabled, true)
              )
            )
            .limit(1);
          if (!template) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: "尚未配置默认日计划模板",
            });
          }
          const templateSlots = await tx
            .select()
            .from(scheduleSlots)
            .where(
              and(
                eq(scheduleSlots.templateId, template.id),
                eq(scheduleSlots.enabled, true)
              )
            )
            .orderBy(asc(scheduleSlots.sortOrder));
          const [created] = await tx
            .insert(dailyPlans)
            .values({ userId: ctx.user.id, planDate: input.date })
            .onConflictDoNothing()
            .returning({ id: dailyPlans.id });
          if (created && templateSlots.length > 0) {
            await tx.insert(dailySlots).values(
              templateSlots.map(slot => ({
                planId: created.id,
                timeLabel: slot.timeLabel,
                defaultContent: slot.defaultContent,
                color: slot.color,
                sortOrder: slot.sortOrder,
              }))
            );
          }
        });
        plan = await findPlanWithSlots(ctx.user.id, input.date);
      }
      return { plan, dateState: state, today };
    }),

  getByDate: authedQuery
    .input(z.object({ date: dateSchema }))
    .query(async ({ ctx, input }) => {
      const today = localDateKey(new Date(), ctx.user.timezone);
      if (isBeyondTomorrow(input.date, today)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "首版只提供今天、明天和过去计划的只读查询",
        });
      }
      return {
        plan: await findPlanWithSlots(ctx.user.id, input.date),
        dateState: getPlanDateState(input.date, today),
        today,
      };
    }),

  saveFutureContent: authedQuery
    .input(
      z.object({
        date: dateSchema,
        contents: z
          .array(
            z.object({
              slotId: z.uuid(),
              content: z.string().max(2000, "单个时段最多 2000 字"),
            })
          )
          .max(100)
          .refine(
            items =>
              new Set(items.map(item => item.slotId)).size === items.length,
            "时段不能重复"
          ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      assertDateWriteAllowed(input.date, ctx.user.timezone, "content");
      const plan = await findPlanWithSlots(ctx.user.id, input.date);
      if (!plan) {
        throw new TRPCError({ code: "NOT_FOUND", message: "日计划不存在" });
      }
      const slotIds = new Set(plan.slots.map(slot => slot.id));
      if (input.contents.some(item => !slotIds.has(item.slotId))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "时段不属于该计划",
        });
      }
      await getDb().transaction(async tx => {
        for (const item of input.contents) {
          await tx
            .update(dailySlots)
            .set({ content: item.content, updatedAt: new Date() })
            .where(
              and(
                eq(dailySlots.id, item.slotId),
                eq(dailySlots.planId, plan.id)
              )
            );
        }
        await tx
          .update(dailyPlans)
          .set({ updatedAt: new Date() })
          .where(eq(dailyPlans.id, plan.id));
      });
      return findPlanWithSlots(ctx.user.id, input.date);
    }),

  setTodaySlotDone: authedQuery
    .input(
      z.object({
        date: dateSchema,
        slotId: z.uuid(),
        isDone: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      assertDateWriteAllowed(input.date, ctx.user.timezone, "done");
      const plan = await findPlanWithSlots(ctx.user.id, input.date);
      if (!plan || !plan.slots.some(slot => slot.id === input.slotId)) {
        throw new TRPCError({ code: "NOT_FOUND", message: "计划时段不存在" });
      }
      const [slot] = await getDb()
        .update(dailySlots)
        .set({ isDone: input.isDone, updatedAt: new Date() })
        .where(
          and(eq(dailySlots.id, input.slotId), eq(dailySlots.planId, plan.id))
        )
        .returning();
      return slot;
    }),
});
