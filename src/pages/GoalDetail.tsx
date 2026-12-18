import { useState } from "react";
import {
  Check,
  ChevronLeft,
  Circle,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { cascadeConfirmMessage } from "@contracts/goals";
import type { ItemStatus } from "@contracts/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc, type RouterOutputs } from "@/providers/trpc";

type ChildItem = RouterOutputs["goals"]["get"]["children"][number];

const STATUS_LABELS: Record<ItemStatus, string> = {
  active: "进行中",
  completed: "已完成",
  abandoned: "已放弃",
};

export default function GoalDetailPage() {
  const { id = "" } = useParams();
  const utils = trpc.useUtils();
  const detail = trpc.goals.get.useQuery({ id }, { enabled: Boolean(id) });

  const [editingGoal, setEditingGoal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetYear, setTargetYear] = useState("");
  const [pendingStatus, setPendingStatus] = useState<
    "completed" | "abandoned" | null
  >(null);
  const [newChild, setNewChild] = useState("");
  const [newChildDue, setNewChildDue] = useState("");
  const [editingChild, setEditingChild] = useState<ChildItem | null>(null);
  const [childContent, setChildContent] = useState("");
  const [childDue, setChildDue] = useState("");

  const refresh = async () => {
    await Promise.all([
      utils.goals.get.invalidate({ id }),
      utils.goals.list.invalidate(),
      utils.backlog.list.invalidate(),
      utils.archive.list.invalidate(),
    ]);
  };

  const updateGoal = trpc.goals.update.useMutation({
    onSuccess: async () => {
      setEditingGoal(false);
      await refresh();
      toast.success("目标已更新，子待办未受影响");
    },
    onError: error => toast.error(error.message),
  });
  const setGoalStatus = trpc.goals.setStatus.useMutation({
    onSuccess: async (result, variables) => {
      setPendingStatus(null);
      await refresh();
      toast.success(
        variables.status === "active"
          ? `目标已恢复，${result.affectedChildren} 条子待办一并恢复`
          : variables.status === "completed"
            ? "目标已完成，记录仍会保留"
            : "目标已放弃，记录仍会保留"
      );
    },
    onError: error => toast.error(error.message),
  });
  const createChild = trpc.backlog.create.useMutation({
    onSuccess: async () => {
      setNewChild("");
      setNewChildDue("");
      await refresh();
    },
    onError: error => toast.error(error.message),
  });
  const setChildStatus = trpc.backlog.setStatus.useMutation({
    onSuccess: async () => {
      await refresh();
    },
    onError: error => toast.error(error.message),
  });
  const updateChild = trpc.backlog.update.useMutation({
    onSuccess: async () => {
      setEditingChild(null);
      await refresh();
      toast.success("子待办已更新");
    },
    onError: error => toast.error(error.message),
  });

  const goal = detail.data?.goal;
  const children = detail.data?.children ?? [];
  const activeChildren = detail.data?.activeChildren ?? 0;

  const requestEndStatus = (status: "completed" | "abandoned") => {
    if (activeChildren > 0) {
      setPendingStatus(status);
      return;
    }
    if (goal) setGoalStatus.mutate({ id: goal.id, status });
  };

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <Link
          to="/goals"
          className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm text-muted-foreground focus-visible:outline-ring"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          返回目标列表
        </Link>

        {detail.isLoading && (
          <p className="py-8" aria-live="polite">
            正在读取目标…
          </p>
        )}
        {detail.error && (
          <div className="space-y-3 border-y-[1.5px] border-foreground py-6">
            <p>{detail.error.message}</p>
            <Button
              variant="outline"
              className="pressable border-foreground"
              onClick={() => void detail.refetch()}
            >
              重试
            </Button>
          </div>
        )}

        {goal && (
          <>
            <div className="space-y-4 border-b-[1.5px] border-foreground pb-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">
                    {STATUS_LABELS[goal.status]}
                    {goal.targetYear ? ` · ${goal.targetYear} 年` : ""}
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                    {goal.title}
                  </h1>
                  {goal.description && (
                    <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">
                      {goal.description}
                    </p>
                  )}
                </div>
                {goal.status === "active" && (
                  <Button
                    variant="outline"
                    className="pressable min-h-11 shrink-0 border-foreground"
                    onClick={() => {
                      setTitle(goal.title);
                      setDescription(goal.description ?? "");
                      setTargetYear(
                        goal.targetYear ? String(goal.targetYear) : ""
                      );
                      setEditingGoal(true);
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    编辑
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {goal.status === "active" ? (
                  <>
                    <Button
                      variant="outline"
                      className="pressable min-h-11 border-foreground"
                      disabled={setGoalStatus.isPending}
                      onClick={() => requestEndStatus("completed")}
                    >
                      <Check aria-hidden="true" />
                      完成
                    </Button>
                    <Button
                      variant="outline"
                      className="pressable min-h-11 border-foreground"
                      disabled={setGoalStatus.isPending}
                      onClick={() => requestEndStatus("abandoned")}
                    >
                      放弃
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    className="pressable min-h-11 border-foreground"
                    disabled={setGoalStatus.isPending}
                    onClick={() =>
                      setGoalStatus.mutate({ id: goal.id, status: "active" })
                    }
                  >
                    <RotateCcw aria-hidden="true" />
                    恢复为进行中
                  </Button>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                子待办完成不会替你决定目标是否完成。
              </p>
            </div>

            <section className="space-y-4" aria-label="子待办">
              <h2 className="text-lg font-semibold">
                子待办（{children.length}）
              </h2>
              {goal.status === "active" && (
                <form
                  className="space-y-3"
                  onSubmit={event => {
                    event.preventDefault();
                    if (!newChild.trim()) return;
                    createChild.mutate({
                      content: newChild,
                      dueDate: newChildDue || undefined,
                      goalId: goal.id,
                    });
                  }}
                >
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={newChild}
                      onChange={event => setNewChild(event.target.value)}
                      placeholder="添加子待办，一句话就可以"
                      aria-label="新增子待办"
                      maxLength={2000}
                      className="min-h-11 rounded-sm border-foreground bg-transparent text-base shadow-none"
                    />
                    <Button
                      type="submit"
                      className="pressable min-h-11 shrink-0"
                      disabled={!newChild.trim() || createChild.isPending}
                    >
                      <Plus aria-hidden="true" />
                      {createChild.isPending ? "保存中…" : "新增子待办"}
                    </Button>
                  </div>
                  <details className="text-sm">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm focus-visible:outline-ring">
                      添加可选截止日期
                    </summary>
                    <div className="mt-2 flex items-center gap-3">
                      <Label htmlFor="child-due">截止日期</Label>
                      <Input
                        id="child-due"
                        type="date"
                        value={newChildDue}
                        onChange={event => setNewChildDue(event.target.value)}
                        className="min-h-11 w-auto rounded-sm border-foreground bg-transparent shadow-none"
                      />
                    </div>
                  </details>
                </form>
              )}

              {children.length === 0 && (
                <p className="border-y-[1.5px] border-foreground py-8 text-muted-foreground">
                  还没有子待办。目标可以只保留方向，不着急拆分。
                </p>
              )}
              {children.length > 0 && (
                <div className="divide-y-[1.5px] divide-foreground border-y-[1.5px] border-foreground">
                  {children.map(child => (
                    <article
                      key={child.id}
                      className="flex min-h-16 items-start gap-2 py-3"
                    >
                      <span className="grid size-11 shrink-0 place-items-center">
                        {child.status === "active" ? (
                          <Circle aria-hidden="true" />
                        ) : (
                          <Check
                            className={
                              child.status === "abandoned" ? "opacity-40" : ""
                            }
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1 pt-2">
                        <p
                          className={`whitespace-pre-wrap break-words leading-relaxed ${
                            child.status === "completed" ? "line-through" : ""
                          }`}
                        >
                          {child.content}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {child.status === "active"
                            ? ""
                            : `${STATUS_LABELS[child.status]} · `}
                          {child.dueDate ? `截止 ${child.dueDate}` : ""}
                        </p>
                      </div>
                      {child.status === "active" ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="pressable size-11 shrink-0"
                              aria-label={`更多操作：${child.content}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="border-foreground bg-background"
                          >
                            <DropdownMenuItem
                              className="min-h-11 cursor-pointer"
                              onSelect={() => {
                                setEditingChild(child);
                                setChildContent(child.content);
                                setChildDue(child.dueDate ?? "");
                              }}
                            >
                              <Pencil aria-hidden="true" />
                              编辑
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="min-h-11 cursor-pointer"
                              onSelect={() =>
                                setChildStatus.mutate({
                                  id: child.id,
                                  status: "completed",
                                })
                              }
                            >
                              <Check aria-hidden="true" />
                              完成
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="min-h-11 cursor-pointer"
                              onSelect={() =>
                                setChildStatus.mutate({
                                  id: child.id,
                                  status: "abandoned",
                                })
                              }
                            >
                              放弃
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <Button
                          variant="outline"
                          className="pressable min-h-11 shrink-0 border-foreground"
                          disabled={setChildStatus.isPending}
                          onClick={() =>
                            setChildStatus.mutate({
                              id: child.id,
                              status: "active",
                            })
                          }
                        >
                          <RotateCcw aria-hidden="true" />
                          恢复
                        </Button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <Dialog open={editingGoal} onOpenChange={setEditingGoal}>
        <DialogContent className="border-foreground bg-background sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>编辑目标</DialogTitle>
            <DialogDescription>
              编辑目标不会改变已有子待办的正文和状态。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              if (!goal || !title.trim()) return;
              updateGoal.mutate({
                id: goal.id,
                title,
                description: description || null,
                targetYear: targetYear ? Number(targetYear) : null,
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="edit-goal-title">标题</Label>
              <Input
                id="edit-goal-title"
                value={title}
                onChange={event => setTitle(event.target.value)}
                required
                maxLength={200}
                className="min-h-11 border-foreground bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-goal-description">描述</Label>
              <Textarea
                id="edit-goal-description"
                value={description}
                onChange={event => setDescription(event.target.value)}
                maxLength={2000}
                className="min-h-20 resize-none border-foreground bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-goal-year">年份</Label>
              <Input
                id="edit-goal-year"
                type="number"
                min={2000}
                max={2100}
                value={targetYear}
                onChange={event => setTargetYear(event.target.value)}
                className="min-h-11 w-32 border-foreground bg-transparent"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="pressable min-h-11 border-foreground"
                onClick={() => setEditingGoal(false)}
              >
                取消
              </Button>
              <Button
                type="submit"
                className="pressable min-h-11"
                disabled={!title.trim() || updateGoal.isPending}
              >
                {updateGoal.isPending ? "保存中…" : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingStatus !== null}
        onOpenChange={open => !open && setPendingStatus(null)}
      >
        <DialogContent className="border-foreground bg-background sm:max-w-md">
          <DialogHeader>
            <DialogTitle>存在未完成的子待办</DialogTitle>
            <DialogDescription>
              {cascadeConfirmMessage(activeChildren)}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            此前已单独设为其他结束状态的子待办保持原状态，不会被覆盖。
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              className="pressable min-h-11 border-foreground"
              onClick={() => setPendingStatus(null)}
            >
              取消
            </Button>
            <Button
              className="pressable min-h-11"
              disabled={setGoalStatus.isPending}
              onClick={() =>
                goal &&
                pendingStatus &&
                setGoalStatus.mutate({
                  id: goal.id,
                  status: pendingStatus,
                  confirmActiveChildren: true,
                })
              }
            >
              确认并继续
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingChild !== null}
        onOpenChange={open => !open && setEditingChild(null)}
      >
        <DialogContent className="border-foreground bg-background sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>编辑子待办</DialogTitle>
            <DialogDescription>
              修改子待办不会影响任何日计划文字。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              if (editingChild)
                updateChild.mutate({
                  id: editingChild.id,
                  content: childContent,
                  dueDate: childDue || null,
                });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="edit-child-content">正文</Label>
              <Input
                id="edit-child-content"
                value={childContent}
                onChange={event => setChildContent(event.target.value)}
                required
                maxLength={2000}
                className="min-h-11 border-foreground bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-child-due">可选截止日期</Label>
              <Input
                id="edit-child-due"
                type="date"
                value={childDue}
                onChange={event => setChildDue(event.target.value)}
                className="min-h-11 border-foreground bg-transparent"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="pressable min-h-11 border-foreground"
                onClick={() => setEditingChild(null)}
              >
                取消
              </Button>
              <Button
                type="submit"
                className="pressable min-h-11"
                disabled={!childContent.trim() || updateChild.isPending}
              >
                {updateChild.isPending ? "保存中…" : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
