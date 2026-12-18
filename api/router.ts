import { createRouter, publicQuery } from "./middleware";
import { authRouter } from "./authRouter";
import { backlogRouter } from "./backlogRouter";
import { plansRouter } from "./plansRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  backlog: backlogRouter,
  plans: plansRouter,
});

export type AppRouter = typeof appRouter;
