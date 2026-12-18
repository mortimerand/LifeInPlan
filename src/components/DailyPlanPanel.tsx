import { useEffect, useMemo, useState } from "react";
import { Check, Circle, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import type { PlanDateState } from "@contracts/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DateNavigator } from "./DateNavigator";
import { trpc, type RouterOutputs } from "@/providers/trpc";

type PlanSlot = NonNullable<RouterOutputs["plans"]["getOrCreate"]["plan"]>["slots"][number];

const stateCopy: Record<PlanDateState, string> = {
  future: "明天想做什么？空白时段不需要安排。",
  today: "今天的计划按原样保留，只记录完成状态。",
  past: "过去的计划和完成状态均只读。",
};

export function DailyPlanPanel({ date }: { date: string }) {
  const utils = trpc.useUtils();
  const planQuery = trpc.plans.getOrCreate.useQuery({ date });
  const [edits, setEdits] = useState<Record<string, string>>({});
  const plan = planQuery.data?.plan;
  const state = planQuery.data?.dateState;

  const drafts = useMemo(
    () =>
      Object.fromEntries(
        (plan?.slots ?? []).map((slot) => [slot.id, edits[slot.id] ?? slot.content]),
      ),
    [edits, plan],
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      void utils.plans.getOrCreate.invalidate({ date });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [date, utils]);

  const dirty = useMemo(
    () => plan?.slots.some((slot) => drafts[slot.id] !== slot.content) ?? false,
    [drafts, plan],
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
    onError: (error) => toast.error(error.message),
  });
  const toggle = trpc.plans.setTodaySlotDone.useMutation({
    onSuccess: async () => {
      await utils.plans.getOrCreate.invalidate({ date });
    },
    onError: (error) => toast.error(error.message),
  });

  const savePlan = () => {
    if (!plan || state !== "future") return;
    save.mutate({
      date,
      contents: plan.slots.map((slot) => ({
        slotId: slot.id,
        content: drafts[slot.id] ?? "",
      })),
    });
  };

  return (
    <section className="quiet-scroll h-full overflow-y-auto" aria-label="日计划">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-6">
        <DateNavigator date={date} />
        {state && <p className="text-sm text-muted-foreground">{stateCopy[state]}</p>}

        {planQuery.isLoading && (
          <div className="flex min-h-40 items-center justify-center gap-3" aria-live="polite">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            正在读取日计划
          </div>
        )}
        {planQuery.error && (
          <div className="space-y-3 border-y-[1.5px] border-foreground py-6">
            <p>{planQuery.error.message}</p>
            <Button variant="outline" className="pressable border-foreground" onClick={() => void planQuery.refetch()}>
              重试
            </Button>
          </div>
        )}
        {!planQuery.isLoading && !planQuery.error && !plan && (
          <div className="border-y-[1.5px] border-foreground py-8">
            <h2 className="font-semibold">这一天没有日计划</h2>
            <p className="mt-2 text-muted-foreground">过去不补写，原计划的位置会保持原样。</p>
          </div>
        )}

        {plan && state && (
          <div className="divide-y-[1.5px] divide-foreground border-y-[1.5px] border-foreground">
            {plan.slots.map((slot) => (
              <PlanSlotRow
                key={slot.id}
                slot={slot}
                state={state}
                value={drafts[slot.id] ?? ""}
                disabled={toggle.isPending}
                onChange={(value) => setEdits((current) => ({ ...current, [slot.id]: value }))}
                onToggle={() => toggle.mutate({ date, slotId: slot.id, isDone: !slot.isDone })}
              />
            ))}
          </div>
        )}

        {plan && state === "future" && (
          <div className="flex items-center gap-3">
            <Button
              className="pressable min-h-11"
              disabled={!dirty || save.isPending}
              onClick={savePlan}
            >
              {save.isPending ? "正在保存…" : "保存计划"}
            </Button>
            <span className="text-sm text-muted-foreground" aria-live="polite">
              {dirty ? "有尚未保存的修改" : "所有修改已保存"}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

function PlanSlotRow({
  slot,
  state,
  value,
  disabled,
  onChange,
  onToggle,
}: {
  slot: PlanSlot;
  state: PlanDateState;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onToggle: () => void;
}) {
  return (
    <article className="grid grid-cols-[64px_1fr] gap-3 py-5 sm:grid-cols-[78px_1fr] sm:gap-5">
      <time className="pt-1 font-mono text-sm tabular-nums">{slot.timeLabel}</time>
      <div className="min-w-0">
        <div className="flex min-h-7 items-start justify-between gap-3">
          <h3 className="font-medium">{slot.defaultContent}</h3>
          {state === "today" && (
            <button
              type="button"
              className="pressable grid size-11 shrink-0 -translate-y-2 place-items-center rounded-sm focus-visible:outline-ring"
              aria-label={slot.isDone ? `取消完成：${slot.defaultContent}` : `完成：${slot.defaultContent}`}
              aria-pressed={slot.isDone}
              disabled={disabled}
              onClick={onToggle}
            >
              {slot.isDone ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
            </button>
          )}
          {state === "past" && slot.isDone && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <Check className="size-4" aria-hidden="true" /> 已完成
            </span>
          )}
        </div>
        {state === "future" ? (
          <Textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="留白，或写下这个时段的安排"
            aria-label={`${slot.timeLabel} ${slot.defaultContent}的计划`}
            className="mt-2 min-h-20 resize-none rounded-sm border-foreground bg-transparent text-base shadow-none focus-visible:ring-ring"
          />
        ) : (
          <p className={`mt-2 whitespace-pre-wrap break-words ${slot.isDone ? "line-through" : ""}`}>
            {slot.content || "未安排"}
          </p>
        )}
      </div>
    </article>
  );
}
