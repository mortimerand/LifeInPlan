import { useState } from "react";
import { Feather, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { localDateKey } from "@contracts/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/providers/trpc";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery(undefined, { retry: false });
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const destination =
    (location.state as { from?: string } | null)?.from ??
    `/plan/${localDateKey()}`;

  const onSuccess = async () => {
    await utils.invalidate();
    navigate(destination, { replace: true });
  };
  const login = trpc.auth.login.useMutation({
    onSuccess,
    onError: () => undefined,
  });
  const register = trpc.auth.register.useMutation({
    onSuccess,
    onError: () => undefined,
  });
  const mutation = mode === "login" ? login : register;

  if (me.data) return <Navigate to={destination} replace />;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-violet-100 via-purple-50 to-fuchsia-100 p-10 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-24 bottom-10 size-80 rounded-full bg-violet-300/20 blur-3xl" />
        <div className="absolute -right-20 top-24 size-72 rounded-full bg-fuchsia-300/20 blur-3xl" />
        <div className="relative flex items-center gap-3 font-semibold">
          <Feather className="size-6 text-primary" aria-hidden="true" />
          LifeInPlan
        </div>
        <div className="relative mx-auto max-w-lg text-center">
          <span className="mx-auto grid size-20 place-items-center rounded-3xl bg-white/60 text-primary shadow-xl backdrop-blur">
            <Feather className="size-11" aria-hidden="true" />
          </span>
          <h1 className="mt-8 text-4xl font-bold tracking-tight">日常计划</h1>
          <p className="mt-3 text-lg text-muted-foreground">高效规划每一天</p>
          <p className="mx-auto mt-8 max-w-md leading-7 text-muted-foreground">
            写下明天，保留今天。计划不评价你，只保存曾经作出的选择与现实留下的反馈。
          </p>
        </div>
        <p className="relative text-sm text-muted-foreground">
          待办与日计划相互独立，未完成不会自动移到下一天。
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <Feather className="size-7 text-primary" aria-hidden="true" />
            <div>
              <h1 className="text-2xl font-bold">日常计划</h1>
              <p className="text-sm text-muted-foreground">高效规划每一天</p>
            </div>
          </div>

          <div className="surface-card p-6 sm:p-8">
            <div
              className="mb-8 grid grid-cols-2 rounded-xl bg-muted p-1"
              role="tablist"
              aria-label="账号操作"
            >
              {(["login", "register"] as const).map(value => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  className={`min-h-11 rounded-lg text-sm transition-all focus-visible:outline-ring ${
                    mode === value
                      ? "bg-card font-semibold text-primary shadow-sm"
                      : "text-muted-foreground hover:text-primary"
                  }`}
                  onClick={() => setMode(value)}
                >
                  {value === "login" ? "登录" : "注册"}
                </button>
              ))}
            </div>

            <h2 className="text-2xl font-bold">
              {mode === "login" ? "欢迎回来" : "创建账号"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {mode === "login"
                ? "使用邮箱和密码继续安排今天。"
                : "注册后会自动建立一套可编辑的默认时段模板。"}
            </p>

            <form
              className="mt-7 space-y-5"
              onSubmit={event => {
                event.preventDefault();
                mutation.mutate({ email, password });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="email">邮箱</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={320}
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    className="min-h-11 rounded-xl bg-background pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">密码</Label>
                <div className="relative">
                  <LockKeyhole
                    className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="password"
                    type="password"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    minLength={mode === "register" ? 10 : 1}
                    maxLength={128}
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    className="min-h-11 rounded-xl bg-background pl-10"
                  />
                </div>
                {mode === "register" && (
                  <p className="text-sm text-muted-foreground">
                    至少 10 位。密码只以哈希形式保存。
                  </p>
                )}
              </div>
              {mutation.error && (
                <p role="alert" className="rounded-xl bg-muted p-3 text-sm">
                  {mutation.error.message}
                </p>
              )}
              <Button
                type="submit"
                className="pressable min-h-12 w-full rounded-xl"
                disabled={mutation.isPending || me.isLoading}
              >
                {mutation.isPending && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {mutation.isPending
                  ? "请稍候…"
                  : mode === "login"
                    ? "登录"
                    : "注册并进入"}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
