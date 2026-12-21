import { describe, expect, it } from "vitest";
import {
  moveBacklogItem,
  moveBacklogItemByOffset,
  partitionBacklog,
  validateBacklogReorder,
} from "./backlog";

const items = Array.from({ length: 21 }, (_, index) => ({ id: index + 1 }));

describe("current backlog visibility", () => {
  it.each([19, 20, 21])(
    "partitions %i active items without hiding the total",
    total => {
      const result = partitionBacklog(items.slice(0, total), 20);
      expect(result.visibleItems).toHaveLength(Math.min(total, 20));
      expect(result.remainingItems).toHaveLength(Math.max(total - 20, 0));
      expect(result.activeTotal).toBe(total);
    }
  );

  it("keeps manual order across the visible boundary", () => {
    const result = partitionBacklog(items, 20);
    expect(result.visibleItems.at(-1)?.id).toBe(20);
    expect(result.remainingItems[0]?.id).toBe(21);
  });
});

describe("manual backlog ordering", () => {
  it("inserts a downward drag before the target", () => {
    expect(moveBacklogItem(["a", "b", "c"], "a", "c")).toEqual(["b", "a", "c"]);
  });

  it("inserts an upward drag before the target", () => {
    expect(moveBacklogItem(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
  });

  it("keeps the original array for a no-op or unknown drag", () => {
    const original = ["a", "b", "c"];
    expect(moveBacklogItem(original, "a", "a")).toBe(original);
    expect(moveBacklogItem(original, "missing", "a")).toBe(original);
  });

  it("moves one position and preserves the array at either boundary", () => {
    expect(moveBacklogItemByOffset(["a", "b", "c"], "b", 1)).toEqual([
      "a",
      "c",
      "b",
    ]);
    const original = ["a", "b", "c"];
    expect(moveBacklogItemByOffset(original, "a", -1)).toBe(original);
    expect(moveBacklogItemByOffset(original, "c", 1)).toBe(original);
  });

  it("moves an item across the visible boundary", () => {
    const ids = items.map(item => String(item.id));
    const ordered = moveBacklogItemByOffset(ids, "20", 1);
    const result = partitionBacklog(ordered, 20);
    expect(result.visibleItems.at(-1)).toBe("21");
    expect(result.remainingItems[0]).toBe("20");
  });

  it("accepts a complete permutation of active items", () => {
    expect(validateBacklogReorder(["a", "b", "c"], ["c", "a", "b"])).toBeNull();
  });

  it.each([
    ["duplicate", ["a", "a", "b"], "待办不能重复"],
    ["missing", ["a", "b"], "待办列表已变化，请刷新后重试"],
    ["external", ["a", "b", "other"], "待办列表已变化，请刷新后重试"],
  ])("rejects %s IDs", (_, submittedIds, message) => {
    expect(validateBacklogReorder(["a", "b", "c"], submittedIds)).toBe(message);
  });
});
