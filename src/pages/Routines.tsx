import { useState } from "react";
import { CalendarDays, ChevronRight, Plus, Repeat2 } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { RoutineFormDialog } from "@/components/RoutineFormDialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/providers/trpc";

export default function RoutinesPage() {
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState<"enabled" | "disabled">("enabled");
  const [creating, setCreating] = useState(false);
  const list = trpc.routines.list.useQuery();

  const refresh = async () => {
    await Promise.all([
      utils.routines.list.invalidate(),
      utils.backlog.list.invalidate(),
    ]);
  };
  const create = trpc.routines.create.useMutation({
    onSuccess: async () => {
      setCreating(false);
      await refresh();
      toast.success("惯例已创建");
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

  const routines = (list.data?.routines ?? []).filter(routine =>
    filter === "enabled" ? routine.enabled : !routine.enabled
  );

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">惯例</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              在具体日期自动生成待办，不自动加入日计划。
            </p>
          </div>
          <Button
            className="pressable min-h-11 rounded-xl"
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden="true" />
            新惯例
          </Button>
        </header>

        <div
          className="grid grid-cols-2 rounded-xl bg-muted p-1"
          role="tablist"
          aria-label="惯例状态"
        >
          {(["enabled", "disabled"] as const).map(value => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={`min-h-11 rounded-lg text-sm transition-colors focus-visible:outline-ring ${
                filter === value
                  ? "bg-card font-semibold text-primary shadow-sm"
                  : "text-muted-foreground hover:text-primary"
              }`}
              onClick={() => setFilter(value)}
            >
              {value === "enabled" ? "启用中" : "已停用"}
              {list.data ? `（${list.data.counts[value]}）` : ""}
            </button>
          ))}
        </div>

        {list.isLoading && (
          <p className="py-8" aria-live="polite">
            正在读取惯例…
          </p>
        )}
        {list.error && (
          <div className="space-y-3 rounded-2xl border bg-card p-6">
            <p>{list.error.message}</p>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => void list.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {list.data && routines.length === 0 && (
          <div className="surface-card p-8 text-center">
            <Repeat2
              className="mx-auto size-8 text-primary"
              aria-hidden="true"
            />
            <h2 className="mt-4 font-semibold">
              {filter === "enabled" ? "还没有启用中的惯例" : "没有已停用的惯例"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              例如换毛巾、换洗床单，设置日期后静候待办出现即可。
            </p>
          </div>
        )}
        {routines.length > 0 && (
          <section
            className="surface-card divide-y px-4 sm:px-5"
            aria-label="惯例列表"
          >
            {routines.map(routine => (
              <article
                key={routine.id}
                className="flex min-h-20 items-center gap-2 py-3"
              >
                <Link
                  to={`/routines/${routine.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-ring"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <Repeat2 className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {routine.title}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{routine.dates.length} 个日期</span>
                      <span>已生成 {routine.generatedTotal} 条</span>
                      {routine.nextDate && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3" aria-hidden="true" />
                          下次 {routine.nextDate}
                        </span>
                      )}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
                <Switch
                  checked={routine.enabled}
                  disabled={setEnabled.isPending}
                  aria-label={`${routine.enabled ? "停用" : "启用"}惯例 ${routine.title}`}
                  onCheckedChange={enabled =>
                    setEnabled.mutate({ id: routine.id, enabled })
                  }
                />
              </article>
            ))}
          </section>
        )}
      </div>

      {creating && (
        <RoutineFormDialog
          open={creating}
          onOpenChange={setCreating}
          pending={create.isPending}
          onSubmit={values => create.mutate(values)}
        />
      )}
    </main>
  );
}
