import { ArrowDownUp, LogOut, PanelLeftClose, Workflow } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { PublicUser, Workspace } from "@/lib/contracts";

type AppShellProps = {
  children: ReactNode;
  user: PublicUser;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  onSwitchWorkspace: (id: string | null) => void;
  onLogout: () => Promise<void>;
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "U";
}

export function AppShell({ children, user, workspaces, activeWorkspaceId, onSwitchWorkspace, onLogout }: AppShellProps) {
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
        <button className="nav-item nav-item-active" type="button" onClick={() => onSwitchWorkspace(null)}>
          <PanelLeftClose size={17} />
          <span>Workspaces</span>
          <span className="nav-count">{workspaces.length}</span>
        </button>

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
            <select value={activeWorkspaceId ?? ""} onChange={(event) => onSwitchWorkspace(event.target.value || null)}>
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