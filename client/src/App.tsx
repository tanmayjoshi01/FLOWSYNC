import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell, type AppSection } from "@/components/layout/app-shell";
import { AuthPage } from "@/features/auth/auth-page";
import { ProjectsPage } from "@/features/projects/projects-page";
import { TeamPage } from "@/features/team/team-page";
import { WorkspacePage } from "@/features/workspaces/workspace-page";
import type {
  LoginInput,
  Project,
  ProjectFilters,
  ProjectInput,
  ProjectUpdateInput,
  PublicUser,
  RegisterInput,
  Workspace,
  WorkspaceInput,
  WorkspaceMember,
  WorkspaceRole,
} from "@/lib/contracts";
import {
  ApiError,
  authApi,
  projectApi,
  setAccessToken,
  teamApi,
  withMembershipRole,
  workspaceApi,
} from "@/lib/api-client";

type LoadStatus = "loading" | "error" | "ready";
type FeatureState<T> = {
  workspaceId: string | null;
  items: T[];
  status: LoadStatus;
  error: string;
};

const initialProjectFilters: ProjectFilters = { archived: "false" };

function emptyFeatureState<T>(): FeatureState<T> {
  return { workspaceId: null, items: [], status: "loading", error: "" };
}

export default function App() {
  const [section, setSection] = useState<AppSection>("workspaces");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceSwitchPending, setWorkspaceSwitchPending] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState<LoadStatus>("loading");
  const [workspaceError, setWorkspaceError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [teamState, setTeamState] = useState<FeatureState<WorkspaceMember>>(emptyFeatureState);
  const [projectState, setProjectState] = useState<FeatureState<Project>>(emptyFeatureState);
  const [projectFilters, setProjectFilters] = useState<ProjectFilters>(initialProjectFilters);
  const projectFiltersRef = useRef(projectFilters);
  const authVersion = useRef(0);
  const workspaceGeneration = useRef(0);
  const workspaceListRequest = useRef(0);
  const activeWorkspaceRef = useRef<string | null>(null);
  const teamRequest = useRef(0);
  const projectRequest = useRef(0);

  function isCurrentWorkspace(workspaceId: string, generation: number) {
    return generation === workspaceGeneration.current && activeWorkspaceRef.current === workspaceId;
  }

  function replaceWorkspace(workspace: Workspace) {
    setWorkspaces((current) => current.map((item) => item._id === workspace._id ? workspace : item));
  }

  function clearWorkspaceFeatures() {
    teamRequest.current += 1;
    projectRequest.current += 1;
    setTeamState(emptyFeatureState());
    setProjectState(emptyFeatureState());
    projectFiltersRef.current = initialProjectFilters;
    setProjectFilters(initialProjectFilters);
  }

  function clearWorkspaceAccess(workspaceId: string, message: string) {
    workspaceGeneration.current += 1;
    activeWorkspaceRef.current = null;
    clearWorkspaceFeatures();
    setWorkspaces((current) => current.filter((workspace) => workspace._id !== workspaceId));
    setActiveWorkspaceId(null);
    setWorkspaceReady(false);
    setWorkspaceSwitchPending(false);
    setSection("workspaces");
    setWorkspaceStatus("error");
    setWorkspaceError(message);
  }

  function clearAuthentication(notice = "") {
    authVersion.current += 1;
    workspaceGeneration.current += 1;
    activeWorkspaceRef.current = null;
    setAccessToken(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceId(null);
    setWorkspaceReady(false);
    setWorkspaceSwitchPending(false);
    setWorkspaceStatus("ready");
    setWorkspaceError("");
    setSection("workspaces");
    setAuthMode("login");
    setAuthNotice(notice);
    clearWorkspaceFeatures();
  }

  function handleUnauthorized(error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
      clearAuthentication("Your session has expired. Please sign in again.");
      return true;
    }
    return false;
  }

  async function handleWorkspaceRequestError(error: unknown, workspaceId: string, generation: number) {
    if (!isCurrentWorkspace(workspaceId, generation)) return "";
    if (handleUnauthorized(error)) return "";
    if (!(error instanceof ApiError) || (error.status !== 403 && error.status !== 404)) {
      return error instanceof Error ? error.message : "The request could not be completed.";
    }

    try {
      const current = await workspaceApi.get(workspaceId);
      if (!isCurrentWorkspace(workspaceId, generation)) return "";
      const workspace = withMembershipRole(current.workspace, current.membershipRole);
      replaceWorkspace(workspace);
      return error.message;
    } catch (accessError) {
      if (!isCurrentWorkspace(workspaceId, generation)) return "";
      if (handleUnauthorized(accessError)) return "";
      if (accessError instanceof ApiError && (accessError.status === 403 || accessError.status === 404)) {
        clearWorkspaceAccess(workspaceId, "You no longer have access to this workspace.");
        return "";
      }
      const refreshMessage = accessError instanceof Error ? accessError.message : "Workspace access could not be refreshed.";
      return `${error.message} Workspace access could not be refreshed: ${refreshMessage}`;
    }
  }

  async function refreshWorkspaces() {
    const requestId = ++workspaceListRequest.current;
    const currentAuthVersion = authVersion.current;
    setWorkspaceStatus("loading");
    setWorkspaceError("");
    try {
      const response = await workspaceApi.list();
      if (requestId !== workspaceListRequest.current || currentAuthVersion !== authVersion.current) return;
      const selectedId = activeWorkspaceRef.current;
      setWorkspaces(response.workspaces);
      if (selectedId && !response.workspaces.some((workspace) => workspace._id === selectedId)) {
        clearWorkspaceAccess(selectedId, "You no longer have access to this workspace.");
        return;
      }
      setWorkspaceStatus("ready");
    } catch (error) {
      if (requestId !== workspaceListRequest.current || currentAuthVersion !== authVersion.current) return;
      if (handleUnauthorized(error)) return;
      setWorkspaceError(error instanceof Error ? error.message : "Workspaces could not be loaded. Please try again.");
      setWorkspaceStatus("error");
    }
  }

  useEffect(() => {
    if (user && section === "workspaces") void refreshWorkspaces();
  }, [user, section]);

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
      setSection("workspaces");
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
      setSection("workspaces");
    } catch (error) {
      if (requestVersion === authVersion.current) setAccessToken(null);
      throw error;
    }
  }

  async function handleCreateWorkspace(input: WorkspaceInput) {
    const generation = workspaceGeneration.current;
    try {
      const response = await workspaceApi.create(input);
      if (generation !== workspaceGeneration.current) return;
      const workspace = withMembershipRole(response.workspace, response.membership.role);
      setWorkspaces((current) => [workspace, ...current]);
      await handleSwitchWorkspace(workspace._id);
    } catch (error) {
      if (generation === workspaceGeneration.current) handleUnauthorized(error);
      throw error;
    }
  }

  async function handleUpdateWorkspace(id: string, input: WorkspaceInput) {
    const generation = workspaceGeneration.current;
    try {
      const response = await workspaceApi.update(id, input);
      if (generation !== workspaceGeneration.current) return;
      replaceWorkspace(withMembershipRole(response.workspace, response.membershipRole));
    } catch (error) {
      if (generation === workspaceGeneration.current) handleUnauthorized(error);
      throw error;
    }
  }

  async function handleSwitchWorkspace(id: string | null) {
    const generation = ++workspaceGeneration.current;
    activeWorkspaceRef.current = id;
    clearWorkspaceFeatures();
    setWorkspaceError("");
    if (!id) {
      setActiveWorkspaceId(null);
      setWorkspaceReady(false);
      setWorkspaceSwitchPending(false);
      setWorkspaceStatus("ready");
      setSection("workspaces");
      return;
    }

    setActiveWorkspaceId(id);
    setWorkspaceReady(false);
    setWorkspaceSwitchPending(true);
    setWorkspaceStatus("loading");
    try {
      const response = await workspaceApi.get(id);
      if (!isCurrentWorkspace(id, generation)) return;
      replaceWorkspace(withMembershipRole(response.workspace, response.membershipRole));
      setWorkspaceReady(true);
      setWorkspaceSwitchPending(false);
      setWorkspaceStatus("ready");
    } catch (error) {
      if (!isCurrentWorkspace(id, generation)) return;
      if (handleUnauthorized(error)) return;
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        clearWorkspaceAccess(id, "You no longer have access to this workspace.");
        return;
      }
      setWorkspaceSwitchPending(false);
      setWorkspaceError(error instanceof Error ? error.message : "This workspace could not be opened.");
      setWorkspaceStatus("error");
    }
  }

  function navigate(section: AppSection) {
    if (section === "workspaces") {
      void handleSwitchWorkspace(null);
      return;
    }
    if (section !== "workspaces" && (!activeWorkspaceId || !workspaceReady)) return;
    setWorkspaceError("");
    setSection(section);
  }

  async function loadTeam(workspaceId: string) {
    const generation = workspaceGeneration.current;
    const requestId = ++teamRequest.current;
    setTeamState({ workspaceId, items: [], status: "loading", error: "" });
    try {
      const response = await teamApi.list(workspaceId);
      if (!isCurrentWorkspace(workspaceId, generation) || requestId !== teamRequest.current) return;
      setTeamState({ workspaceId, items: response.members, status: "ready", error: "" });
      const currentMember = response.members.find((member) => member.user.id === user?.id);
      if (currentMember) {
        const workspace = workspaces.find((item) => item._id === workspaceId);
        if (workspace && workspace.membershipRole !== currentMember.role) {
          replaceWorkspace({ ...workspace, membershipRole: currentMember.role });
        }
      }
    } catch (error) {
      if (!isCurrentWorkspace(workspaceId, generation) || requestId !== teamRequest.current) return;
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (!message || !isCurrentWorkspace(workspaceId, generation)) return;
      setTeamState({ workspaceId, items: [], status: "error", error: message });
    }
  }

  useEffect(() => {
    if (user && section === "team" && activeWorkspaceId && workspaceReady) void loadTeam(activeWorkspaceId);
  }, [user, section, activeWorkspaceId, workspaceReady]);

  async function refreshTeam(workspaceId: string, generation: number) {
    const requestId = ++teamRequest.current;
    const response = await teamApi.list(workspaceId);
    if (!isCurrentWorkspace(workspaceId, generation) || requestId !== teamRequest.current) return;
    setTeamState({ workspaceId, items: response.members, status: "ready", error: "" });
    const currentMember = response.members.find((member) => member.user.id === user?.id);
    const workspace = workspaces.find((item) => item._id === workspaceId);
    if (currentMember && workspace && currentMember.role !== workspace.membershipRole) {
      replaceWorkspace({ ...workspace, membershipRole: currentMember.role });
    }
  }

  async function mutateTeam(operation: () => Promise<unknown>) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before managing its team.");
    const generation = workspaceGeneration.current;
    try {
      await operation();
      if (!isCurrentWorkspace(workspaceId, generation)) return;
      await refreshTeam(workspaceId, generation);
    } catch (error) {
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (message) throw new ApiError(message, error instanceof ApiError ? error.status : 0, error instanceof ApiError ? error.code : "REQUEST_ERROR", error instanceof ApiError ? error.fields : undefined);
      throw error;
    }
  }

  async function handleAddMember(email: string, role: Exclude<WorkspaceRole, "owner">) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before adding a member.");
    await mutateTeam(() => teamApi.add(workspaceId, email, role));
  }

  async function handleUpdateMemberRole(memberId: string, role: Exclude<WorkspaceRole, "owner">) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before changing a member role.");
    await mutateTeam(() => teamApi.updateRole(workspaceId, memberId, role));
  }

  async function handleRemoveMember(memberId: string) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before removing a member.");
    await mutateTeam(() => teamApi.remove(workspaceId, memberId));
  }

  async function loadProjects(workspaceId: string, filters: ProjectFilters) {
    const generation = workspaceGeneration.current;
    const requestId = ++projectRequest.current;
    setProjectState({ workspaceId, items: [], status: "loading", error: "" });
    try {
      const response = await projectApi.list(workspaceId, filters);
      if (!isCurrentWorkspace(workspaceId, generation) || requestId !== projectRequest.current) return;
      setProjectState({ workspaceId, items: response.projects, status: "ready", error: "" });
    } catch (error) {
      if (!isCurrentWorkspace(workspaceId, generation) || requestId !== projectRequest.current) return;
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (!message || !isCurrentWorkspace(workspaceId, generation)) return;
      setProjectState({ workspaceId, items: [], status: "error", error: message });
    }
  }

  useEffect(() => {
    if (user && section === "projects" && activeWorkspaceId && workspaceReady) {
      void loadProjects(activeWorkspaceId, projectFilters);
    }
  }, [user, section, activeWorkspaceId, workspaceReady, projectFilters]);

  const handleProjectFiltersChange = useCallback((filters: ProjectFilters) => {
    projectFiltersRef.current = filters;
    setProjectFilters((current) => (
      current.search === filters.search
      && current.status === filters.status
      && current.priority === filters.priority
      && current.archived === filters.archived
        ? current
        : filters
    ));
  }, []);

  async function runProjectMutation(operation: (workspaceId: string) => Promise<Project>) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before managing projects.");
    const generation = workspaceGeneration.current;
    try {
      const project = await operation(workspaceId);
      if (!isCurrentWorkspace(workspaceId, generation)) return project;
      const requestId = ++projectRequest.current;
      const response = await projectApi.list(workspaceId, projectFiltersRef.current);
      if (isCurrentWorkspace(workspaceId, generation) && requestId === projectRequest.current) {
        setProjectState({ workspaceId, items: response.projects, status: "ready", error: "" });
      }
      return project;
    } catch (error) {
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (message) throw new ApiError(message, error instanceof ApiError ? error.status : 0, error instanceof ApiError ? error.code : "REQUEST_ERROR", error instanceof ApiError ? error.fields : undefined);
      throw error;
    }
  }

  async function handleGetProject(projectId: string) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before opening a project.");
    const generation = workspaceGeneration.current;
    try {
      const response = await projectApi.get(workspaceId, projectId);
      if (!isCurrentWorkspace(workspaceId, generation)) throw new Error("Workspace changed while loading the project.");
      return response.project;
    } catch (error) {
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (message) throw new ApiError(message, error instanceof ApiError ? error.status : 0, error instanceof ApiError ? error.code : "REQUEST_ERROR", error instanceof ApiError ? error.fields : undefined);
      throw error;
    }
  }

  async function handleCreateProject(input: ProjectInput) {
    return runProjectMutation(async (workspaceId) => (await projectApi.create(workspaceId, input)).project);
  }

  async function handleUpdateProject(projectId: string, input: ProjectUpdateInput) {
    return runProjectMutation(async (workspaceId) => (await projectApi.update(workspaceId, projectId, input)).project);
  }

  async function handleArchiveProject(projectId: string, archived: boolean) {
    return runProjectMutation(async (workspaceId) => (await projectApi.setArchived(workspaceId, projectId, archived)).project);
  }

  async function handleDeleteProject(projectId: string) {
    const workspaceId = activeWorkspaceRef.current;
    if (!workspaceId) throw new Error("Select a workspace before deleting a project.");
    const generation = workspaceGeneration.current;
    try {
      await projectApi.remove(workspaceId, projectId);
      if (!isCurrentWorkspace(workspaceId, generation)) return;
      const requestId = ++projectRequest.current;
      const response = await projectApi.list(workspaceId, projectFiltersRef.current);
      if (isCurrentWorkspace(workspaceId, generation) && requestId === projectRequest.current) {
        setProjectState({ workspaceId, items: response.projects, status: "ready", error: "" });
      }
    } catch (error) {
      const message = await handleWorkspaceRequestError(error, workspaceId, generation);
      if (message) throw new ApiError(message, error instanceof ApiError ? error.status : 0, error instanceof ApiError ? error.code : "REQUEST_ERROR", error instanceof ApiError ? error.fields : undefined);
      throw error;
    }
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

  if (!user) {
    return (
      <AuthPage
        mode={authMode}
        notice={authNotice}
        onModeChange={setAuthMode}
        onLogin={submitLogin}
        onRegister={submitRegistration}
      />
    );
  }

  const activeWorkspace = workspaces.find((workspace) => workspace._id === activeWorkspaceId);
  const workspaceRetry = activeWorkspaceId && !workspaceReady
    ? () => void handleSwitchWorkspace(activeWorkspaceId)
    : () => void refreshWorkspaces();

  return (
    <AppShell
      user={user}
      activeSection={section}
      workspaces={workspaces}
      activeWorkspaceId={workspaceReady ? activeWorkspaceId : null}
      workspaceSwitchPending={workspaceSwitchPending}
      onNavigate={navigate}
      onSwitchWorkspace={(id) => void handleSwitchWorkspace(id)}
      onLogout={handleLogout}
    >
      {section === "team" && activeWorkspace && workspaceReady && activeWorkspaceId ? (
        <TeamPage
          key={activeWorkspaceId}
          workspaceName={activeWorkspace.name}
          members={teamState.workspaceId === activeWorkspaceId ? teamState.items : []}
          currentUserId={user.id}
          currentRole={activeWorkspace.membershipRole}
          status={teamState.workspaceId === activeWorkspaceId ? teamState.status : "loading"}
          error={teamState.workspaceId === activeWorkspaceId ? teamState.error : ""}
          onRetry={() => void loadTeam(activeWorkspaceId)}
          onAdd={handleAddMember}
          onUpdateRole={handleUpdateMemberRole}
          onRemove={handleRemoveMember}
        />
      ) : section === "projects" && activeWorkspace && workspaceReady && activeWorkspaceId ? (
        <ProjectsPage
          key={activeWorkspaceId}
          workspaceName={activeWorkspace.name}
          projects={projectState.workspaceId === activeWorkspaceId ? projectState.items : []}
          currentRole={activeWorkspace.membershipRole}
          filters={projectFilters}
          status={projectState.workspaceId === activeWorkspaceId ? projectState.status : "loading"}
          error={projectState.workspaceId === activeWorkspaceId ? projectState.error : ""}
          onFiltersChange={handleProjectFiltersChange}
          onRetry={() => void loadProjects(activeWorkspaceId, projectFiltersRef.current)}
          onGet={handleGetProject}
          onCreate={handleCreateProject}
          onUpdate={handleUpdateProject}
          onArchive={handleArchiveProject}
          onDelete={handleDeleteProject}
        />
      ) : (
        <WorkspacePage
          workspaces={workspaces}
          activeWorkspaceId={workspaceReady ? activeWorkspaceId : null}
          status={workspaceStatus}
          loadError={workspaceError}
          onRetry={workspaceRetry}
          onCreate={handleCreateWorkspace}
          onUpdate={handleUpdateWorkspace}
          onSwitch={(id) => void handleSwitchWorkspace(id)}
        />
      )}
    </AppShell>
  );
}
