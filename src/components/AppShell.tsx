import {
  Archive,
  BookOpen,
  CircleUserRound,
  Feather,
  Flag,
  ListTodo,
  LogOut,
  Repeat2,
  Settings,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { trpc } from "@/providers/trpc";

const NAV_ITEMS = [
  { to: "/plan/today", label: "日计划", icon: BookOpen, match: "/plan" },
  { to: "/backlog", label: "待办", icon: ListTodo, match: "/backlog" },
  { to: "/goals", label: "目标", icon: Flag, match: "/goals" },
  { to: "/routines", label: "惯例", icon: Repeat2, match: "/routines" },
  { to: "/archive", label: "归档", icon: Archive, match: "/archive" },
  { to: "/settings", label: "设置", icon: Settings, match: "/settings" },
] as const;

function Brand() {
  return (
    <Link
      to="/plan/today"
      className="flex items-center gap-2.5 rounded-xl focus-visible:outline-ring"
      aria-label="LifeInPlan 首页"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
        <Feather className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-bold leading-none tracking-tight">
        LifeInPlan
      </span>
    </Link>
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const logout = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
      navigate("/login", { replace: true });
    },
    onError: error => toast.error(error.message),
  });

  const isActive = (match: string) => location.pathname.startsWith(match);

  return (
    <div className="flex h-dvh min-h-dvh">
      <aside className="hidden w-56 shrink-0 flex-col border-r bg-card/90 shadow-[8px_0_30px_rgba(93,72,160,0.035)] md:flex">
        <div className="px-5 pb-6 pt-6">
          <Brand />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="主导航">
          {NAV_ITEMS.map(item => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive(item.match) ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-primary focus-visible:outline-ring ${
                isActive(item.match)
                  ? "bg-accent font-semibold text-primary"
                  : ""
              }`}
            >
              <item.icon className="size-4" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t-[1.5px] border-border p-3">
          <p className="truncate px-2 pb-2 text-sm text-muted-foreground">
            {me.data?.email}
          </p>
          <Button
            variant="ghost"
            className="pressable min-h-11 w-full justify-start"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut aria-hidden="true" />
            退出登录
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card/90 px-4 backdrop-blur md:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="pressable size-11"
              asChild
            >
              <Link to="/archive" aria-label="归档">
                <Archive aria-hidden="true" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="pressable size-11"
              asChild
            >
              <Link to="/settings" aria-label="设置">
                <Settings aria-hidden="true" />
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="pressable size-11 rounded-xl"
                  aria-label="账号与更多入口"
                >
                  <CircleUserRound aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-64 border-border bg-background"
              >
                <DropdownMenuLabel className="truncate font-normal">
                  {me.data?.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="min-h-11 cursor-pointer">
                  <Link to="/goals">
                    <Flag aria-hidden="true" />
                    目标
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-11 cursor-pointer">
                  <Link to="/routines">
                    <Repeat2 aria-hidden="true" />
                    惯例
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-11 cursor-pointer"
                  disabled={logout.isPending}
                  onSelect={() => logout.mutate()}
                >
                  <LogOut aria-hidden="true" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <Outlet />

        <nav
          className="grid shrink-0 grid-cols-2 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          aria-label="主导航"
        >
          <Link
            to="/plan/today"
            className={`flex min-h-14 items-center justify-center gap-2 focus-visible:outline-ring ${
              isActive("/plan")
                ? "bg-accent font-semibold text-primary"
                : "bg-card text-muted-foreground"
            }`}
          >
            <BookOpen className="size-4" aria-hidden="true" />
            日计划
          </Link>
          <Link
            to="/backlog"
            className={`flex min-h-14 items-center justify-center gap-2 border-l-[1.5px] border-border focus-visible:outline-ring ${
              isActive("/backlog")
                ? "bg-accent font-semibold text-primary"
                : "bg-card text-muted-foreground"
            }`}
          >
            <ListTodo className="size-4" aria-hidden="true" />
            待办
          </Link>
        </nav>
      </div>
    </div>
  );
}
