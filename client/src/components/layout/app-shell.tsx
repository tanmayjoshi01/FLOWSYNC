import { ArrowDownUp, FolderKanban, LogOut, PanelLeftClose, UsersRound, Workflow } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { PublicUser, Workspace } from "@/lib/contracts";

export type AppSection = "workspaces" | "team" | "projects";

type AppShellProps = {
  children: ReactNode;
  user: PublicUser;
  activeSection: AppSection;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  workspaceSwitchPending: boolean;
  onNavigate: (section: AppSection) => void;
  onSwitchWorkspace: (id: string | null) => void;
  onLogout: () => Promise<void>;
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "U";
}

export function AppShell({
  children,
  user,
  activeSection,
  workspaces,
  activeWorkspaceId,
  workspaceSwitchPending,
  onNavigate,
  onSwitchWorkspace,
  onLogout,
}: AppShellProps) {
  const activeWorkspace = workspaces.find((workspace) => workspace._id === activeWorkspaceId);
  const [logoutPending, setLogoutPending] = useState(false);

  async function handleLogout() {
    setLogoutPending(true);
    try {
      await onLogout();
    } finally {
      setLogoutPending(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#workspaces" aria-label="FLOWSYNC home" onClick={(event) => { event.preventDefault(); onSwitchWorkspace(null); }}>
          <span className="brand-mark"><Workflow size={19} strokeWidth={2.2} /></span>
          <span>flow<span className="brand-accent">sync</span></span>
        </a>

        <div className="sidebar-caption">Workspace</div>
        <nav className="sidebar-navigation" aria-label="Workspace navigation">
          <button
            className={`nav-item ${activeSection === "workspaces" ? "nav-item-active" : ""}`}
            type="button"
            aria-label="Workspaces"
            aria-current={activeSection === "workspaces" ? "page" : undefined}
            onClick={() => onNavigate("workspaces")}
          >
            <PanelLeftClose size={17} />
            <span>Workspaces</span>
            <span className="nav-count">{workspaces.length}</span>
          </button>
          <button
            className={`nav-item ${activeSection === "team" ? "nav-item-active" : ""}`}
            type="button"
            aria-label="Team"
            aria-current={activeSection === "team" ? "page" : undefined}
            disabled={!activeWorkspaceId || workspaceSwitchPending}
            onClick={() => onNavigate("team")}
          >
            <UsersRound size={17} />
            <span>Team</span>
          </button>
          <button
            className={`nav-item ${activeSection === "projects" ? "nav-item-active" : ""}`}
            type="button"
            aria-label="Projects"
            aria-current={activeSection === "projects" ? "page" : undefined}
            disabled={!activeWorkspaceId || workspaceSwitchPending}
            onClick={() => onNavigate("projects")}
          >
            <FolderKanban size={17} />
            <span>Projects</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-profile">
            <span className="avatar avatar-small">{initials(user.name)}</span>
            <span className="profile-copy"><strong>{user.name}</strong><small>{activeWorkspace ? `${activeWorkspace.membershipRole} · ${activeWorkspace.name}` : user.email}</small></span>
            <button className="icon-button logout-button" type="button" aria-label="Sign out" title="Sign out" disabled={logoutPending} onClick={() => void handleLogout()}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumb"><span>FLOWSYNC</span><span className="breadcrumb-divider">/</span><strong>{activeWorkspace?.name ?? "Workspaces"}</strong></div>
          <label className="workspace-switcher">
            <ArrowDownUp size={15} aria-hidden="true" />
            <span className="sr-only">Switch workspace</span>
            <select
              value={activeWorkspaceId ?? ""}
              disabled={workspaceSwitchPending}
              onChange={(event) => onSwitchWorkspace(event.target.value || null)}
            >
              <option value="">All workspaces</option>
              {workspaces.map((workspace) => <option key={workspace._id} value={workspace._id}>{workspace.name}</option>)}
            </select>
          </label>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}