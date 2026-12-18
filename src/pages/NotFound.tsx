import { Link } from "react-router";
import { localDateKey } from "@contracts/dates";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm">404</p>
        <h1 className="mt-3 text-2xl font-semibold">这里没有计划或待办</h1>
        <p className="mt-3 text-muted-foreground">地址可能已经改变，回到今天继续。</p>
        <Button asChild className="pressable mt-6 min-h-11"><Link to={`/plan/${localDateKey()}`}>回到今天</Link></Button>
      </div>
    </main>
  );
}
