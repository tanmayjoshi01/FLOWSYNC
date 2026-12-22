import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Building2, Check, CirclePlus, ExternalLink, FolderKanban, MoreHorizontal, Pencil, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import type { Workspace, WorkspaceInput } from "@/lib/contracts";
import { WorkspaceForm } from "./workspace-form";

type WorkspacePageProps = {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  status: "loading" | "error" | "ready";
  loadError: string;
  onRetry: () => void;
  onCreate: (input: WorkspaceInput) => Promise<void>;
  onUpdate: (id: string, input: WorkspaceInput) => Promise<void>;
  onSwitch: (id: string | null) => void;
};

export function WorkspacePage({ workspaces, activeWorkspaceId, status, loadError, onRetry, onCreate, onUpdate, onSwitch }: WorkspacePageProps) {
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Workspace | null>(null);
  const selected = workspaces.find((workspace) => workspace._id === activeWorkspaceId);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return workspaces.filter((workspace) => `${workspace.name} ${workspace.slug} ${workspace.description ?? ""}`.toLowerCase().includes(normalizedQuery));
  }, [query, workspaces]);

  if (status === "loading") return <LoadingState label="Loading your workspaces" />;

  if (status === "error") {
    return (
      <section className="page-section">
        <div className="page-heading"><div><span className="eyebrow">YOUR ORGANIZATION</span><h1>Workspaces</h1></div></div>
        <div className="page-error"><ErrorState>{loadError}</ErrorState><Button variant="secondary" onClick={onRetry}>Try again</Button></div>
      </section>
    );
  }

  if (selected) {
    return (
      <section className="page-section">
        <button className="back-link" type="button" onClick={() => onSwitch(null)}><ArrowLeft size={16} /> All workspaces</button>
        <div className="detail-heading">
          <div className="workspace-symbol workspace-symbol-large"><Building2 size={24} /></div>
          <div className="detail-title"><span className="eyebrow">WORKSPACE</span><h1>{selected.name}</h1><p>{selected.description || "No description has been added."}</p></div>
          {selected.membershipRole === "owner" ? <Button variant="secondary" onClick={() => setEditing(selected)}><Pencil size={16} /> Edit workspace</Button> : null}
        </div>
        <div className="detail-rule" />
        <div className="detail-meta">
          <div><span className="meta-label">Workspace address</span><span className="meta-value">flowsync.app/{selected.slug} <ExternalLink size={14} /></span></div>
          <div><span className="meta-label">Your role</span><span className="meta-value role-value"><span className="role-dot" />{selected.membershipRole}</span></div>
          <div><span className="meta-label">Created</span><span className="meta-value">{new Date(selected.createdAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</span></div>
        </div>
        <div className="detail-note"><Sparkles size={18} /><div><strong>This is your workspace home.</strong><p>Workspace settings and details are ready to manage here.</p></div></div>
        <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null); }} title="Edit workspace" description="Update the name or description for this workspace.">
          {editing ? <WorkspaceForm workspace={editing} onCancel={() => setEditing(null)} onSubmit={async (input) => { await onUpdate(editing._id, input); setEditing(null); }} /> : null}
        </Dialog>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div><span className="eyebrow">YOUR ORGANIZATION</span><h1>Workspaces</h1><p className="page-subtitle">Keep related work together in one place.</p></div>
        <Button onClick={() => setCreateOpen(true)}><CirclePlus size={17} /> New workspace</Button>
      </div>

      {workspaces.length === 0 ? (
        <EmptyState icon={<FolderKanban size={24} />} title="A fresh space to begin" description="Create your first workspace to bring a group of work together." action={<Button onClick={() => setCreateOpen(true)}><CirclePlus size={17} /> Create workspace</Button>} />
      ) : (
        <>
          <div className="list-toolbar">
            <div className="list-count"><span>{workspaces.length.toString().padStart(2, "0")}</span> workspaces</div>
            <label className="search-box"><Search size={16} /><span className="sr-only">Search workspaces</span><Input type="search" placeholder="Find a workspace" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={<Search size={23} />} title="No matching workspaces" description="Try another name or clear your search." action={<Button variant="secondary" onClick={() => setQuery("")}>Clear search</Button>} />
          ) : (
            <div className="workspace-list" aria-label="Workspace list">
              {filtered.map((workspace, index) => {
                const isActive = activeWorkspaceId === workspace._id;
                return (
                  <article className={`workspace-row ${isActive ? "workspace-row-selected" : ""}`} key={workspace._id}>
                    <span className={`workspace-symbol workspace-symbol-${index % 3}`}><Building2 size={19} /></span>
                    <div className="workspace-row-main"><button className="workspace-name" type="button" onClick={() => onSwitch(workspace._id)}>{workspace.name}</button><span className="workspace-description">{workspace.description || "No description"}</span></div>
                    <span className="workspace-slug">/{workspace.slug}</span>
                    <span className={`role-badge role-${workspace.membershipRole}`}>{workspace.membershipRole}</span>
                    {isActive ? <span className="active-badge"><Check size={13} /> Active</span> : <Button className="row-open" variant="ghost" size="small" onClick={() => onSwitch(workspace._id)}>Open <ArrowUpRight size={15} /></Button>}
                    {workspace.membershipRole === "owner" ? <button className="icon-button row-more" type="button" aria-label={`Edit ${workspace.name}`} title={`Edit ${workspace.name}`} onClick={() => setEditing(workspace)}><MoreHorizontal size={19} /></button> : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="Create a workspace" description="Start with a name. You can add a description now or later.">
        <WorkspaceForm onCancel={() => setCreateOpen(false)} onSubmit={async (input) => { await onCreate(input); setCreateOpen(false); }} />
      </Dialog>
      <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null); }} title="Edit workspace" description="Update the name or description for this workspace.">
        {editing ? <WorkspaceForm workspace={editing} onCancel={() => setEditing(null)} onSubmit={async (input) => { await onUpdate(editing._id, input); setEditing(null); }} /> : null}
      </Dialog>
    </section>
  );
}