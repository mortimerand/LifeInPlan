import { Navigate, useLocation } from "react-router";
import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/providers/trpc";

export function AuthGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const me = trpc.auth.me.useQuery(undefined, { retry: false });

  if (me.isLoading) {
    return (
      <main className="grid min-h-dvh place-items-center" aria-live="polite">
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          正在打开 LifeInPlan
        </div>
      </main>
    );
  }

  if (me.error) {
    return (
      <main className="grid min-h-dvh place-items-center px-6">
        <div className="max-w-md space-y-4 text-center">
          <h1 className="text-xl font-semibold">暂时无法连接服务</h1>
          <p className="text-muted-foreground">请确认服务端与数据库已经启动，然后重试。</p>
          <Button className="pressable" onClick={() => void me.refetch()}>
            重新连接
          </Button>
        </div>
      </main>
    );
  }

  if (!me.data) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
