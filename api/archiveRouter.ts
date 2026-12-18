import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import {
  ARCHIVE_FILTERS,
  mergeArchiveItems,
  paginateArchive,
  type ArchiveBacklogEntry,
} from "@contracts/archive";
import { localDateKey } from "@contracts/dates";
import { backlogItems, dailyPlans } from "@db/schema";
import { createRouter, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";

export const archiveRouter = createRouter({
  list: authedQuery
    .input(
      z.object({
        type: z.enum(ARCHIVE_FILTERS).default("all"),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const today = localDateKey(new Date(), ctx.user.timezone);
      const wantPlans = input.type === "all" || input.type === "past_plans";
      const statuses =
        input.type === "all"
          ? (["completed", "abandoned"] as const)
          : input.type === "completed_backlog"
            ? (["completed"] as const)
            : input.type === "abandoned_backlog"
              ? (["abandoned"] as const)
              : [];

      const [plans, ended] = await Promise.all([
        wantPlans
          ? db
              .select({ id: dailyPlans.id, planDate: dailyPlans.planDate })
              .from(dailyPlans)
              .where(
                and(
                  eq(dailyPlans.userId, ctx.user.id),
                  lt(dailyPlans.planDate, today)
                )
              )
              .orderBy(desc(dailyPlans.planDate), desc(dailyPlans.id))
          : Promise.resolve([]),
        statuses.length > 0
          ? db
              .select({
                id: backlogItems.id,
                content: backlogItems.content,
                status: backlogItems.status,
                dueDate: backlogItems.dueDate,
                completedAt: backlogItems.completedAt,
                abandonedAt: backlogItems.abandonedAt,
                updatedAt: backlogItems.updatedAt,
              })
              .from(backlogItems)
              .where(
                and(
                  eq(backlogItems.userId, ctx.user.id),
                  inArray(backlogItems.status, [...statuses])
                )
              )
              .orderBy(desc(backlogItems.updatedAt), desc(backlogItems.id))
          : Promise.resolve([]),
      ]);

      const backlog: ArchiveBacklogEntry[] = ended.flatMap(item =>
        item.status === "active"
          ? []
          : [
              {
                id: item.id,
                content: item.content,
                status: item.status,
                dueDate: item.dueDate,
                endedAt: item.completedAt ?? item.abandonedAt ?? item.updatedAt,
              },
            ]
      );
      return paginateArchive(
        mergeArchiveItems(plans, backlog),
        input.page,
        input.pageSize
      );
    }),
});
