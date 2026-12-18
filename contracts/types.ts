export const ITEM_STATUSES = ["active", "completed", "abandoned"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const PLAN_DATE_STATES = ["future", "today", "past"] as const;
export type PlanDateState = (typeof PLAN_DATE_STATES)[number];

export const DEFAULT_TIMEZONE = "Asia/Shanghai";
export const DEFAULT_VISIBLE_LIMIT = 20;
export const MAX_VISIBLE_LIMIT = 100;

export type PublicUser = {
  id: string;
  email: string;
  timezone: string;
};

export * from "./errors";
