import { describe, expect, it } from "vitest";
import { partitionBacklog } from "./backlog";

const items = Array.from({ length: 21 }, (_, index) => ({ id: index + 1 }));

describe("current backlog visibility", () => {
  it.each([19, 20, 21])("partitions %i active items without hiding the total", (total) => {
    const result = partitionBacklog(items.slice(0, total), 20);
    expect(result.visibleItems).toHaveLength(Math.min(total, 20));
    expect(result.remainingItems).toHaveLength(Math.max(total - 20, 0));
    expect(result.activeTotal).toBe(total);
  });

  it("keeps manual order across the visible boundary", () => {
    const result = partitionBacklog(items, 20);
    expect(result.visibleItems.at(-1)?.id).toBe(20);
    expect(result.remainingItems[0]?.id).toBe(21);
  });
});
