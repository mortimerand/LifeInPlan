import { useState } from "react";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router";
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
      <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-10 pt-5 sm:px-6 md:pt-6">
        <div className="border-b-[1.5px] border-foreground pb-5">
          <h1 className="text-2xl font-semibold tracking-tight">设置</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            账号信息与使用偏好。
          </p>
        </div>

        <section className="space-y-4" aria-label="账号与安全">
          <h2 className="text-lg font-semibold">账号与安全</h2>
          <div className="space-y-1">
            <p className="break-all">{me.data?.email ?? "正在读取账号…"}</p>
            <p className="text-sm text-muted-foreground">
              时区：{me.data?.timezone ?? "Asia/Shanghai"}
            </p>
          </div>
          <Button
            variant="outline"
            className="pressable min-h-11 border-foreground"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut aria-hidden="true" />
            退出登录
          </Button>
        </section>

        <section className="space-y-4" aria-label="当前视野数量">
          <h2 className="text-lg font-semibold">当前视野数量</h2>
          <p className="text-sm text-muted-foreground">
            进行中待办默认只显示前几条，其余折叠并显示真实总量。范围 1～
            {MAX_VISIBLE_LIMIT}。
          </p>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={event => {
              event.preventDefault();
              if (!limitValid) return;
              update.mutate({ backlogVisibleLimit: parsedLimit });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="visible-limit">显示条数</Label>
              <Input
                id="visible-limit"
                type="number"
                min={1}
                max={MAX_VISIBLE_LIMIT}
                step={1}
                required
                value={limit}
                onChange={event => setDraftLimit(event.target.value)}
                className="min-h-11 w-32 rounded-sm border-foreground bg-transparent text-base shadow-none"
              />
            </div>
            <Button
              type="submit"
              className="pressable min-h-11"
              disabled={!limitValid || update.isPending || settings.isLoading}
            >
              {update.isPending ? "保存中…" : "保存"}
            </Button>
          </form>
          {settings.error && (
            <p className="text-sm text-muted-foreground">
              {settings.error.message}
            </p>
          )}
        </section>

        <section className="space-y-3" aria-label="关于">
          <h2 className="text-lg font-semibold">关于</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            LifeInPlan ·
            写下明天，保留今天。待办与日计划相互独立，未完成不会自动移到下一天；完成与放弃都保留记录，不提供删除。
          </p>
        </section>
      </div>
    </main>
  );
}
