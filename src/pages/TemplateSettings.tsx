import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  GripVertical,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import {
  DEFAULT_SLOT_COLOR,
  normalizeTimeLabel,
  SLOT_COLORS,
  timeLabelParts,
  type SlotColor,
} from "@contracts/templates";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trpc, type RouterOutputs } from "@/providers/trpc";
import { slotColorMeta } from "@/lib/slot-colors";

type Template = NonNullable<RouterOutputs["template"]["getDefault"]>;
type DraftSlot = {
  key: string;
  id?: string;
  start: string;
  end: string;
  defaultContent: string;
  color: SlotColor;
  enabled: boolean;
};

function toDraft(slot: Template["slots"][number]): DraftSlot {
  return {
    key: slot.id,
    id: slot.id,
    ...timeLabelParts(slot.timeLabel),
    defaultContent: slot.defaultContent,
    color: slot.color,
    enabled: slot.enabled,
  };
}

function comparable(slots: DraftSlot[]) {
  return slots.map(slot => ({
    id: slot.id,
    start: slot.start,
    end: slot.end,
    defaultContent: slot.defaultContent,
    color: slot.color,
    enabled: slot.enabled,
  }));
}

function labelFor(slot: DraftSlot) {
  return slot.end ? `${slot.start} – ${slot.end}` : slot.start;
}

export default function TemplateSettingsPage() {
  const utils = trpc.useUtils();
  const templateQuery = trpc.template.getDefault.useQuery();
  const serverSlots = useMemo(
    () => templateQuery.data?.slots.map(toDraft) ?? [],
    [templateQuery.data]
  );
  const [drafts, setDrafts] = useState<DraftSlot[] | null>(null);
  const [editing, setEditing] = useState<DraftSlot | null>(null);
  const slots = drafts ?? serverSlots;
  const dirty =
    drafts !== null &&
    JSON.stringify(comparable(drafts)) !==
      JSON.stringify(comparable(serverSlots));

  useEffect(() => {
    if (!dirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  const update = trpc.template.updateDefault.useMutation({
    onSuccess: async () => {
      setDrafts(null);
      await Promise.all([
        utils.template.getDefault.invalidate(),
        utils.plans.getOrCreate.invalidate(),
      ]);
      toast.success("固定时段模板已保存，后续日计划已更新");
    },
    onError: error => toast.error(error.message),
  });

  const updateSlot = (key: string, values: Partial<DraftSlot>) => {
    setDrafts(current =>
      (current ?? serverSlots).map(slot =>
        slot.key === key ? { ...slot, ...values } : slot
      )
    );
  };

  const moveSlot = (index: number, direction: -1 | 1) => {
    const destination = index + direction;
    if (destination < 0 || destination >= slots.length) return;
    setDrafts(current => {
      const next = [...(current ?? serverSlots)];
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  };

  const save = () => {
    update.mutate({
      slots: slots.map(slot => ({
        id: slot.id,
        timeLabel: labelFor(slot),
        defaultContent: slot.defaultContent,
        color: slot.color,
        enabled: slot.enabled,
      })),
    });
  };

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        <Link
          to="/settings"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          返回设置
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">固定时段模板</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              设置每天使用的固定时段，从明天起应用到后续日计划。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {dirty && (
              <Button
                variant="outline"
                className="min-h-11 rounded-xl"
                onClick={() => setDrafts(null)}
              >
                取消修改
              </Button>
            )}
            <Button
              className="min-h-11 rounded-xl"
              disabled={!dirty || update.isPending}
              onClick={save}
            >
              {update.isPending ? "保存中…" : "保存模板"}
            </Button>
            <Button
              className="min-h-11 rounded-xl"
              disabled={slots.length >= 100}
              onClick={() =>
                setEditing({
                  key: crypto.randomUUID(),
                  start: "",
                  end: "",
                  defaultContent: "",
                  color:
                    SLOT_COLORS[slots.length % SLOT_COLORS.length] ??
                    DEFAULT_SLOT_COLOR,
                  enabled: true,
                })
              }
            >
              <Plus aria-hidden="true" />
              新增时段
            </Button>
          </div>
        </header>

        {templateQuery.isLoading && (
          <p className="rounded-2xl border bg-card p-8" aria-live="polite">
            正在读取固定时段模板…
          </p>
        )}
        {templateQuery.error && (
          <div className="space-y-4 rounded-2xl border bg-card p-6">
            <p>{templateQuery.error.message}</p>
            <Button
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => void templateQuery.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {templateQuery.data === null && (
          <p className="rounded-2xl border bg-card p-8">
            默认固定时段模板不存在，请重新登录后重试。
          </p>
        )}

        {templateQuery.data && (
          <section
            className="overflow-hidden rounded-2xl border bg-card shadow-[0_12px_36px_rgba(93,72,160,0.07)]"
            aria-label="模板时段"
          >
            {slots.map((slot, index) => (
              <article
                key={slot.key}
                className={`flex flex-wrap items-center gap-2 border-b border-l-4 px-3 py-3 last:border-b-0 sm:flex-nowrap sm:gap-3 sm:px-5 ${slotColorMeta[slot.color].border} ${
                  slot.enabled
                    ? slotColorMeta[slot.color].surface
                    : "bg-muted/35 text-muted-foreground"
                }`}
              >
                <GripVertical
                  className="hidden size-4 shrink-0 text-muted-foreground sm:block"
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <time
                    className={`w-32 shrink-0 font-mono text-sm font-medium tabular-nums ${slotColorMeta[slot.color].text}`}
                  >
                    {labelFor(slot)}
                  </time>
                  <p className="min-w-0 flex-1 break-words text-sm sm:text-base">
                    {slot.defaultContent || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-lg"
                    disabled={index === 0}
                    aria-label={`上移时段 ${labelFor(slot)}`}
                    onClick={() => moveSlot(index, -1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-lg"
                    disabled={index === slots.length - 1}
                    aria-label={`下移时段 ${labelFor(slot)}`}
                    onClick={() => moveSlot(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-xl"
                    aria-label={`编辑时段 ${labelFor(slot)}`}
                    onClick={() => setEditing({ ...slot })}
                  >
                    <Pencil aria-hidden="true" />
                  </Button>
                  {!slot.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 rounded-xl"
                      aria-label={`移除未保存时段 ${labelFor(slot)}`}
                      onClick={() =>
                        setDrafts(current =>
                          (current ?? serverSlots).filter(
                            item => item.key !== slot.key
                          )
                        )
                      }
                    >
                      <X aria-hidden="true" />
                    </Button>
                  )}
                  <Switch
                    checked={slot.enabled}
                    className="ml-1 h-6 w-11 data-[state=checked]:bg-primary [&_span]:size-5 [&_span]:data-[state=checked]:translate-x-5"
                    aria-label={`${slot.enabled ? "停用" : "启用"}时段 ${labelFor(slot)}`}
                    onCheckedChange={enabled =>
                      updateSlot(slot.key, { enabled })
                    }
                  />
                </div>
              </article>
            ))}
          </section>
        )}

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {dirty
            ? "有尚未保存的修改。已有时段只能停用，不能删除。"
            : "保存后更新后续日计划；今天和过去保持不变。"}
        </p>
      </div>

      <Dialog
        open={editing !== null}
        onOpenChange={open => !open && setEditing(null)}
      >
        <DialogContent className="rounded-2xl border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "编辑时段" : "新增时段"}</DialogTitle>
            <DialogDescription>
              时间可以只填开始时间，也可以填写开始和结束时间。
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="space-y-4"
              onSubmit={event => {
                event.preventDefault();
                const timeLabel = normalizeTimeLabel(labelFor(editing));
                if (!timeLabel) {
                  toast.error("请填写有效的开始和结束时间");
                  return;
                }
                const next = {
                  ...editing,
                  ...timeLabelParts(timeLabel),
                };
                setDrafts(current => {
                  const base = current ?? serverSlots;
                  return base.some(slot => slot.key === next.key)
                    ? base.map(slot => (slot.key === next.key ? next : slot))
                    : [...base, next];
                });
                setEditing(null);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="slot-start">开始时间</Label>
                  <Input
                    id="slot-start"
                    type="time"
                    required
                    value={editing.start}
                    onChange={event =>
                      setEditing(current =>
                        current
                          ? { ...current, start: event.target.value }
                          : null
                      )
                    }
                    className="min-h-11 rounded-xl bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slot-end">结束时间（可选）</Label>
                  <Input
                    id="slot-end"
                    type="time"
                    value={editing.end}
                    onChange={event =>
                      setEditing(current =>
                        current ? { ...current, end: event.target.value } : null
                      )
                    }
                    className="min-h-11 rounded-xl bg-background"
                  />
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">时段颜色</legend>
                <div className="grid grid-cols-3 gap-2">
                  {SLOT_COLORS.map(color => {
                    const meta = slotColorMeta[color];
                    const selected = editing.color === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-background px-2 text-sm transition-all focus-visible:outline-ring ${
                          selected
                            ? `ring-2 ring-offset-2 ${meta.selected}`
                            : "hover:bg-accent"
                        }`}
                        aria-pressed={selected}
                        onClick={() =>
                          setEditing(current =>
                            current ? { ...current, color } : null
                          )
                        }
                      >
                        <span
                          className={`size-3 rounded-full ${meta.swatch}`}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="slot-content">默认安排（可留白）</Label>
                <Input
                  id="slot-content"
                  value={editing.defaultContent}
                  maxLength={200}
                  placeholder="例如：起床、整理"
                  onChange={event =>
                    setEditing(current =>
                      current
                        ? { ...current, defaultContent: event.target.value }
                        : null
                    )
                  }
                  className="min-h-11 rounded-xl bg-background"
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-xl"
                  onClick={() => setEditing(null)}
                >
                  取消
                </Button>
                <Button type="submit" className="min-h-11 rounded-xl">
                  应用到模板
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
