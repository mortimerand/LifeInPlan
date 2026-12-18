import { BookOpen, ListTodo, LogOut } from "lucide-react";
import { Link, useNavigate } from "react-router";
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

type AppHeaderProps = {
  section: "plan" | "backlog";
};

export function AppHeader({ section }: AppHeaderProps) {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const logout = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
      navigate("/login", { replace: true });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <>
      <header className="flex h-16 shrink-0 items-center justify-between border-b-[1.5px] border-foreground px-4 sm:px-6">
        <Link to="/" className="rounded-sm focus-visible:outline-ring" aria-label="LifeInPlan 首页">
          <span className="block text-lg font-semibold leading-none tracking-tight">LifeInPlan</span>
          <span className="mt-1 block text-xs text-muted-foreground">plan with living.</span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="pressable min-h-11 max-w-48 truncate px-3">
              {me.data?.email ?? "账号"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 border-foreground bg-background">
            <DropdownMenuLabel className="truncate font-normal">
              {me.data?.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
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
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t-[1.5px] border-foreground bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="主导航"
      >
        <Link
          to="/plan"
          className={`flex min-h-14 items-center justify-center gap-2 focus-visible:outline-ring ${
            section === "plan" ? "bg-accent font-semibold" : "bg-background"
          }`}
        >
          <BookOpen className="size-4" aria-hidden="true" />
          日计划
        </Link>
        <Link
          to="/backlog"
          className={`flex min-h-14 items-center justify-center gap-2 border-l-[1.5px] border-foreground focus-visible:outline-ring ${
            section === "backlog" ? "bg-accent font-semibold" : "bg-background"
          }`}
        >
          <ListTodo className="size-4" aria-hidden="true" />
          待办
        </Link>
      </nav>
    </>
  );
}
