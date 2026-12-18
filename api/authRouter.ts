import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { DEFAULT_SCHEDULE_SLOTS } from "@contracts/constants";
import { scheduleSlots, scheduleTemplates, userSettings, users } from "@db/schema";
import { getDb } from "./queries/connection";
import { hashPassword, verifyPassword } from "./lib/password";
import { createSession, destroySession } from "./lib/session";
import { createRouter, publicQuery } from "./middleware";

const emailSchema = z
  .email("请输入有效邮箱")
  .max(320)
  .transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(10, "密码至少 10 位").max(128);

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export const authRouter = createRouter({
  me: publicQuery.query(({ ctx }) => ctx.user),

  register: publicQuery
    .input(z.object({ email: emailSchema, password: passwordSchema }))
    .mutation(async ({ ctx, input }) => {
      const passwordHash = await hashPassword(input.password);
      try {
        const user = await getDb().transaction(async (tx) => {
          const [created] = await tx
            .insert(users)
            .values({ email: input.email, passwordHash })
            .returning({
              id: users.id,
              email: users.email,
              timezone: users.timezone,
            });
          await tx.insert(userSettings).values({ userId: created.id });
          const [template] = await tx
            .insert(scheduleTemplates)
            .values({ userId: created.id, name: "默认日计划" })
            .returning({ id: scheduleTemplates.id });
          await tx.insert(scheduleSlots).values(
            DEFAULT_SCHEDULE_SLOTS.map((slot) => ({
              ...slot,
              templateId: template.id,
            })),
          );
          return created;
        });
        await createSession(user.id, ctx.resHeaders);
        return user;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "这个邮箱已经注册，请直接登录",
          });
        }
        throw error;
      }
    }),

  login: publicQuery
    .input(z.object({ email: emailSchema, password: z.string().max(128) }))
    .mutation(async ({ ctx, input }) => {
      const [user] = await getDb()
        .select()
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);
      if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "邮箱或密码不正确",
        });
      }
      await createSession(user.id, ctx.resHeaders);
      return { id: user.id, email: user.email, timezone: user.timezone };
    }),

  logout: publicQuery.mutation(async ({ ctx }) => {
    await destroySession(ctx.req, ctx.resHeaders);
    return { ok: true };
  }),
});
