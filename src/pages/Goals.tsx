import { useState } from "react";
import { ChevronRight, Flag, Plus } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ITEM_STATUSES, type ItemStatus } from "@contracts/types";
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
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/providers/trpc";

const STATUS_LABELS: Record<ItemStatus, string> = {
  active: "进行中",
  completed: "已完成",
  abandoned: "已放弃",
};

export default function GoalsPage() {
  const utils = trpc.useUtils();
  const [status, setStatus] = useState<ItemStatus>("active");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetYear, setTargetYear] = useState("");

  const list = trpc.goals.list.useQuery({ status });
  const create = trpc.goals.create.useMutation({
    onSuccess: async () => {
      setCreating(false);
      setTitle("");
      setDescription("");
      setTargetYear("");
      await utils.goals.list.invalidate();
      toast.success("目标已创建，需要时再添加子待办");
    },
    onError: error => toast.error(error.message),
  });

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">目标</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              目标只提供候选子待办，不替用户判断是否完成。
            </p>
          </div>
          <Button
            className="pressable min-h-11"
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden="true" />
            新目标
          </Button>
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="目标状态筛选"
        >
          {ITEM_STATUSES.map(value => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              className={`min-h-11 rounded-xl border px-4 transition-colors focus-visible:outline-ring ${
                status === value
                  ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
              }`}
              onClick={() => setStatus(value)}
            >
              {STATUS_LABELS[value]}
              {list.data ? `（${list.data.counts[value]}）` : ""}
            </button>
          ))}
        </div>

        {list.isLoading && (
          <p className="py-8" aria-live="polite">
            正在读取目标…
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
        {list.data && list.data.goals.length === 0 && (
          <div className="border-y-[1.5px] border-border py-8">
            <h2 className="font-semibold">
              还没有{STATUS_LABELS[status]}的目标
            </h2>
            <p className="mt-2 text-muted-foreground">
              无法或暂时不想拆分时，只保留目标本身就可以。
            </p>
          </div>
        )}
        {list.data && list.data.goals.length > 0 && (
          <div className="surface-card divide-y px-4 sm:px-5">
            {list.data.goals.map(goal => (
              <Link
                key={goal.id}
                to={`/goals/${goal.id}`}
                className="flex min-h-16 items-center gap-3 py-3 focus-visible:outline-ring"
              >
                <Flag className="size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{goal.title}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {[
                      goal.description,
                      goal.targetYear ? `${goal.targetYear} 年` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "未填写描述"}
                  </p>
                </div>
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="border-border bg-background sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>新目标</DialogTitle>
            <DialogDescription>
              标题必填，描述和年份可选。目标不直接占据当前待办数量。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              if (!title.trim()) return;
              create.mutate({
                title,
                description: description || undefined,
                targetYear: targetYear ? Number(targetYear) : undefined,
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="goal-title">标题</Label>
              <Input
                id="goal-title"
                value={title}
                onChange={event => setTitle(event.target.value)}
                required
                maxLength={200}
                className="min-h-11 border-border bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal-description">描述（可选）</Label>
              <Textarea
                id="goal-description"
                value={description}
                onChange={event => setDescription(event.target.value)}
                maxLength={2000}
                className="min-h-20 resize-none border-border bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal-year">年份（可选）</Label>
              <Input
                id="goal-year"
                type="number"
                min={2000}
                max={2100}
                value={targetYear}
                onChange={event => setTargetYear(event.target.value)}
                className="min-h-11 w-32 border-border bg-transparent"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="pressable min-h-11 border-border"
                onClick={() => setCreating(false)}
              >
                取消
              </Button>
              <Button
                type="submit"
                className="pressable min-h-11"
                disabled={!title.trim() || create.isPending}
              >
                {create.isPending ? "创建中…" : "创建目标"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
