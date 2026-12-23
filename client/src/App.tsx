import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AuthPage } from "@/features/auth/auth-page";
import { WorkspacePage } from "@/features/workspaces/workspace-page";
import type { LoginInput, PublicUser, RegisterInput, Workspace, WorkspaceInput } from "@/lib/contracts";
import { ApiError, authApi, setAccessToken, withMembershipRole, workspaceApi } from "@/lib/api-client";

type View = "login" | "register" | "workspaces";
type LoadStatus = "loading" | "error" | "ready";

export default function App() {
  const [view, setView] = useState<View>("login");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const authVersion = useRef(0);
  const workspaceSwitchVersion = useRef(0);

  async function refreshWorkspaces() {
    const requestVersion = authVersion.current;
    setLoadStatus("loading");
    setLoadError("");
    try {
      const response = await workspaceApi.list();
      if (requestVersion !== authVersion.current) return;
      setWorkspaces(response.workspaces);
      setActiveWorkspaceId((activeId) => (
        activeId && response.workspaces.some((workspace) => workspace._id === activeId) ? activeId : null
      ));
      setLoadStatus("ready");
    } catch (error) {
      if (requestVersion !== authVersion.current || handleUnauthorized(error)) return;
      setLoadError(error instanceof Error ? error.message : "Workspaces could not be loaded. Please try again.");
      setLoadStatus("error");
    }
  }

  useEffect(() => {
    if (user && view === "workspaces") void refreshWorkspaces();
  }, [user, view]);

  async function submitLogin(input: LoginInput) {
    const requestVersion = ++authVersion.current;
    setAuthNotice("");
    setAccessToken(null);
    try {
      const response = await authApi.login(input);
      if (requestVersion !== authVersion.current) return;
      setAccessToken(response.accessToken);
      const current = await authApi.currentUser();
      if (requestVersion !== authVersion.current) return;
      setUser({ ...response.user, ...current.user });
      setActiveWorkspaceId(null);
      setView("workspaces");
    } catch (error) {
      if (requestVersion === authVersion.current) setAccessToken(null);
      throw error;
    }
  }

  async function submitRegistration(input: RegisterInput) {
    const requestVersion = ++authVersion.current;
    setAuthNotice("");
    setAccessToken(null);
    try {
      const response = await authApi.register(input);
      if (requestVersion !== authVersion.current) return;
      setAccessToken(response.accessToken);
      const current = await authApi.currentUser();
      if (requestVersion !== authVersion.current) return;
      setUser({ ...response.user, ...current.user });
      setActiveWorkspaceId(null);
      setView("workspaces");
    } catch (error) {
      if (requestVersion === authVersion.current) setAccessToken(null);
      throw error;
    }
  }

  async function handleCreate(input: WorkspaceInput) {
    const requestVersion = authVersion.current;
    try {
      const response = await workspaceApi.create(input);
      if (requestVersion !== authVersion.current) return;
      const workspace = withMembershipRole(response.workspace, response.membership.role);
      setWorkspaces((current) => [workspace, ...current]);
      setActiveWorkspaceId(workspace._id);
    } catch (error) {
      if (requestVersion === authVersion.current) handleUnauthorized(error);
      throw error;
    }
  }

  async function handleUpdate(id: string, input: WorkspaceInput) {
    const requestVersion = authVersion.current;
    try {
      const response = await workspaceApi.update(id, input);
      if (requestVersion !== authVersion.current) return;
      const workspace = withMembershipRole(response.workspace, response.membershipRole);
      setWorkspaces((current) => current.map((item) => item._id === id ? workspace : item));
    } catch (error) {
      if (requestVersion === authVersion.current) handleUnauthorized(error);
      throw error;
    }
  }

  async function handleSwitchWorkspace(id: string | null) {
    const switchVersion = ++workspaceSwitchVersion.current;
    if (!id) {
      setActiveWorkspaceId(null);
      setLoadError("");
      setLoadStatus("ready");
      return;
    }

    const requestVersion = authVersion.current;
    try {
      const response = await workspaceApi.get(id);
      if (requestVersion !== authVersion.current || switchVersion !== workspaceSwitchVersion.current) return;
      const workspace = withMembershipRole(response.workspace, response.membershipRole);
      setWorkspaces((current) => current.map((item) => item._id === id ? workspace : item));
      setActiveWorkspaceId(id);
      setLoadError("");
      setLoadStatus("ready");
    } catch (error) {
      if (
        requestVersion !== authVersion.current
        || switchVersion !== workspaceSwitchVersion.current
        || handleUnauthorized(error)
      ) return;
      setLoadError(error instanceof Error ? error.message : "This workspace could not be opened.");
      setLoadStatus("error");
    }
  }

  function clearAuthentication(notice = "") {
    authVersion.current += 1;
    setAccessToken(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceId(null);
    setLoadStatus("ready");
    setLoadError("");
    setView("login");
    setAuthNotice(notice);
  }

  function handleUnauthorized(error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
      clearAuthentication("Your session has expired. Please sign in again.");
      return true;
    }
    return false;
  }

  async function handleLogout() {
    const requestVersion = authVersion.current;
    let notice = "";
    try {
      await authApi.logout();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        notice = error instanceof Error
          ? `You were signed out locally, but the server could not confirm logout: ${error.message}`
          : "You were signed out locally, but the server could not confirm logout.";
      }
    } finally {
      if (requestVersion === authVersion.current) clearAuthentication(notice);
    }
  }

  if (!user || view !== "workspaces") {
    return (
      <AuthPage
        mode={view === "register" ? "register" : "login"}
        notice={authNotice}
        onModeChange={(mode) => setView(mode)}
        onLogin={submitLogin}
        onRegister={submitRegistration}
      />
    );
  }

  return (
    <AppShell
      user={user}
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      onSwitchWorkspace={(id) => void handleSwitchWorkspace(id)}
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
        onSwitch={(id) => void handleSwitchWorkspace(id)}
      />
    </AppShell>
  );
}