import { BacklogPanel } from "@/components/BacklogPanel";
import { DailyPlanPanel } from "@/components/DailyPlanPanel";

export default function Home({
  section = "plan",
  day = "today",
}: {
  section?: "plan" | "backlog";
  day?: "today" | "tomorrow";
}) {
  return (
    <main className="grid min-h-0 flex-1 md:grid-cols-2">
      <div
        className={`${section === "plan" ? "block" : "hidden"} min-h-0 md:block`}
      >
        <DailyPlanPanel day={day} />
      </div>
      <div
        className={`${section === "backlog" ? "block" : "hidden"} min-h-0 md:block`}
      >
        <BacklogPanel />
      </div>
    </main>
  );
}
