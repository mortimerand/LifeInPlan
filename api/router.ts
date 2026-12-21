import { createRouter, publicQuery } from "./middleware";
import { archiveRouter } from "./archiveRouter";
import { authRouter } from "./authRouter";
import { backlogRouter } from "./backlogRouter";
import { goalsRouter } from "./goalsRouter";
import { plansRouter } from "./plansRouter";
import { routinesRouter } from "./routinesRouter";
import { settingsRouter } from "./settingsRouter";
import { templateRouter } from "./templateRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  archive: archiveRouter,
  auth: authRouter,
  backlog: backlogRouter,
  goals: goalsRouter,
  plans: plansRouter,
  routines: routinesRouter,
  settings: settingsRouter,
  template: templateRouter,
});

export type AppRouter = typeof appRouter;
