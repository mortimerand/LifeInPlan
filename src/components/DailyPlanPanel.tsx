import { useEffect, useMemo, useState } from "react";
import { Check, Circle, LoaderCircle } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { addDays, formatChineseDate, localDateKey } from "@contracts/dates";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trpc, type RouterOutputs } from "@/providers/trpc";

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
      className="quiet-scroll h-full overflow-y-auto"
      aria-label="日计划"
    >
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-foreground pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">日计划</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {`${date.slice(0, 4)}年${formatChineseDate(date)}`}
            </p>
          </div>
          {plan && editable && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="pressable min-h-11 border-foreground"
                disabled={!dirty || save.isPending}
                onClick={() => setEdits({})}
              >
                取消
              </Button>
              <Button
                className="pressable min-h-11"
                disabled={!dirty || save.isPending}
                onClick={savePlan}
              >
                {save.isPending ? "正在保存…" : "保存"}
              </Button>
            </div>
          )}
        </div>

        <div
          className="grid grid-cols-2 rounded-sm border-[1.5px] border-foreground"
          role="tablist"
          aria-label="日计划日期"
        >
          <Link
            to="/plan/today"
            role="tab"
            aria-selected={day === "today"}
            className={`flex min-h-11 items-center justify-center rounded-sm focus-visible:outline-ring ${
              day === "today" ? "bg-accent font-semibold" : ""
            }`}
          >
            今天
          </Link>
          <Link
            to="/plan/tomorrow"
            role="tab"
            aria-selected={day === "tomorrow"}
            className={`flex min-h-11 items-center justify-center rounded-sm border-l-[1.5px] border-foreground focus-visible:outline-ring ${
              day === "tomorrow" ? "bg-accent font-semibold" : ""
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
          <div className="space-y-3 border-y-[1.5px] border-foreground py-6">
            <p>{planQuery.error.message}</p>
            <Button
              variant="outline"
              className="pressable border-foreground"
              onClick={() => void planQuery.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {!planQuery.isLoading && !planQuery.error && !plan && (
          <div className="border-y-[1.5px] border-foreground py-8">
            <h2 className="font-semibold">这一天没有日计划</h2>
            <p className="mt-2 text-muted-foreground">
              过去不补写，原计划的位置会保持原样。
            </p>
          </div>
        )}

        {plan && (
          <div className="divide-y-[1.5px] divide-foreground border-y-[1.5px] border-foreground">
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
  return (
    <article className="grid grid-cols-[64px_1fr] gap-3 py-5 sm:grid-cols-[78px_1fr] sm:gap-5">
      <time className="pt-1 font-mono text-sm tabular-nums">
        {slot.timeLabel}
      </time>
      <div className="min-w-0">
        <div className="flex min-h-7 items-start justify-between gap-3">
          <h3 className="font-medium">{slot.defaultContent}</h3>
          {!editable && (
            <button
              type="button"
              className="pressable grid size-11 shrink-0 -translate-y-2 place-items-center rounded-sm focus-visible:outline-ring"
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
                <Check aria-hidden="true" />
              ) : (
                <Circle aria-hidden="true" />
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
            className="mt-2 min-h-20 resize-none rounded-sm border-foreground bg-transparent text-base shadow-none focus-visible:ring-ring"
          />
        ) : (
          <p
            className={`mt-2 whitespace-pre-wrap break-words ${slot.isDone ? "line-through" : ""}`}
          >
            {slot.content || "未安排"}
          </p>
        )}
      </div>
    </article>
  );
}
