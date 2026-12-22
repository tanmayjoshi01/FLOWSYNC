import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AuthPage } from "@/features/auth/auth-page";
import { WorkspacePage } from "@/features/workspaces/workspace-page";
import type { LoginInput, RegisterInput, Workspace, WorkspaceInput } from "@/lib/contracts";
import { asError, createWorkspace, listWorkspaces, login, register, updateWorkspace } from "@/lib/mock-services";

type View = "login" | "register" | "workspaces";
type LoadStatus = "loading" | "error" | "ready";

export default function App() {
  const [view, setView] = useState<View>("login");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState("");

  async function refreshWorkspaces() {
    setLoadStatus("loading");
    setLoadError("");
    const response = await listWorkspaces();
    if (!response.success) {
      setLoadError(response.error.message);
      setLoadStatus("error");
      return;
    }
    setWorkspaces(response.data.workspaces);
    setLoadStatus("ready");
  }

  useEffect(() => {
    if (view === "workspaces") void refreshWorkspaces();
  }, [view]);

  async function submitLogin(input: LoginInput) {
    const response = await login(input);
    if (!response.success) throw asError(response);
    setActiveWorkspaceId(null);
    setView("workspaces");
  }

  async function submitRegistration(input: RegisterInput) {
    const response = await register(input);
    if (!response.success) throw asError(response);
    setActiveWorkspaceId(null);
    setView("workspaces");
  }

  async function handleCreate(input: WorkspaceInput) {
    const response = await createWorkspace(input);
    if (!response.success) throw asError(response);
    setWorkspaces((current) => [response.data.workspace, ...current]);
    setActiveWorkspaceId(response.data.workspace._id);
  }

  async function handleUpdate(id: string, input: WorkspaceInput) {
    const response = await updateWorkspace(id, input);
    if (!response.success) throw asError(response);
    setWorkspaces((current) => current.map((workspace) => workspace._id === id ? response.data.workspace : workspace));
  }

  function handleLogout() {
    setActiveWorkspaceId(null);
    setView("login");
  }

  if (view !== "workspaces") {
    return (
      <AuthPage
        mode={view}
        onModeChange={setView}
        onLogin={submitLogin}
        onRegister={submitRegistration}
      />
    );
  }

  return (
    <AppShell
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      onSwitchWorkspace={setActiveWorkspaceId}
      onLogout={handleLogout}
    >
      <WorkspacePage
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        status={loadStatus}
        loadError={loadError}
        onRetry={() => void refreshWorkspaces()}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onSwitch={setActiveWorkspaceId}
      />
    </AppShell>
  );
}