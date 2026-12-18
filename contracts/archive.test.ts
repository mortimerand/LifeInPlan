import { describe, expect, it } from "vitest";
import {
  mergeArchiveItems,
  paginateArchive,
  type ArchiveBacklogEntry,
  type ArchivePlanEntry,
} from "./archive";

const plans: ArchivePlanEntry[] = [
  { id: "plan-b", planDate: "2026-12-17" },
  { id: "plan-a", planDate: "2026-12-16" },
];

const backlog: ArchiveBacklogEntry[] = [
  {
    id: "item-completed",
    content: "验收表反馈",
    status: "completed",
    dueDate: null,
    endedAt: new Date("2026-12-18T02:00:00.000Z"),
  },
  {
    id: "item-abandoned",
    content: "整理测试样本",
    status: "abandoned",
    dueDate: "2026-12-10",
    endedAt: new Date("2026-12-16T08:00:00.000Z"),
  },
];

describe("mergeArchiveItems", () => {
  it("merges past plans and ended backlog sorted by newest first", () => {
    const items = mergeArchiveItems(plans, backlog);
    expect(items.map(item => item.id)).toEqual([
      "item-completed",
      "plan-b",
      "item-abandoned",
      "plan-a",
    ]);
  });

  it("supports single-source filters", () => {
    const onlyPlans = mergeArchiveItems(plans, []);
    expect(onlyPlans.every(item => item.kind === "plan")).toBe(true);
    const onlyBacklog = mergeArchiveItems([], backlog);
    expect(onlyBacklog.every(item => item.kind === "backlog")).toBe(true);
    expect(onlyBacklog.map(item => item.id)).toEqual([
      "item-completed",
      "item-abandoned",
    ]);
  });

  it("returns an empty list when there is nothing archived", () => {
    expect(mergeArchiveItems([], [])).toEqual([]);
  });
});

describe("paginateArchive", () => {
  const items = Array.from({ length: 45 }, (_, index) => index + 1);

  it("returns the requested page with real totals", () => {
    const page = paginateArchive(items, 1, 20);
    expect(page.items).toHaveLength(20);
    expect(page.total).toBe(45);
    expect(page.totalPages).toBe(3);
    expect(page.hasMore).toBe(true);
  });

  it("returns the last partial page", () => {
    const page = paginateArchive(items, 3, 20);
    expect(page.items).toEqual([41, 42, 43, 44, 45]);
    expect(page.hasMore).toBe(false);
  });

  it("clamps out-of-range pages", () => {
    expect(paginateArchive(items, 99, 20).page).toBe(3);
    expect(paginateArchive(items, 0, 20).page).toBe(1);
    expect(paginateArchive([], 5, 20).page).toBe(1);
  });
});
