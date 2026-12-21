import { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { ARCHIVE_FILTERS, type ArchiveFilter } from "@contracts/archive";
import { formatChineseDate } from "@contracts/dates";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/providers/trpc";
import { slotColorMeta } from "@/lib/slot-colors";

const FILTER_LABELS: Record<ArchiveFilter, string> = {
  all: "全部",
  past_plans: "过去日计划",
  completed_backlog: "已完成待办",
  abandoned_backlog: "已放弃待办",
};

const PAGE_SIZE = 20;

export default function ArchivePage() {
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState<ArchiveFilter>("all");
  const [page, setPage] = useState(1);
  const [openPlanDate, setOpenPlanDate] = useState<string | null>(null);

  const list = trpc.archive.list.useQuery(
    { type: filter, page, pageSize: PAGE_SIZE },
    { placeholderData: previous => previous }
  );
  const planQuery = trpc.plans.getByDate.useQuery(
    { date: openPlanDate ?? "1970-01-01" },
    { enabled: openPlanDate !== null }
  );
  const restore = trpc.backlog.setStatus.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.archive.list.invalidate(),
        utils.backlog.list.invalidate(),
      ]);
      toast.success("已恢复到进行中列表末尾");
    },
    onError: error => toast.error(error.message),
  });

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">归档</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            过去日计划只读保留，已结束的待办可以恢复。
          </p>
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="归档筛选"
        >
          {ARCHIVE_FILTERS.map(value => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={`min-h-11 rounded-xl border px-4 transition-colors focus-visible:outline-ring ${
                filter === value
                  ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
              }`}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {FILTER_LABELS[value]}
            </button>
          ))}
        </div>

        {list.isLoading && (
          <p className="py-8" aria-live="polite">
            正在读取归档…
          </p>
        )}
        {list.error && (
          <div className="space-y-3 border-y-[1.5px] border-border py-6">
            <p>{list.error.message}</p>
            <Button
              variant="outline"
              className="pressable border-border"
              onClick={() => void list.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {list.data && list.data.items.length === 0 && (
          <p className="border-y-[1.5px] border-border py-8">
            这个筛选下还没有记录。
          </p>
        )}

        {list.data && list.data.items.length > 0 && (
          <div className="surface-card divide-y px-4">
            {list.data.items.map(item =>
              item.kind === "plan" ? (
                <button
                  key={`plan-${item.id}`}
                  type="button"
                  className="flex min-h-16 w-full items-center gap-3 py-3 text-left focus-visible:outline-ring"
                  onClick={() => setOpenPlanDate(item.planDate)}
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    {`${item.planDate.slice(0, 4)}年${formatChineseDate(item.planDate)}`}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    日计划 · 只读
                  </span>
                </button>
              ) : (
                <article
                  key={`backlog-${item.id}`}
                  className="flex min-h-16 items-center gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`whitespace-pre-wrap break-words leading-relaxed ${
                        item.status === "completed" ? "line-through" : ""
                      }`}
                    >
                      {item.content}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.status === "completed" ? "已完成" : "已放弃"}
                      {item.dueDate ? ` · 截止 ${item.dueDate}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="pressable min-h-11 shrink-0 border-border"
                    disabled={restore.isPending}
                    onClick={() =>
                      restore.mutate({ id: item.id, status: "active" })
                    }
                  >
                    <RotateCcw aria-hidden="true" />
                    恢复
                  </Button>
                </article>
              )
            )}
          </div>
        )}

        {list.data && list.data.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              共 {list.data.total} 条 · 第 {list.data.page}／
              {list.data.totalPages} 页
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="pressable min-h-11 border-border"
                disabled={list.data.page <= 1}
                onClick={() => setPage(current => Math.max(1, current - 1))}
              >
                <ChevronLeft aria-hidden="true" />
                上一页
              </Button>
              <Button
                variant="outline"
                className="pressable min-h-11 border-border"
                disabled={!list.data.hasMore}
                onClick={() => setPage(current => current + 1)}
              >
                下一页
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={openPlanDate !== null}
        onOpenChange={open => !open && setOpenPlanDate(null)}
      >
        <DialogContent className="quiet-scroll max-h-[85dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {openPlanDate
                ? `${openPlanDate.slice(0, 4)}年${formatChineseDate(openPlanDate)}`
                : "过去日计划"}
            </DialogTitle>
            <DialogDescription>
              过去的计划正文、时段结构和完成状态均只读。
            </DialogDescription>
          </DialogHeader>
          {planQuery.isLoading && <p className="py-6">正在读取日计划…</p>}
          {planQuery.error && <p className="py-6">{planQuery.error.message}</p>}
          {planQuery.data && !planQuery.data.plan && (
            <p className="py-6">这一天没有日计划记录。</p>
          )}
          {planQuery.data?.plan && (
            <div className="surface-card divide-y px-4">
              {planQuery.data.plan.slots.map(slot => (
                <article
                  key={slot.id}
                  className={`grid grid-cols-[56px_1fr] gap-3 border-l-4 px-3 py-4 ${slotColorMeta[slot.color].border} ${slotColorMeta[slot.color].surface}`}
                >
                  <time
                    className={`pt-0.5 font-mono text-sm tabular-nums ${slotColorMeta[slot.color].text}`}
                  >
                    {slot.timeLabel}
                  </time>
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-medium">{slot.defaultContent}</h3>
                      {slot.isDone && (
                        <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                          <Check className="size-4" aria-hidden="true" />
                          已完成
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 whitespace-pre-wrap break-words ${
                        slot.isDone ? "line-through" : ""
                      }`}
                    >
                      {slot.content || "未安排"}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
