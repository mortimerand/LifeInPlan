import { useState } from "react";
import { Check, Circle, MoreHorizontal, Pencil, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc, type RouterOutputs } from "@/providers/trpc";

type BacklogItem = RouterOutputs["backlog"]["list"]["visibleItems"][number];
type EndedItem = RouterOutputs["backlog"]["ended"][number];
type ItemStatus = "completed" | "abandoned" | "active";

export function BacklogPanel() {
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<"current" | "ended">("current");
  const [content, setContent] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [editing, setEditing] = useState<BacklogItem | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [abandoning, setAbandoning] = useState<BacklogItem | null>(null);
  const list = trpc.backlog.list.useQuery();
  const ended = trpc.backlog.ended.useQuery(undefined, { enabled: tab === "ended" });

  const refresh = async () => {
    await Promise.all([
      utils.backlog.list.invalidate(),
      utils.backlog.ended.invalidate(),
    ]);
  };
  const create = trpc.backlog.create.useMutation({
    onSuccess: async (result) => {
      setContent("");
      setDueDate("");
      await refresh();
      toast.success(result.placement === "remaining" ? "已保存到其余待办" : "待办已保存");
    },
    onError: (error) => toast.error(error.message),
  });
  const update = trpc.backlog.update.useMutation({
    onSuccess: async () => {
      setEditing(null);
      await refresh();
      toast.success("待办已更新");
    },
    onError: (error) => toast.error(error.message),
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
            : "已放弃，记录仍会保留",
      );
    },
    onError: (error) => toast.error(error.message),
  });

  const openEdit = (item: BacklogItem) => {
    setEditing(item);
    setEditContent(item.content);
    setEditDueDate(item.dueDate ?? "");
  };

  const changeStatus = (id: string, status: ItemStatus) => {
    setStatus.mutate({ id, status });
  };

  return (
    <section className="quiet-scroll h-full overflow-y-auto md:border-l-[1.5px] md:border-foreground" aria-label="待办">
      <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-foreground pb-5">
          <div>
            <p className="text-sm text-muted-foreground">还有什么没做？</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              {tab === "current" && list.data
                ? `当前待办 ${list.data.visibleItems.length}／共 ${list.data.activeTotal} 条`
                : tab === "current"
                  ? "当前待办"
                  : "已结束"}
            </h1>
          </div>
          <div className="flex rounded-sm border-[1.5px] border-foreground" role="tablist" aria-label="待办列表">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "current"}
              className={`min-h-11 px-4 focus-visible:outline-ring ${tab === "current" ? "bg-accent font-semibold" : ""}`}
              onClick={() => setTab("current")}
            >
              当前
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ended"}
              className={`min-h-11 border-l-[1.5px] border-foreground px-4 focus-visible:outline-ring ${tab === "ended" ? "bg-accent font-semibold" : ""}`}
              onClick={() => setTab("ended")}
            >
              已结束
            </button>
          </div>
        </div>

        {tab === "current" ? (
          <>
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!content.trim()) return;
                create.mutate({ content, dueDate: dueDate || undefined });
              }}
            >
              <Label htmlFor="quick-add">新增待办</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="quick-add"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="写下一句话就可以"
                  maxLength={2000}
                  className="min-h-11 rounded-sm border-foreground bg-transparent text-base shadow-none"
                />
                <Button type="submit" className="pressable min-h-11 shrink-0" disabled={!content.trim() || create.isPending}>
                  <Plus aria-hidden="true" />
                  {create.isPending ? "保存中…" : "新增"}
                </Button>
              </div>
              <details className="text-sm">
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm focus-visible:outline-ring">添加可选截止日期</summary>
                <div className="mt-2 flex items-center gap-3">
                  <Label htmlFor="due-date">截止日期</Label>
                  <Input
                    id="due-date"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="min-h-11 w-auto rounded-sm border-foreground bg-transparent shadow-none"
                  />
                </div>
              </details>
            </form>

            {list.isLoading && <p className="py-8" aria-live="polite">正在读取待办…</p>}
            {list.error && (
              <div className="space-y-3 border-y-[1.5px] border-foreground py-6">
                <p>{list.error.message}</p>
                <Button variant="outline" className="pressable border-foreground" onClick={() => void list.refetch()}>重试</Button>
              </div>
            )}
            {list.data && list.data.activeTotal === 0 && (
              <div className="border-y-[1.5px] border-foreground py-8">
                <h2 className="font-semibold">当前没有未完成事项</h2>
                <p className="mt-2 text-muted-foreground">可以在上方写下第一件，不必同时规划所有事。</p>
              </div>
            )}
            {list.data && list.data.visibleItems.length > 0 && (
              <div className="divide-y-[1.5px] divide-foreground border-y-[1.5px] border-foreground">
                {list.data.visibleItems.map((item) => (
                  <BacklogRow key={item.id} item={item} onEdit={openEdit} onAbandon={setAbandoning} onComplete={() => changeStatus(item.id, "completed")} />
                ))}
              </div>
            )}
            {list.data && list.data.remainingItems.length > 0 && (
              <details className="group">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between border-b-[1.5px] border-foreground font-medium focus-visible:outline-ring">
                  其余 {list.data.remainingItems.length} 条
                  <span className="text-sm font-normal text-muted-foreground group-open:hidden">展开</span>
                  <span className="hidden text-sm font-normal text-muted-foreground group-open:inline">收起</span>
                </summary>
                <div className="divide-y-[1.5px] divide-foreground">
                  {list.data.remainingItems.map((item) => (
                    <BacklogRow key={item.id} item={item} onEdit={openEdit} onAbandon={setAbandoning} onComplete={() => changeStatus(item.id, "completed")} />
                  ))}
                </div>
              </details>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">完成与放弃都保留记录，可以恢复为进行中。</p>
            {ended.isLoading && <p className="py-8">正在读取已结束记录…</p>}
            {ended.error && <p className="py-8">{ended.error.message}</p>}
            {ended.data?.length === 0 && <p className="border-y-[1.5px] border-foreground py-8">还没有已结束的待办。</p>}
            {ended.data && ended.data.length > 0 && (
              <div className="divide-y-[1.5px] divide-foreground border-y-[1.5px] border-foreground">
                {ended.data.map((item) => (
                  <EndedRow key={item.id} item={item} onRestore={() => changeStatus(item.id, "active")} />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="border-foreground bg-background sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>编辑待办</DialogTitle>
            <DialogDescription>修改待办不会影响任何日计划文字。</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (editing) update.mutate({ id: editing.id, content: editContent, dueDate: editDueDate || null });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="edit-content">正文</Label>
              <Input id="edit-content" value={editContent} onChange={(event) => setEditContent(event.target.value)} className="min-h-11 border-foreground bg-transparent" required maxLength={2000} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-due-date">可选截止日期</Label>
              <Input id="edit-due-date" type="date" value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)} className="min-h-11 border-foreground bg-transparent" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="pressable min-h-11 border-foreground" onClick={() => setEditing(null)}>取消</Button>
              <Button type="submit" className="pressable min-h-11" disabled={!editContent.trim() || update.isPending}>{update.isPending ? "保存中…" : "保存"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(abandoning)} onOpenChange={(open) => !open && setAbandoning(null)}>
        <DialogContent className="border-foreground bg-background sm:max-w-md">
          <DialogHeader>
            <DialogTitle>放弃这条待办？</DialogTitle>
            <DialogDescription>放弃会保留记录，不是删除。之后仍可从“已结束”恢复。</DialogDescription>
          </DialogHeader>
          <p className="break-words">{abandoning?.content}</p>
          <DialogFooter>
            <Button variant="outline" className="pressable min-h-11 border-foreground" onClick={() => setAbandoning(null)}>继续保留</Button>
            <Button className="pressable min-h-11" disabled={setStatus.isPending} onClick={() => abandoning && changeStatus(abandoning.id, "abandoned")}>确认放弃</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function BacklogRow({ item, onEdit, onAbandon, onComplete }: { item: BacklogItem; onEdit: (item: BacklogItem) => void; onAbandon: (item: BacklogItem) => void; onComplete: () => void }) {
  return (
    <article className="flex min-h-16 items-start gap-2 py-3">
      <button type="button" className="pressable grid size-11 shrink-0 place-items-center rounded-sm focus-visible:outline-ring" aria-label={`完成：${item.content}`} onClick={onComplete}>
        <Circle aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 pt-2">
        <p className="whitespace-pre-wrap break-words leading-relaxed">{item.content}</p>
        {item.dueDate && <p className="mt-1 text-sm text-muted-foreground">截止 {item.dueDate}</p>}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="pressable size-11 shrink-0" aria-label={`更多操作：${item.content}`}>
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="border-foreground bg-background">
          <DropdownMenuItem className="min-h-11 cursor-pointer" onSelect={() => onEdit(item)}><Pencil aria-hidden="true" />编辑</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 cursor-pointer" onSelect={onComplete}><Check aria-hidden="true" />完成</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 cursor-pointer" onSelect={() => onAbandon(item)}>放弃</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </article>
  );
}

function EndedRow({ item, onRestore }: { item: EndedItem; onRestore: () => void }) {
  return (
    <article className="flex min-h-16 items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className={`whitespace-pre-wrap break-words leading-relaxed ${item.status === "completed" ? "line-through" : ""}`}>{item.content}</p>
        <p className="mt-1 text-sm text-muted-foreground">{item.status === "completed" ? "已完成" : "已放弃"}{item.dueDate ? ` · 截止 ${item.dueDate}` : ""}</p>
      </div>
      <Button variant="outline" className="pressable min-h-11 shrink-0 border-foreground" onClick={onRestore}><RotateCcw aria-hidden="true" />恢复</Button>
    </article>
  );
}
