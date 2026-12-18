import { BacklogPanel } from "@/components/BacklogPanel";
import { DailyPlanPanel } from "@/components/DailyPlanPanel";

export default function Home({
  section = "plan",
  day = "today",
}: {
  section?: "plan" | "backlog";
  day?: "today" | "tomorrow";
}) {
  if (section === "backlog") {
    return (
      <main className="min-h-0 flex-1">
        <BacklogPanel standalone />
      </main>
    );
  }

  return (
    <main className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-4 md:grid-cols-2 md:overflow-hidden lg:p-6">
      <div className="min-h-0">
        <DailyPlanPanel day={day} />
      </div>
      <div className="hidden min-h-0 md:block">
        <BacklogPanel />
      </div>
    </main>
  );
}
