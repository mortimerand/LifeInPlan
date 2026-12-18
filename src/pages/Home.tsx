import { Navigate, useParams } from "react-router";
import { isDateKey, localDateKey } from "@contracts/dates";
import { AppHeader } from "@/components/AppHeader";
import { BacklogPanel } from "@/components/BacklogPanel";
import { DailyPlanPanel } from "@/components/DailyPlanPanel";

export default function Home({ section = "plan" }: { section?: "plan" | "backlog" }) {
  const params = useParams();
  const date = params.date ?? localDateKey();
  if (!isDateKey(date)) return <Navigate to={`/plan/${localDateKey()}`} replace />;

  return (
    <div className="flex h-dvh min-h-dvh flex-col overflow-hidden">
      <AppHeader section={section} />
      <main className="grid min-h-0 flex-1 md:grid-cols-2">
        <div className={`${section === "plan" ? "block" : "hidden"} min-h-0 md:block`}>
          <DailyPlanPanel date={date} />
        </div>
        <div className={`${section === "backlog" ? "block" : "hidden"} min-h-0 md:block`}>
          <BacklogPanel />
        </div>
      </main>
    </div>
  );
}
