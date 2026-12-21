import { TRPCError } from "@trpc/server";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { localDateKey } from "@contracts/dates";
import {
  normalizeTimeLabel,
  reconcileFuturePlanSlots,
  SLOT_COLORS,
  validateTemplateSlotIds,
} from "@contracts/templates";
import {
  dailyPlans,
  dailySlots,
  scheduleSlots,
  scheduleTemplates,
} from "@db/schema";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

const timeLabelSchema = z
  .string()
  .max(32)
  .refine(value => normalizeTimeLabel(value) !== null, {
    message: "时间格式应为 HH:MM，或 HH:MM – HH:MM",
  })
  .transform(value => normalizeTimeLabel(value)!);

const slotInputSchema = z.object({
  id: z.uuid().optional(),
  timeLabel: timeLabelSchema,
  defaultContent: z.string().trim().max(200, "默认安排最多 200 字"),
  color: z.enum(SLOT_COLORS),
  enabled: z.boolean(),
});

async function findDefaultTemplate(userId: string) {
  const db = getDb();
  const [template] = await db
    .select()
    .from(scheduleTemplates)
    .where(
      and(
        eq(scheduleTemplates.userId, userId),
        eq(scheduleTemplates.isDefault, true),
        eq(scheduleTemplates.enabled, true)
      )
    )
    .limit(1);
  if (!template) return null;
  const slots = await db
    .select()
    .from(scheduleSlots)
    .where(eq(scheduleSlots.templateId, template.id))
    .orderBy(asc(scheduleSlots.sortOrder), asc(scheduleSlots.id));
  return { ...template, slots };
}

export const templateRouter = createRouter({
  getDefault: authedQuery.query(({ ctx }) => findDefaultTemplate(ctx.user.id)),

  updateDefault: authedQuery
    .input(
      z.object({
        slots: z.array(slotInputSchema).min(1).max(100),
      })
    )
    .mutation(async ({ ctx, input }) => {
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
          .limit(1)
          .for("update");
        if (!template) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "默认固定时段模板不存在",
          });
        }
        const existingSlots = await tx
          .select()
          .from(scheduleSlots)
          .where(eq(scheduleSlots.templateId, template.id))
          .orderBy(asc(scheduleSlots.sortOrder), asc(scheduleSlots.id));
        const validationError = validateTemplateSlotIds(
          existingSlots.map(slot => slot.id),
          input.slots.map(slot => slot.id)
        );
        if (validationError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: validationError,
          });
        }

        const now = new Date();
        const today = localDateKey(now, ctx.user.timezone);
        const futurePlans = await tx
          .select()
          .from(dailyPlans)
          .where(
            and(
              eq(dailyPlans.userId, ctx.user.id),
              gt(dailyPlans.planDate, today)
            )
          )
          .orderBy(asc(dailyPlans.planDate))
          .for("update");

        for (const [index, slot] of existingSlots.entries()) {
          await tx
            .update(scheduleSlots)
            .set({ sortOrder: -(index + 1), updatedAt: now })
            .where(
              and(
                eq(scheduleSlots.id, slot.id),
                eq(scheduleSlots.templateId, template.id)
              )
            );
        }
        for (const [index, slot] of input.slots.entries()) {
          const values = {
            timeLabel: slot.timeLabel,
            defaultContent: slot.defaultContent,
            color: slot.color,
            enabled: slot.enabled,
            sortOrder: (index + 1) * 10,
            updatedAt: now,
          };
          if (slot.id) {
            await tx
              .update(scheduleSlots)
              .set(values)
              .where(
                and(
                  eq(scheduleSlots.id, slot.id),
                  eq(scheduleSlots.templateId, template.id)
                )
              );
          } else {
            await tx.insert(scheduleSlots).values({
              ...values,
              templateId: template.id,
            });
          }
        }
        for (const futurePlan of futurePlans) {
          const futureSlots = await tx
            .select()
            .from(dailySlots)
            .where(eq(dailySlots.planId, futurePlan.id))
            .orderBy(asc(dailySlots.sortOrder), asc(dailySlots.id));
          const reconciliation = reconcileFuturePlanSlots(
            existingSlots,
            futureSlots.map(slot => slot.id),
            input.slots
          );
          for (const [index, slot] of futureSlots.entries()) {
            await tx
              .update(dailySlots)
              .set({ sortOrder: -(index + 1), updatedAt: now })
              .where(
                and(
                  eq(dailySlots.id, slot.id),
                  eq(dailySlots.planId, futurePlan.id)
                )
              );
          }
          if (reconciliation.removedPlanSlotIds.length > 0) {
            await tx
              .delete(dailySlots)
              .where(
                and(
                  eq(dailySlots.planId, futurePlan.id),
                  inArray(dailySlots.id, reconciliation.removedPlanSlotIds)
                )
              );
          }
          for (const [index, slot] of reconciliation.slots.entries()) {
            const source = input.slots[slot.inputIndex];
            const values = {
              timeLabel: source.timeLabel,
              defaultContent: source.defaultContent,
              color: source.color,
              sortOrder: (index + 1) * 10,
              updatedAt: now,
            };
            if (slot.planSlotId) {
              await tx
                .update(dailySlots)
                .set(values)
                .where(
                  and(
                    eq(dailySlots.id, slot.planSlotId),
                    eq(dailySlots.planId, futurePlan.id)
                  )
                );
            } else {
              await tx.insert(dailySlots).values({
                ...values,
                planId: futurePlan.id,
              });
            }
          }
          await tx
            .update(dailyPlans)
            .set({ updatedAt: now })
            .where(
              and(
                eq(dailyPlans.id, futurePlan.id),
                eq(dailyPlans.userId, ctx.user.id)
              )
            );
        }
        await tx
          .update(scheduleTemplates)
          .set({ updatedAt: now })
          .where(
            and(
              eq(scheduleTemplates.id, template.id),
              eq(scheduleTemplates.userId, ctx.user.id)
            )
          );
      });
      return findDefaultTemplate(ctx.user.id);
    }),
});
