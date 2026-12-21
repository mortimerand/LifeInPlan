import { Navigate, Route, Routes, useParams } from "react-router";
import { Toaster } from "sonner";
import { addDays, localDateKey } from "@contracts/dates";
import { AuthGuard } from "@/components/AuthGuard";
import { AppShell } from "@/components/AppShell";
import ArchivePage from "@/pages/Archive";
import GoalDetailPage from "@/pages/GoalDetail";
import GoalsPage from "@/pages/Goals";
import Home from "@/pages/Home";
import LoginPage from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import RoutineDetailPage from "@/pages/RoutineDetail";
import RoutinesPage from "@/pages/Routines";
import SettingsPage from "@/pages/Settings";
import TemplateSettingsPage from "@/pages/TemplateSettings";

function LegacyPlanRedirect() {
  const { date } = useParams();
  const today = localDateKey();
  if (date === today) return <Navigate to="/plan/today" replace />;
  if (date === addDays(today, 1))
    return <Navigate to="/plan/tomorrow" replace />;
  return <Navigate to="/archive" replace />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <AuthGuard>
              <AppShell />
            </AuthGuard>
          }
        >
          <Route path="/" element={<Navigate to="/plan/today" replace />} />
          <Route path="/plan" element={<Navigate to="/plan/today" replace />} />
          <Route
            path="/plan/today"
            element={<Home section="plan" day="today" />}
          />
          <Route
            path="/plan/tomorrow"
            element={<Home section="plan" day="tomorrow" />}
          />
          <Route path="/plan/:date" element={<LegacyPlanRedirect />} />
          <Route
            path="/backlog"
            element={<Home section="backlog" day="today" />}
          />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/:id" element={<GoalDetailPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/routines/:id" element={<RoutineDetailPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/template" element={<TemplateSettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster position="bottom-center" closeButton />
    </>
  );
}
