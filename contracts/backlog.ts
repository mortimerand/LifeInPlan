import { DEFAULT_VISIBLE_LIMIT } from "./types";

export function partitionBacklog<T>(
  items: T[],
  visibleLimit = DEFAULT_VISIBLE_LIMIT,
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
