import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { localDateKey } from "@contracts/dates";
import { AuthGuard } from "@/components/AuthGuard";
import Home from "@/pages/Home";
import LoginPage from "@/pages/Login";
import NotFound from "@/pages/NotFound";

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Navigate to={`/plan/${localDateKey()}`} replace />} />
        <Route path="/plan" element={<AuthGuard><Home /></AuthGuard>} />
        <Route path="/plan/:date" element={<AuthGuard><Home /></AuthGuard>} />
        <Route path="/backlog" element={<AuthGuard><Home section="backlog" /></AuthGuard>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster position="bottom-center" closeButton />
    </>
  );
}
