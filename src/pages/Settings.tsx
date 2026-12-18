import { useState } from "react";
import {
  CalendarClock,
  ChevronRight,
  Info,
  LogOut,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { MAX_VISIBLE_LIMIT } from "@contracts/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/providers/trpc";

export default function SettingsPage() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const settings = trpc.settings.get.useQuery();
  const [draftLimit, setDraftLimit] = useState<string | null>(null);
  const limit =
    draftLimit ??
    (settings.data ? String(settings.data.backlogVisibleLimit) : "");

  const parsedLimit = Number(limit);
  const limitValid =
    limit.trim() !== "" &&
    Number.isInteger(parsedLimit) &&
    parsedLimit >= 1 &&
    parsedLimit <= MAX_VISIBLE_LIMIT;

  const update = trpc.settings.update.useMutation({
    onSuccess: async () => {
      setDraftLimit(null);
      await Promise.all([
        utils.settings.get.invalidate(),
        utils.backlog.list.invalidate(),
      ]);
      toast.success("当前视野数量已保存");
    },
    onError: error => toast.error(error.message),
  });
  const logout = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
      navigate("/login", { replace: true });
    },
    onError: error => toast.error(error.message),
  });

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">设置</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            账号信息与使用偏好。
          </p>
        </header>

        <section className="surface-card divide-y" aria-label="账号与偏好">
          <div className="flex min-h-20 items-center gap-3 px-4 py-4 sm:px-5">
            <UserRound className="size-5 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="font-medium">账号与安全</h2>
              <p className="mt-1 break-all text-sm text-muted-foreground">
                {me.data?.email ?? "正在读取账号…"}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {me.data?.timezone ?? "Asia/Shanghai"}
            </span>
          </div>

          <form
            className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5"
            onSubmit={event => {
              event.preventDefault();
              if (!limitValid) return;
              update.mutate({ backlogVisibleLimit: parsedLimit });
            }}
          >
            <SlidersHorizontal
              className="size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div className="min-w-40 flex-1">
              <Label htmlFor="visible-limit" className="font-medium">
                当前视野数量
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                1～{MAX_VISIBLE_LIMIT} 条，其余待办折叠保留
              </p>
            </div>
            <Input
              id="visible-limit"
              type="number"
              min={1}
              max={MAX_VISIBLE_LIMIT}
              step={1}
              required
              value={limit}
              onChange={event => setDraftLimit(event.target.value)}
              className="min-h-11 w-24 rounded-xl bg-background text-center"
            />
            <Button
              type="submit"
              variant="outline"
              className="min-h-11 rounded-xl"
              disabled={
                !limitValid ||
                draftLimit === null ||
                update.isPending ||
                settings.isLoading
              }
            >
              {update.isPending ? "保存中…" : "保存"}
            </Button>
          </form>

          <Link
            to="/settings/template"
            className="flex min-h-20 items-center gap-3 px-4 py-4 transition-colors hover:bg-accent/40 sm:px-5"
          >
            <CalendarClock className="size-5 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">固定时段模板</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                编辑、排序或停用时段
              </span>
            </span>
            <ChevronRight
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </section>

        {settings.error && (
          <p className="rounded-xl bg-muted p-4 text-sm">
            {settings.error.message}
          </p>
        )}

        <section className="surface-card flex gap-3 p-5" aria-label="关于">
          <Info
            className="mt-0.5 size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-medium">关于 LifeInPlan</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              写下明天，保留今天。待办与日计划相互独立，未完成不会自动移到下一天；完成与放弃都保留记录，不提供删除。
            </p>
          </div>
        </section>

        <Button
          variant="outline"
          className="min-h-11 rounded-xl"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut aria-hidden="true" />
          退出登录
        </Button>
      </div>
    </main>
  );
}
