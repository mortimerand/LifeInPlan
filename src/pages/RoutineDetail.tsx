import { useState } from "react";
import { CalendarDays, ChevronLeft, Pencil, Repeat2 } from "lucide-react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import type { ItemStatus } from "@contracts/types";
import { RoutineFormDialog } from "@/components/RoutineFormDialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/providers/trpc";

const STATUS_LABELS: Record<ItemStatus, string> = {
  active: "进行中",
  completed: "已完成",
  abandoned: "已放弃",
};

export default function RoutineDetailPage() {
  const { id = "" } = useParams();
  const utils = trpc.useUtils();
  const [editing, setEditing] = useState(false);
  const detail = trpc.routines.get.useQuery({ id }, { enabled: Boolean(id) });

  const refresh = async () => {
    await Promise.all([
      utils.routines.get.invalidate({ id }),
      utils.routines.list.invalidate(),
      utils.backlog.list.invalidate(),
      utils.archive.list.invalidate(),
    ]);
  };
  const update = trpc.routines.update.useMutation({
    onSuccess: async () => {
      setEditing(false);
      await refresh();
      toast.success("惯例已更新，已生成待办保持不变");
    },
    onError: error => toast.error(error.message),
  });
  const setEnabled = trpc.routines.setEnabled.useMutation({
    onSuccess: async routine => {
      await refresh();
      toast.success(
        routine.enabled ? "惯例已启用" : "惯例已停用，已有待办保留"
      );
    },
    onError: error => toast.error(error.message),
  });

  const routine = detail.data?.routine;
  const dates = detail.data?.dates ?? [];

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <Link
          to="/routines"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg text-sm text-muted-foreground hover:text-primary focus-visible:outline-ring"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          返回惯例
        </Link>

        {detail.isLoading && (
          <p className="py-8" aria-live="polite">
            正在读取惯例…
          </p>
        )}
        {detail.error && (
          <div className="space-y-3 rounded-2xl border bg-card p-6">
            <p>{detail.error.message}</p>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => void detail.refetch()}
            >
              重试
            </Button>
          </div>
        )}

        {routine && detail.data && (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
                  <Repeat2 className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="break-words text-3xl font-bold tracking-tight">
                    {routine.title}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {dates.length} 个具体日期，已生成{" "}
                    {detail.data.generatedTotal} 条待办
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  className="min-h-11 rounded-xl"
                  onClick={() => setEditing(true)}
                >
                  <Pencil aria-hidden="true" />
                  编辑
                </Button>
                <Switch
                  checked={routine.enabled}
                  disabled={setEnabled.isPending}
                  aria-label={`${routine.enabled ? "停用" : "启用"}惯例`}
                  onCheckedChange={enabled =>
                    setEnabled.mutate({ id: routine.id, enabled })
                  }
                />
              </div>
            </header>

            <p className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
              {routine.enabled
                ? "到达设定日期后自动生成待办；新建或重新启用不会补生成全部过去日期。"
                : "当前已停用，不再生成新待办；已经生成的实例仍可正常处理。"}
            </p>

            <section
              className="surface-card overflow-hidden"
              aria-label="惯例日期与生成记录"
            >
              <div className="border-b px-4 py-4 sm:px-5">
                <h2 className="font-semibold">具体日期与生成记录</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  已生成日期待办独立处理，不随惯例改名或停用而变化。
                </p>
              </div>
              {dates.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground">
                  还没有具体日期，点击“编辑”添加。
                </div>
              ) : (
                <div className="divide-y px-4 sm:px-5">
                  {dates.map(date => (
                    <article
                      key={date.id}
                      className="flex min-h-20 flex-wrap items-center gap-3 py-4"
                    >
                      <CalendarDays
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <div className="min-w-32 flex-1">
                        <time className="font-medium">
                          {date.scheduledDate}
                        </time>
                        <p className="mt-1 break-words text-sm text-muted-foreground">
                          {date.instance?.content ??
                            (date.scheduledDate < detail.data.today
                              ? "未生成待办"
                              : "等待到期生成")}
                        </p>
                      </div>
                      {date.instance ? (
                        <div className="flex items-center gap-3">
                          <span className="rounded-lg bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                            {STATUS_LABELS[date.instance.status]}
                          </span>
                          <Link
                            to={
                              date.instance.status === "active"
                                ? "/backlog"
                                : "/archive"
                            }
                            className="inline-flex min-h-11 items-center rounded-lg text-sm text-primary hover:underline focus-visible:outline-ring"
                          >
                            查看待办
                          </Link>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {date.scheduledDate === detail.data.today
                            ? "今天"
                            : "未生成"}
                        </span>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {routine && editing && (
        <RoutineFormDialog
          open={editing}
          onOpenChange={setEditing}
          routine={{
            title: routine.title,
            dates: dates.map(date => date.scheduledDate),
          }}
          generatedDates={dates
            .filter(date => date.instance)
            .map(date => date.scheduledDate)}
          pending={update.isPending}
          onSubmit={values => update.mutate({ id: routine.id, ...values })}
        />
      )}
    </main>
  );
}
