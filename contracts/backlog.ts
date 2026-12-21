import { DEFAULT_VISIBLE_LIMIT } from "./types";

export function moveBacklogItem(
  itemIds: string[],
  movingId: string,
  targetId: string
): string[] {
  if (
    movingId === targetId ||
    !itemIds.includes(movingId) ||
    !itemIds.includes(targetId)
  ) {
    return itemIds;
  }
  const next = itemIds.filter(id => id !== movingId);
  next.splice(next.indexOf(targetId), 0, movingId);
  return next;
}

export function moveBacklogItemByOffset(
  itemIds: string[],
  movingId: string,
  offset: -1 | 1
): string[] {
  const index = itemIds.indexOf(movingId);
  const destination = index + offset;
  if (index < 0 || destination < 0 || destination >= itemIds.length) {
    return itemIds;
  }
  const next = [...itemIds];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

export function validateBacklogReorder(
  existingIds: string[],
  submittedIds: string[]
): string | null {
  if (new Set(submittedIds).size !== submittedIds.length) return "待办不能重复";
  const existing = new Set(existingIds);
  if (
    existingIds.length !== submittedIds.length ||
    submittedIds.some(id => !existing.has(id))
  ) {
    return "待办列表已变化，请刷新后重试";
  }
  return null;
}

export function partitionBacklog<T>(
  items: T[],
  visibleLimit = DEFAULT_VISIBLE_LIMIT
): {
  visibleItems: T[];
  remainingItems: T[];
  activeTotal: number;
  visibleLimit: number;
} {
  return {
    visibleItems: items.slice(0, visibleLimit),
    remainingItems: items.slice(visibleLimit),
    activeTotal: items.length,
    visibleLimit,
  };
}
