import { sql } from "drizzle-orm";
import { SLOT_COLORS } from "@contracts/templates";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const itemStatusEnum = pgEnum("item_status", [
  "active",
  "completed",
  "abandoned",
]);

export const routineRunReasonEnum = pgEnum("routine_run_reason", [
  "scheduled",
  "recovery",
]);

export const slotColorEnum = pgEnum("slot_color", SLOT_COLORS);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  timezone: varchar("timezone", { length: 64 })
    .default("Asia/Shanghai")
    .notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  backlogVisibleLimit: integer("backlog_visible_limit").default(20).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  table => [
    index("auth_sessions_user_id_idx").on(table.userId),
    index("auth_sessions_expires_at_idx").on(table.expiresAt),
  ]
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    description: text("description"),
    targetYear: integer("target_year"),
    status: itemStatusEnum("status").default("active").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    abandonedAt: timestamp("abandoned_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    index("goals_user_status_sort_idx").on(
      table.userId,
      table.status,
      table.sortOrder
    ),
    check("goals_title_not_blank", sql`btrim(${table.title}) <> ''`),
  ]
);

export const routineRules = pgTable(
  "routine_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    index("routine_rules_user_enabled_idx").on(table.userId, table.enabled),
    check("routine_rules_title_not_blank", sql`btrim(${table.title}) <> ''`),
  ]
);

export const routineDates = pgTable(
  "routine_dates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    routineId: uuid("routine_id")
      .notNull()
      .references(() => routineRules.id),
    scheduledDate: date("scheduled_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  table => [
    uniqueIndex("routine_dates_rule_date_unique").on(
      table.routineId,
      table.scheduledDate
    ),
    index("routine_dates_scheduled_date_idx").on(table.scheduledDate),
  ]
);

export const backlogItems = pgTable(
  "backlog_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    goalId: uuid("goal_id").references(() => goals.id),
    routineDateId: uuid("routine_date_id")
      .unique()
      .references(() => routineDates.id),
    content: text("content").notNull(),
    dueDate: date("due_date", { mode: "string" }),
    status: itemStatusEnum("status").default("active").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    abandonedAt: timestamp("abandoned_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    index("backlog_user_status_sort_idx").on(
      table.userId,
      table.status,
      table.sortOrder
    ),
    index("backlog_user_goal_status_idx").on(
      table.userId,
      table.goalId,
      table.status
    ),
    check("backlog_content_not_blank", sql`btrim(${table.content}) <> ''`),
    check(
      "backlog_single_source",
      sql`NOT (${table.goalId} IS NOT NULL AND ${table.routineDateId} IS NOT NULL)`
    ),
  ]
);

export const routineGenerationRuns = pgTable(
  "routine_generation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    localRunDate: date("local_run_date", { mode: "string" }).notNull(),
    reason: routineRunReasonEnum("reason").notNull(),
    success: boolean("success").notNull(),
    errorMessage: text("error_message"),
    createdAt: createdAt(),
  },
  table => [
    index("routine_runs_user_date_idx").on(table.userId, table.localRunDate),
  ]
);

export const scheduleTemplates = pgTable(
  "schedule_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    isDefault: boolean("is_default").default(true).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    index("schedule_templates_user_default_idx").on(
      table.userId,
      table.isDefault,
      table.enabled
    ),
  ]
);

export const scheduleSlots = pgTable(
  "schedule_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => scheduleTemplates.id),
    timeLabel: varchar("time_label", { length: 32 }).notNull(),
    defaultContent: text("default_content").notNull(),
    color: slotColorEnum("color").default("violet").notNull(),
    sortOrder: integer("sort_order").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    uniqueIndex("schedule_slots_template_order_unique").on(
      table.templateId,
      table.sortOrder
    ),
  ]
);

export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    planDate: date("plan_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    uniqueIndex("daily_plans_user_date_unique").on(
      table.userId,
      table.planDate
    ),
  ]
);

export const dailySlots = pgTable(
  "daily_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => dailyPlans.id, { onDelete: "cascade" }),
    timeLabel: varchar("time_label", { length: 32 }).notNull(),
    defaultContent: text("default_content").notNull(),
    content: text("content").default("").notNull(),
    color: slotColorEnum("color").default("violet").notNull(),
    isDone: boolean("is_done").default(false).notNull(),
    sortOrder: integer("sort_order").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  table => [
    uniqueIndex("daily_slots_plan_order_unique").on(
      table.planId,
      table.sortOrder
    ),
  ]
);

export type User = typeof users.$inferSelect;
export type BacklogItem = typeof backlogItems.$inferSelect;
export type DailyPlan = typeof dailyPlans.$inferSelect;
export type DailySlot = typeof dailySlots.$inferSelect;
