import { useEffect, useMemo, useState } from "react";
import { Check, Circle, LoaderCircle } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { addDays, formatChineseDate, localDateKey } from "@contracts/dates";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trpc, type RouterOutputs } from "@/providers/trpc";
import { slotColorMeta } from "@/lib/slot-colors";

type PlanSlot = NonNullable<
  RouterOutputs["plans"]["getOrCreate"]["plan"]
>["slots"][number];

export function DailyPlanPanel({ day }: { day: "today" | "tomorrow" }) {
  const utils = trpc.useUtils();
  const today = localDateKey();
  const date = day === "tomorrow" ? addDays(today, 1) : today;
  const editable = day === "tomorrow";
  const planQuery = trpc.plans.getOrCreate.useQuery({ date });
  const [edits, setEdits] = useState<Record<string, string>>({});
  const plan = planQuery.data?.plan;

  const drafts = useMemo(
    () =>
      Object.fromEntries(
        (plan?.slots ?? []).map(slot => [
          slot.id,
          edits[slot.id] ?? slot.content,
        ])
      ),
    [edits, plan]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      void utils.plans.getOrCreate.invalidate({ date });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [date, utils]);

  const dirty = useMemo(
    () => plan?.slots.some(slot => drafts[slot.id] !== slot.content) ?? false,
    [drafts, plan]
  );

  useEffect(() => {
    if (!dirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  const save = trpc.plans.saveFutureContent.useMutation({
    onSuccess: async () => {
      setEdits({});
      await utils.plans.getOrCreate.invalidate({ date });
      toast.success("计划已保存");
    },
    onError: error => toast.error(error.message),
  });
  const toggle = trpc.plans.setTodaySlotDone.useMutation({
    onSuccess: async () => {
      await utils.plans.getOrCreate.invalidate({ date });
    },
    onError: error => toast.error(error.message),
  });

  const savePlan = () => {
    if (!plan || !editable) return;
    save.mutate({
      date,
      contents: plan.slots.map(slot => ({
        slotId: slot.id,
        content: drafts[slot.id] ?? "",
      })),
    });
  };

  return (
    <section
      className="surface-card quiet-scroll h-full overflow-y-auto"
      aria-label="日计划"
    >
      <div className="space-y-5 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">日计划</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {`${date.slice(0, 4)}年${formatChineseDate(date)}`}
            </p>
          </div>
          {plan && editable && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="min-h-11 rounded-xl"
                disabled={!dirty || save.isPending}
                onClick={() => setEdits({})}
              >
                取消
              </Button>
              <Button
                className="min-h-11 rounded-xl"
                disabled={!dirty || save.isPending}
                onClick={savePlan}
              >
                {save.isPending ? "正在保存…" : "保存"}
              </Button>
            </div>
          )}
        </header>

        <div
          className="grid grid-cols-2 rounded-xl bg-muted p-1"
          role="tablist"
          aria-label="日计划日期"
        >
          <Link
            to="/plan/today"
            role="tab"
            aria-selected={day === "today"}
            className={`flex min-h-10 items-center justify-center rounded-lg text-sm transition-all focus-visible:outline-ring ${
              day === "today"
                ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-primary"
            }`}
          >
            今天
          </Link>
          <Link
            to="/plan/tomorrow"
            role="tab"
            aria-selected={day === "tomorrow"}
            className={`flex min-h-10 items-center justify-center rounded-lg text-sm transition-all focus-visible:outline-ring ${
              day === "tomorrow"
                ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-primary"
            }`}
          >
            明天
          </Link>
        </div>

        <p className="text-sm text-muted-foreground">
          {editable
            ? "明天想做什么？空白时段不需要安排。"
            : "今天的计划按原样保留，只记录完成状态。"}
        </p>

        {planQuery.isLoading && (
          <div
            className="flex min-h-40 items-center justify-center gap-3"
            aria-live="polite"
          >
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            正在读取日计划
          </div>
        )}
        {planQuery.error && (
          <div className="space-y-3 rounded-2xl border bg-background p-6">
            <p>{planQuery.error.message}</p>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => void planQuery.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {!planQuery.isLoading && !planQuery.error && !plan && (
          <div className="rounded-2xl bg-background p-6">
            <h2 className="font-semibold">这一天没有日计划</h2>
            <p className="mt-2 text-muted-foreground">
              过去不补写，原计划的位置会保持原样。
            </p>
          </div>
        )}

        {plan && (
          <div className="divide-y divide-border/80">
            {plan.slots.map(slot => (
              <PlanSlotRow
                key={slot.id}
                slot={slot}
                editable={editable}
                value={drafts[slot.id] ?? ""}
                disabled={toggle.isPending}
                onChange={value =>
                  setEdits(current => ({ ...current, [slot.id]: value }))
                }
                onToggle={() =>
                  toggle.mutate({ date, slotId: slot.id, isDone: !slot.isDone })
                }
              />
            ))}
          </div>
        )}

        {plan && editable && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {dirty ? "有尚未保存的修改" : "所有修改已保存"}
          </p>
        )}
      </div>
    </section>
  );
}

function PlanSlotRow({
  slot,
  editable,
  value,
  disabled,
  onChange,
  onToggle,
}: {
  slot: PlanSlot;
  editable: boolean;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onToggle: () => void;
}) {
  const color = slotColorMeta[slot.color];
  return (
    <article
      className={`grid grid-cols-[92px_1fr] gap-2 border-l-4 px-3 py-5 first:pt-3 last:pb-3 sm:grid-cols-[116px_1fr] sm:gap-4 sm:px-4 ${color.border} ${
        slot.isDone && !editable ? "bg-emerald-50/80" : color.surface
      }`}
    >
      <time
        className={`pt-1 font-mono text-xs font-medium tabular-nums sm:text-sm ${color.text}`}
      >
        {slot.timeLabel}
      </time>
      <div className="min-w-0">
        <div className="flex min-h-7 items-start justify-between gap-3">
          <h3 className="font-medium">{slot.defaultContent || "自由安排"}</h3>
          {!editable && (
            <button
              type="button"
              className={`pressable grid size-11 shrink-0 -translate-y-2 place-items-center rounded-full focus-visible:outline-ring ${
                slot.isDone
                  ? "bg-emerald-500 text-white"
                  : "text-primary/40 hover:bg-accent hover:text-primary"
              }`}
              aria-label={
                slot.isDone
                  ? `取消完成：${slot.defaultContent}`
                  : `完成：${slot.defaultContent}`
              }
              aria-pressed={slot.isDone}
              disabled={disabled}
              onClick={onToggle}
            >
              {slot.isDone ? (
                <Check className="size-5" aria-hidden="true" />
              ) : (
                <Circle className="size-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
        {editable ? (
          <Textarea
            value={value}
            onChange={event => onChange(event.target.value)}
            placeholder="留白，或写下这个时段的安排"
            aria-label={`${slot.timeLabel} ${slot.defaultContent}的计划`}
            className="mt-2 min-h-16 resize-none rounded-xl border-input bg-background text-base shadow-none focus-visible:ring-ring/30"
          />
        ) : (
          <p
            className={`mt-1 whitespace-pre-wrap break-words text-sm leading-6 ${
              slot.isDone ? "text-muted-foreground line-through" : ""
            }`}
          >
            {slot.content || "未安排"}
          </p>
        )}
      </div>
    </article>
  );
}
