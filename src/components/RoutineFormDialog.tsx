import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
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

export function RoutineFormDialog({
  open,
  onOpenChange,
  routine,
  generatedDates = [],
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  routine?: { title: string; dates: string[] } | null;
  generatedDates?: string[];
  pending: boolean;
  onSubmit: (values: { title: string; dates: string[] }) => void;
}) {
  const [title, setTitle] = useState(routine?.title ?? "");
  const [dates, setDates] = useState<string[]>(routine?.dates ?? []);
  const [date, setDate] = useState("");
  const generated = new Set(generatedDates);

  const addDate = () => {
    if (!date) return;
    if (dates.includes(date)) {
      toast.error("这个日期已经添加");
      return;
    }
    if (dates.length >= 366) {
      toast.error("一个惯例最多设置 366 个日期");
      return;
    }
    setDates(current => [...current, date].sort());
    setDate("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{routine ? "编辑惯例" : "新惯例"}</DialogTitle>
          <DialogDescription>
            添加全年具体日期。到达日期后，会自动在待办中生成一条实例。
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={event => {
            event.preventDefault();
            if (title.trim()) onSubmit({ title, dates });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="routine-title">惯例名称</Label>
            <Input
              id="routine-title"
              value={title}
              onChange={event => setTitle(event.target.value)}
              required
              maxLength={200}
              placeholder="例如：换洗床单"
              className="min-h-11 rounded-xl border-border bg-transparent"
            />
          </div>
          <div className="space-y-3">
            <Label htmlFor="routine-date">具体日期</Label>
            <div className="flex gap-2">
              <Input
                id="routine-date"
                type="date"
                value={date}
                onChange={event => setDate(event.target.value)}
                className="min-h-11 rounded-xl border-border bg-transparent"
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0 rounded-xl"
                disabled={!date}
                onClick={addDate}
              >
                <Plus aria-hidden="true" />
                添加
              </Button>
            </div>
            {dates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                暂未设置日期，可以保存后再添加。
              </p>
            ) : (
              <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto rounded-xl bg-muted/50 p-3">
                {dates.map(value => (
                  <span
                    key={value}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border bg-card px-3 text-sm"
                  >
                    {value}
                    <button
                      type="button"
                      className="-my-2 -mr-2 grid size-11 place-items-center rounded-md text-muted-foreground hover:text-primary disabled:opacity-30"
                      disabled={generated.has(value)}
                      aria-label={`移除日期 ${value}`}
                      title={
                        generated.has(value)
                          ? "已生成待办的日期不能移除"
                          : undefined
                      }
                      onClick={() =>
                        setDates(current =>
                          current.filter(item => item !== value)
                        )
                      }
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              type="submit"
              className="min-h-11 rounded-xl"
              disabled={!title.trim() || pending}
            >
              {pending ? "保存中…" : "保存惯例"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
