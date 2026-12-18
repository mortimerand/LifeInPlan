import { useState } from "react";
import { LoaderCircle } from "lucide-react";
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
  const destination = (location.state as { from?: string } | null)?.from ?? `/plan/${localDateKey()}`;

  const onSuccess = async () => {
    await utils.invalidate();
    navigate(destination, { replace: true });
  };
  const login = trpc.auth.login.useMutation({ onSuccess, onError: () => undefined });
  const register = trpc.auth.register.useMutation({ onSuccess, onError: () => undefined });
  const mutation = mode === "login" ? login : register;

  if (me.data) return <Navigate to={destination} replace />;

  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="flex flex-col justify-between border-b-[1.5px] border-foreground bg-accent p-6 md:border-b-0 md:border-r-[1.5px] md:p-10">
        <div>
          <span className="text-xl font-semibold tracking-tight">LifeInPlan</span>
          <span className="ml-3 text-sm">plan with living.</span>
        </div>
        <div className="my-12 max-w-xl md:my-0">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">人的存在是每一天的当下，<br className="hidden sm:block" />而不是未来的任意时刻。</h1>
          <p className="mt-6 max-w-prose leading-relaxed">写下明天，保留今天。计划不评价你，只保存曾经作出的选择与现实留下的反馈。</p>
        </div>
        <p className="hidden text-sm md:block">待办与日计划相互独立，未完成不会自动移到下一天。</p>
      </section>

      <section className="flex items-center px-4 py-10 sm:px-8 md:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 grid grid-cols-2 rounded-sm border-[1.5px] border-foreground" role="tablist" aria-label="账号操作">
            <button type="button" role="tab" aria-selected={mode === "login"} className={`min-h-12 focus-visible:outline-ring ${mode === "login" ? "bg-accent font-semibold" : ""}`} onClick={() => setMode("login")}>登录</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={`min-h-12 border-l-[1.5px] border-foreground focus-visible:outline-ring ${mode === "register" ? "bg-accent font-semibold" : ""}`} onClick={() => setMode("register")}>注册</button>
          </div>
          <h2 className="text-2xl font-semibold">{mode === "login" ? "回到今天" : "建立自己的计划空间"}</h2>
          <p className="mt-2 text-muted-foreground">{mode === "login" ? "使用邮箱和密码继续。" : "注册后会自动建立一套可编辑的默认时段模板。"}</p>
          <form
            className="mt-8 space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              mutation.mutate({ email, password });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <Input id="email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-12 rounded-sm border-foreground bg-transparent text-base shadow-none" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">密码</Label>
              <Input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 10 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-12 rounded-sm border-foreground bg-transparent text-base shadow-none" />
              {mode === "register" && <p className="text-sm text-muted-foreground">至少 10 位。密码只以哈希形式保存。</p>}
            </div>
            {mutation.error && <p role="alert" className="border-y-[1.5px] border-foreground py-3">{mutation.error.message}</p>}
            <Button type="submit" className="pressable min-h-12 w-full" disabled={mutation.isPending || me.isLoading}>
              {mutation.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {mutation.isPending ? "请稍候…" : mode === "login" ? "登录" : "注册并进入"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}
