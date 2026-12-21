CREATE TYPE "public"."slot_color" AS ENUM('violet', 'blue', 'emerald', 'amber', 'rose', 'slate');--> statement-breakpoint
ALTER TABLE "daily_slots" ADD COLUMN "color" "slot_color" DEFAULT 'violet' NOT NULL;--> statement-breakpoint
ALTER TABLE "schedule_slots" ADD COLUMN "color" "slot_color" DEFAULT 'violet' NOT NULL;--> statement-breakpoint
WITH "ranked_slots" AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "template_id" ORDER BY "sort_order", "id") - 1 AS "position"
  FROM "schedule_slots"
)
UPDATE "schedule_slots" AS "slot"
SET "color" = (ARRAY['violet', 'blue', 'emerald', 'amber', 'rose', 'slate']::"slot_color"[])[(("ranked_slots"."position" % 6) + 1)::integer]
FROM "ranked_slots"
WHERE "slot"."id" = "ranked_slots"."id";--> statement-breakpoint
WITH "ranked_slots" AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "plan_id" ORDER BY "sort_order", "id") - 1 AS "position"
  FROM "daily_slots"
)
UPDATE "daily_slots" AS "slot"
SET "color" = (ARRAY['violet', 'blue', 'emerald', 'amber', 'rose', 'slate']::"slot_color"[])[(("ranked_slots"."position" % 6) + 1)::integer]
FROM "ranked_slots"
WHERE "slot"."id" = "ranked_slots"."id";