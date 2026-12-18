import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router";
import { addDays, formatChineseDate, localDateKey } from "@contracts/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DateNavigator({ date }: { date: string }) {
  const navigate = useNavigate();
  const today = localDateKey();
  const tomorrow = addDays(today, 1);
  const go = (value: string) => navigate(`/plan/${value}`);

  return (
    <div className="space-y-4 border-b-[1.5px] border-foreground pb-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{date}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {formatChineseDate(date)}
          </h1>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="pressable size-11"
            onClick={() => go(addDays(date, -1))}
            aria-label="前一天"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="pressable size-11"
            onClick={() => go(addDays(date, 1))}
            aria-label="后一天"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={date === today ? "default" : "outline"}
          className="pressable min-h-11 border-foreground"
          onClick={() => go(today)}
        >
          今天
        </Button>
        <Button
          variant={date === tomorrow ? "default" : "outline"}
          className="pressable min-h-11 border-foreground"
          onClick={() => go(tomorrow)}
        >
          明天
        </Button>
        <label className="relative ml-auto flex min-h-11 items-center gap-2 rounded-sm border-[1.5px] border-foreground px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
          <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">选择计划日期</span>
          <Input
            type="date"
            value={date}
            onChange={(event) => event.target.value && go(event.target.value)}
            className="w-32 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </label>
      </div>
    </div>
  );
}
