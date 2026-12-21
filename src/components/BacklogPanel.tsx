import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Check,
  Circle,
  Flag,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat2,
} from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import {
  moveBacklogItem,
  moveBacklogItemByOffset,
  partitionBacklog,
} from "@contracts/backlog";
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
import { trpc, type RouterOutputs } from "@/providers/trpc";

type BacklogItem = RouterOutputs["backlog"]["list"]["visibleItems"][number];
type ItemStatus = "completed" | "abandoned" | "active";

export function BacklogPanel({ standalone = false }: { standalone?: boolean }) {
  const utils = trpc.useUtils();
  const [adding, setAdding] = useState(false);
  const [content, setContent] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [editing, setEditing] = useState<BacklogItem | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [abandoning, setAbandoning] = useState<BacklogItem | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const list = trpc.backlog.list.useQuery();

  const refresh = async () => {
    await Promise.all([
      utils.backlog.list.invalidate(),
      utils.archive.list.invalidate(),
      utils.goals.get.invalidate(),
      utils.goals.list.invalidate(),
    ]);
  };
  const create = trpc.backlog.create.useMutation({
    onSuccess: async result => {
      setContent("");
      setDueDate("");
      setAdding(false);
      await refresh();
      toast.success(
        result.placement === "remaining" ? "已保存到其余待办" : "待办已保存"
      );
    },
    onError: error => toast.error(error.message),
  });
  const update = trpc.backlog.update.useMutation({
    onSuccess: async () => {
      setEditing(null);
      await refresh();
      toast.success("待办已更新");
    },
    onError: error => toast.error(error.message),
  });
  const setStatus = trpc.backlog.setStatus.useMutation({
    onSuccess: async (_, variables) => {
      setAbandoning(null);
      await refresh();
      toast.success(
        variables.status === "active"
          ? "已恢复到进行中列表末尾"
          : variables.status === "completed"
            ? "已完成，记录仍会保留"
            : "已放弃，记录仍会保留"
      );
    },
    onError: error => toast.error(error.message),
  });

  const reorder = trpc.backlog.reorder.useMutation({
    onMutate: async variables => {
      await utils.backlog.list.cancel();
      const previous = utils.backlog.list.getData();
      utils.backlog.list.setData(undefined, current => {
        if (!current) return current;
        const byId = new Map(
          [...current.visibleItems, ...current.remainingItems].map(item => [
            item.id,
            item,
          ])
        );
        const ordered = variables.itemIds.map(id => byId.get(id)!);
        return {
          ...current,
          ...partitionBacklog(ordered, current.visibleLimit),
        };
      });
      return { previous };
    },
    onError: (error, _, context) => {
      utils.backlog.list.setData(undefined, context?.previous);
      toast.error(error.message);
    },
    onSuccess: () => toast.success("待办顺序已保存"),
    onSettled: async () => {
      setDraggingId(null);
      await utils.backlog.list.invalidate();
    },
  });

  const openEdit = (item: BacklogItem) => {
    setEditing(item);
    setEditContent(item.content);
    setEditDueDate(item.dueDate ?? "");
  };

  const changeStatus = (id: string, status: ItemStatus) => {
    setStatus.mutate({ id, status });
  };

  const orderedItems = list.data
    ? [...list.data.visibleItems, ...list.data.remainingItems]
    : [];
  const orderedIds = orderedItems.map(item => item.id);

  const itemsList = (items: BacklogItem[]) => (
    <div className="divide-y">
      {items.map(item => {
        const itemIndex = orderedIds.indexOf(item.id);
        return (
          <BacklogRow
            key={item.id}
            item={item}
            itemIndex={itemIndex}
            itemCount={orderedIds.length}
            dragging={draggingId === item.id}
            reordering={reorder.isPending}
            onDragStart={() => setDraggingId(item.id)}
            onDragEnd={() => setDraggingId(null)}
            onDrop={sourceId =>
              reorder.mutate({
                itemIds: moveBacklogItem(orderedIds, sourceId, item.id),
              })
            }
            onMove={offset =>
              reorder.mutate({
                itemIds: moveBacklogItemByOffset(orderedIds, item.id, offset),
              })
            }
            onEdit={openEdit}
            onAbandon={setAbandoning}
            onComplete={() => changeStatus(item.id, "completed")}
          />
        );
      })}
    </div>
  );

  return (
    <section
      className={`quiet-scroll h-full overflow-y-auto ${
        standalone ? "" : "surface-card"
      }`}
      aria-label="待办"
    >
      <div
        className={
          standalone
            ? "mx-auto w-full max-w-4xl space-y-6 px-4 pb-12 pt-6 sm:px-6 lg:px-8"
            : "space-y-4 p-5 sm:p-6"
        }
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1
              className={`font-bold tracking-tight ${standalone ? "text-3xl" : "text-2xl"}`}
            >
              待办
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {list.data
                ? `当前显示 ${list.data.visibleItems.length} / 共 ${list.data.activeTotal} 条`
                : "还有什么没做？"}
            </p>
          </div>
          <Button
            className="min-h-11 shrink-0 rounded-xl"
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden="true" />
            新增待办
          </Button>
        </header>

        {standalone && (
          <nav
            className="flex w-fit rounded-xl bg-muted p-1"
            aria-label="待办分类"
          >
            <span className="flex min-h-10 items-center rounded-lg bg-card px-5 text-sm font-semibold text-primary shadow-sm">
              普通待办
            </span>
            <Link
              to="/goals"
              className="flex min-h-10 items-center rounded-lg px-5 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              目标
            </Link>
          </nav>
        )}

        {list.isLoading && (
          <p
            className={standalone ? "surface-card p-8" : "py-8"}
            aria-live="polite"
          >
            正在读取待办…
          </p>
        )}
        {list.error && (
          <div className="space-y-3 rounded-2xl border bg-card p-6">
            <p>{list.error.message}</p>
            <Button
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => void list.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {list.data && list.data.activeTotal === 0 && (
          <div className={standalone ? "surface-card p-8" : "py-8"}>
            <h2 className="font-semibold">当前没有未完成事项</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              写下第一件就可以，不必同时规划所有事。
            </p>
          </div>
        )}
        {list.data && list.data.visibleItems.length > 0 && (
          <div
            className={
              standalone
                ? "surface-card overflow-hidden px-4 sm:px-5"
                : "border-t"
            }
          >
            {itemsList(list.data.visibleItems)}
          </div>
        )}
        {list.data && list.data.remainingItems.length > 0 && (
          <details className={standalone ? "surface-card px-5 py-2" : ""}>
            <summary className="flex min-h-12 cursor-pointer items-center justify-between rounded-lg font-medium text-primary focus-visible:outline-ring">
              其余 {list.data.remainingItems.length} 条（展开）
              <span className="text-sm font-normal text-muted-foreground">
                查看全部
              </span>
            </summary>
            {itemsList(list.data.remainingItems)}
          </details>
        )}

        {!standalone && list.data && list.data.activeTotal > 0 && (
          <Link
            to="/backlog"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium text-primary transition-colors hover:bg-accent"
          >
            打开待办页面
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="rounded-2xl border bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>新增待办</DialogTitle>
            <DialogDescription>
              一句话就可以，截止日期可以稍后再填。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              if (!content.trim()) return;
              create.mutate({ content, dueDate: dueDate || undefined });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor={standalone ? "quick-add" : "panel-quick-add"}>
                待办正文
              </Label>
              <Input
                id={standalone ? "quick-add" : "panel-quick-add"}
                value={content}
                onChange={event => setContent(event.target.value)}
                placeholder="还有什么没做？"
                required
                maxLength={2000}
                className="min-h-11 rounded-xl bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={standalone ? "due-date" : "panel-due-date"}>
                截止日期（可选）
              </Label>
              <Input
                id={standalone ? "due-date" : "panel-due-date"}
                type="date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
                className="min-h-11 rounded-xl bg-background"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-xl"
                onClick={() => setAdding(false)}
              >
                取消
              </Button>
              <Button
                type="submit"
                className="min-h-11 rounded-xl"
                disabled={!content.trim() || create.isPending}
              >
                {create.isPending ? "保存中…" : "保存待办"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={open => !open && setEditing(null)}
      >
        <DialogContent className="rounded-2xl border bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>编辑待办</DialogTitle>
            <DialogDescription>
              修改待办不会影响任何日计划文字。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              if (editing)
                update.mutate({
                  id: editing.id,
                  content: editContent,
                  dueDate: editDueDate || null,
                });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="edit-content">正文</Label>
              <Input
                id="edit-content"
                value={editContent}
                onChange={event => setEditContent(event.target.value)}
                className="min-h-11 rounded-xl bg-background"
                required
                maxLength={2000}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-due-date">可选截止日期</Label>
              <Input
                id="edit-due-date"
                type="date"
                value={editDueDate}
                onChange={event => setEditDueDate(event.target.value)}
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
              <Button
                type="submit"
                className="min-h-11 rounded-xl"
                disabled={!editContent.trim() || update.isPending}
              >
                {update.isPending ? "保存中…" : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(abandoning)}
        onOpenChange={open => !open && setAbandoning(null)}
      >
        <DialogContent className="rounded-2xl border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>放弃这条待办？</DialogTitle>
            <DialogDescription>
              放弃会保留记录，不是删除。之后仍可从「归档」恢复。
            </DialogDescription>
          </DialogHeader>
          <p className="break-words">{abandoning?.content}</p>
          <DialogFooter>
            <Button
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => setAbandoning(null)}
            >
              继续保留
            </Button>
            <Button
              className="min-h-11 rounded-xl"
              disabled={setStatus.isPending}
              onClick={() =>
                abandoning && changeStatus(abandoning.id, "abandoned")
              }
            >
              确认放弃
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function BacklogRow({
  item,
  itemIndex,
  itemCount,
  dragging,
  reordering,
  onDragStart,
  onDragEnd,
  onDrop,
  onMove,
  onEdit,
  onAbandon,
  onComplete,
}: {
  item: BacklogItem;
  itemIndex: number;
  itemCount: number;
  dragging: boolean;
  reordering: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDrop: (sourceId: string) => void;
  onMove: (offset: -1 | 1) => void;
  onEdit: (item: BacklogItem) => void;
  onAbandon: (item: BacklogItem) => void;
  onComplete: () => void;
}) {
  return (
    <article
      className={`flex min-h-16 items-start gap-2 py-3 transition-colors ${
        dragging ? "bg-accent/60" : ""
      }`}
      onDragOver={event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDrop={event => {
        event.preventDefault();
        const sourceId = event.dataTransfer.getData("text/plain");
        if (sourceId) onDrop(sourceId);
      }}
    >
      <button
        type="button"
        draggable={!reordering}
        className="grid size-11 shrink-0 cursor-grab place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-ring active:cursor-grabbing disabled:cursor-wait"
        aria-label={`拖动排序：${item.content}`}
        title="拖动调整顺序"
        disabled={reordering}
        onDragStart={event => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", item.id);
          onDragStart();
        }}
        onDragEnd={onDragEnd}
      >
        <GripVertical className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="pressable grid size-11 shrink-0 place-items-center rounded-full text-primary/45 transition-colors hover:bg-accent hover:text-primary focus-visible:outline-ring"
        aria-label={`完成：${item.content}`}
        onClick={onComplete}
      >
        <Circle className="size-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 pt-2">
        <p className="whitespace-pre-wrap break-words leading-relaxed">
          {item.content}
        </p>
        {(item.goalTitle || item.routineTitle || item.dueDate) && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {item.goalTitle && (
              <span className="inline-flex items-center gap-1">
                <Flag className="size-3" aria-hidden="true" />
                {item.goalTitle}
              </span>
            )}
            {item.routineTitle && (
              <span className="inline-flex items-center gap-1">
                <Repeat2 className="size-3" aria-hidden="true" />
                {item.routineTitle} · {item.routineDate}
              </span>
            )}
            {item.dueDate && !item.routineTitle && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3" aria-hidden="true" />
                {item.dueDate}
              </span>
            )}
          </div>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-xl"
            aria-label={`更多操作：${item.content}`}
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="rounded-xl border bg-popover p-1.5 shadow-xl"
        >
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-lg"
            disabled={reordering || itemIndex <= 0}
            onSelect={() => onMove(-1)}
          >
            <ArrowUp aria-hidden="true" />
            上移
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-lg"
            disabled={reordering || itemIndex === itemCount - 1}
            onSelect={() => onMove(1)}
          >
            <ArrowDown aria-hidden="true" />
            下移
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-lg"
            onSelect={() => onEdit(item)}
          >
            <Pencil aria-hidden="true" />
            编辑
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-lg"
            onSelect={onComplete}
          >
            <Check aria-hidden="true" />
            完成
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer rounded-lg"
            onSelect={() => onAbandon(item)}
          >
            放弃
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </article>
  );
}
