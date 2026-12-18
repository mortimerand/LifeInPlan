import { and, asc, eq } from "drizzle-orm";
import { dailyPlans, dailySlots } from "@db/schema";
import { getDb } from "./connection";

export async function findPlanWithSlots(userId: string, planDate: string) {
  const db = getDb();
  const [plan] = await db
    .select()
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.planDate, planDate)))
    .limit(1);
  if (!plan) return null;
  const slots = await db
    .select()
    .from(dailySlots)
    .where(eq(dailySlots.planId, plan.id))
    .orderBy(asc(dailySlots.sortOrder), asc(dailySlots.id));
  return { ...plan, slots };
}
