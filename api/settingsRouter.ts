import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { DEFAULT_VISIBLE_LIMIT, MAX_VISIBLE_LIMIT } from "@contracts/types";
import { userSettings } from "@db/schema";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

export const settingsRouter = createRouter({
  get: authedQuery.query(async ({ ctx }) => {
    const [settings] = await getDb()
      .select({ backlogVisibleLimit: userSettings.backlogVisibleLimit })
      .from(userSettings)
      .where(eq(userSettings.userId, ctx.user.id))
      .limit(1);
    return {
      backlogVisibleLimit:
        settings?.backlogVisibleLimit ?? DEFAULT_VISIBLE_LIMIT,
    };
  }),

  update: authedQuery
    .input(
      z.object({
        backlogVisibleLimit: z
          .number()
          .int("当前视野数量必须是整数")
          .min(1, "当前视野数量至少为 1")
          .max(MAX_VISIBLE_LIMIT, `当前视野数量最多为 ${MAX_VISIBLE_LIMIT}`),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await getDb()
        .update(userSettings)
        .set({
          backlogVisibleLimit: input.backlogVisibleLimit,
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, ctx.user.id))
        .returning({ backlogVisibleLimit: userSettings.backlogVisibleLimit });
      if (!updated) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "账号设置不存在，请重新登录后重试",
        });
      }
      return updated;
    }),
});
