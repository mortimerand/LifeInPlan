export const ARCHIVE_FILTERS = [
  "all",
  "past_plans",
  "completed_backlog",
  "abandoned_backlog",
] as const;
export type ArchiveFilter = (typeof ARCHIVE_FILTERS)[number];

export type ArchivePlanEntry = {
  id: string;
  planDate: string;
};

export type ArchiveBacklogEntry = {
  id: string;
  content: string;
  status: "completed" | "abandoned";
  dueDate: string | null;
  endedAt: Date;
};

export type ArchiveItem =
  | { kind: "plan"; id: string; planDate: string; sortKey: string }
  | ({
      kind: "backlog";
      sortKey: string;
    } & ArchiveBacklogEntry);

export function mergeArchiveItems(
  plans: ArchivePlanEntry[],
  backlog: ArchiveBacklogEntry[]
): ArchiveItem[] {
  const items: ArchiveItem[] = [
    ...plans.map(plan => ({
      kind: "plan" as const,
      id: plan.id,
      planDate: plan.planDate,
      sortKey: plan.planDate,
    })),
    ...backlog.map(item => ({
      kind: "backlog" as const,
      ...item,
      sortKey: item.endedAt.toISOString(),
    })),
  ];
  return items.sort(
    (a, b) => b.sortKey.localeCompare(a.sortKey) || b.id.localeCompare(a.id)
  );
}

export function paginateArchive<T>(
  items: T[],
  page: number,
  pageSize: number
): {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
} {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    items: items.slice((safePage - 1) * pageSize, safePage * pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
    hasMore: safePage < totalPages,
  };
}
