import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider, useAuth } from "../features/auth/AuthProvider";
import { ToastProvider } from "../shared/ui/Toast";
import { LoginView } from "../features/auth/LoginView";
import { AppShell } from "./AppShell";
import { SearchWorkspace } from "../features/search/SearchWorkspace";
import { HistoryView } from "../features/versions/HistoryView";
import { SettingsView } from "../features/settings/SettingsView";
import { Logo } from "../shared/ui/Logo";
import styles from "./App.module.css";

function PromptRedirect() {
  const { id } = useParams();
  return <Navigate to={`/?sel=${id}`} replace />;
}

function Protected() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className={styles.boot}>
        <div className={styles.bootMark}>
          <Logo size={44} />
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell />;
}

function LoginGate() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <LoginView />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginGate />} />
            <Route element={<Protected />}>
              <Route path="/" element={<SearchWorkspace />} />
              <Route path="/p/:id" element={<PromptRedirect />} />
              <Route path="/p/:id/history" element={<HistoryView />} />
              <Route path="/settings" element={<SettingsView />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
