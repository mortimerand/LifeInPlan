import { createRouter, publicQuery } from "./middleware";
import { archiveRouter } from "./archiveRouter";
import { authRouter } from "./authRouter";
import { backlogRouter } from "./backlogRouter";
import { plansRouter } from "./plansRouter";
import { settingsRouter } from "./settingsRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  archive: archiveRouter,
  auth: authRouter,
  backlog: backlogRouter,
  plans: plansRouter,
  settings: settingsRouter,
});

export type AppRouter = typeof appRouter;
