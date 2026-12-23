import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Archive, CalendarDays, CirclePlus, FolderKanban, Pencil, Search, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import type { Project, ProjectFilters, ProjectInput, ProjectPriority, ProjectStatus, ProjectUpdateInput, WorkspaceRole } from "@/lib/contracts";
import { ProjectCard } from "./project-card";
import { ProjectForm } from "./project-form";

type LoadStatus = "loading" | "error" | "ready";

type ProjectsPageProps = {
  workspaceName: string;
  projects: Project[];
  currentRole: WorkspaceRole;
  filters: ProjectFilters;
  status: LoadStatus;
  error: string;
  onFiltersChange: (filters: ProjectFilters) => void;
  onRetry: () => void;
  onGet: (projectId: string) => Promise<Project>;
  onCreate: (input: ProjectInput) => Promise<Project>;
  onUpdate: (projectId: string, input: ProjectUpdateInput) => Promise<Project>;
  onArchive: (projectId: string, archived: boolean) => Promise<Project>;
  onDelete: (projectId: string) => Promise<void>;
};

function dateLabel(value: string | null) {
  if (!value) return "Not set";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function canManageProjects(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function ProjectsPage({
  workspaceName,
  projects,
  currentRole,
  filters,
  status,
  error,
  onFiltersChange,
  onRetry,
  onGet,
  onCreate,
  onUpdate,
  onArchive,
  onDelete,
}: ProjectsPageProps) {
  const [filterValues, setFilterValues] = useState(filters);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [detailStatus, setDetailStatus] = useState<LoadStatus>("ready");
  const [detailError, setDetailError] = useState("");
  const [confirmAction, setConfirmAction] = useState<"archive" | "unarchive" | "delete" | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const filtersInitialized = useRef(false);
  const canEdit = currentRole === "owner" || currentRole === "admin" || currentRole === "member";
  const canArchiveOrDelete = canManageProjects(currentRole);

  useEffect(() => {
    if (!filtersInitialized.current) {
      filtersInitialized.current = true;
      return;
    }
    const timeout = window.setTimeout(() => onFiltersChange(filterValues), 300);
    return () => window.clearTimeout(timeout);
  }, [filterValues, onFiltersChange]);

  function updateFilter<K extends keyof ProjectFilters>(key: K, value: ProjectFilters[K]) {
    setFilterValues((current) => ({ ...current, [key]: value }));
  }

  async function openProject(projectId: string) {
    setSelectedProject(null);
    setDetailStatus("loading");
    setDetailError("");
    try {
      setSelectedProject(await onGet(projectId));
      setDetailStatus("ready");
    } catch (requestError) {
      setDetailError(requestError instanceof Error ? requestError.message : "The project could not be loaded.");
      setDetailStatus("error");
    }
  }

  async function confirmProjectAction() {
    if (!selectedProject || !confirmAction) return;
    setActionPending(true);
    setActionError("");
    try {
      if (confirmAction === "delete") {
        await onDelete(selectedProject.id);
        setSelectedProject(null);
      } else {
        setSelectedProject(await onArchive(selectedProject.id, confirmAction === "archive"));
      }
      setConfirmAction(null);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The project action could not be completed.");
    } finally {
      setActionPending(false);
    }
  }

  if (selectedProject || detailStatus === "loading" || detailStatus === "error") {
    if (detailStatus === "loading") return <LoadingState label="Loading project details" />;
    if (detailStatus === "error") {
      return (
        <section className="page-section">
          <button className="back-link" type="button" onClick={() => { setDetailStatus("ready"); setDetailError(""); }}><ArrowLeft size={16} /> Projects</button>
          <div className="page-error"><ErrorState>{detailError}</ErrorState></div>
        </section>
      );
    }
  }

  if (selectedProject) {
    const project = selectedProject;
    return (
      <section className="page-section">
        <button className="back-link" type="button" onClick={() => setSelectedProject(null)}><ArrowLeft size={16} /> Projects</button>
        <div className="project-detail-heading">
          <div className="project-detail-icon"><FolderKanban size={24} /></div>
          <div className="detail-title">
            <span className="eyebrow">{workspaceName}</span>
            <h1>{project.name}</h1>
            <p>{project.description || "No description has been added."}</p>
          </div>
          {project.isArchived ? <span className="archive-badge">Archived</span> : null}
          <div className="project-detail-actions">
            {canEdit && !project.isArchived ? <Button variant="secondary" onClick={() => setEditing(true)}><Pencil size={15} /> Edit</Button> : null}
            {canArchiveOrDelete ? (
              <Button variant="secondary" onClick={() => setConfirmAction(project.isArchived ? "unarchive" : "archive")}>
                {project.isArchived ? <Undo2 size={15} /> : <Archive size={15} />}
                {project.isArchived ? "Unarchive" : "Archive"}
              </Button>
            ) : null}
            {canArchiveOrDelete ? <Button variant="danger" onClick={() => setConfirmAction("delete")}><Trash2 size={15} /> Delete</Button> : null}
          </div>
        </div>

        <div className="detail-rule" />
        <div className="project-detail-meta">
          <div><span className="meta-label">Status</span><span className={`project-status status-${project.status}`}>{project.status.replaceAll("_", " ")}</span></div>
          <div><span className="meta-label">Priority</span><span className={`project-priority priority-${project.priority}`}>{project.priority}</span></div>
          <div><span className="meta-label">Start date</span><span className="meta-value"><CalendarDays size={14} />{dateLabel(project.startDate)}</span></div>
          <div><span className="meta-label">End date</span><span className="meta-value"><CalendarDays size={14} />{dateLabel(project.endDate)}</span></div>
        </div>
        {actionError ? <div className="feature-inline-error"><ErrorState>{actionError}</ErrorState></div> : null}

        <Dialog open={editing} onOpenChange={setEditing} title="Edit project" description="Update project details and dates.">
          <ProjectForm project={project} onCancel={() => setEditing(false)} onSubmit={async (input) => { setSelectedProject(await onUpdate(project.id, input)); setEditing(false); }} />
        </Dialog>
        <Dialog
          open={confirmAction !== null}
          onOpenChange={(open) => { if (!open && !actionPending) { setConfirmAction(null); setActionError(""); } }}
          title={confirmAction === "delete" ? "Delete project?" : confirmAction === "archive" ? "Archive project?" : "Unarchive project?"}
          description={confirmAction === "delete"
            ? `Delete ${project.name}? It will no longer appear in this workspace.`
            : confirmAction === "archive"
              ? `Archive ${project.name}? You can unarchive it later.`
              : `Restore ${project.name} to the active project list?`}
        >
          <div className="feature-form">
            {actionError ? <ErrorState>{actionError}</ErrorState> : null}
            <div className="dialog-actions">
              <Button type="button" variant="secondary" disabled={actionPending} onClick={() => setConfirmAction(null)}>Cancel</Button>
              <Button type="button" variant={confirmAction === "delete" ? "danger" : "primary"} disabled={actionPending} onClick={() => void confirmProjectAction()}>
                {actionPending ? "Please wait" : confirmAction === "delete" ? "Delete project" : confirmAction === "archive" ? "Archive project" : "Unarchive project"}
              </Button>
            </div>
          </div>
        </Dialog>
      </section>
    );
  }

  if (status === "loading") return <LoadingState label={`Loading ${workspaceName} projects`} />;
  if (status === "error") {
    return (
      <section className="page-section">
        <div className="page-heading"><div><span className="eyebrow">{workspaceName}</span><h1>Projects</h1></div></div>
        <div className="page-error"><ErrorState>{error}</ErrorState><Button variant="secondary" onClick={onRetry}>Try again</Button></div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{workspaceName}</span>
          <h1>Projects</h1>
          <p className="page-subtitle">Plan and track the work in this workspace.</p>
        </div>
        {canEdit ? <Button onClick={() => setCreateOpen(true)}><CirclePlus size={17} /> New project</Button> : null}
      </div>

      <div className="project-filters">
        <label className="search-box project-search">
          <Search size={16} /><span className="sr-only">Search projects</span>
          <Input type="search" placeholder="Search projects" value={filterValues.search ?? ""} onChange={(event) => updateFilter("search", event.target.value)} />
        </label>
        <label><span className="sr-only">Filter by status</span><select className="feature-select" value={filterValues.status ?? ""} onChange={(event) => updateFilter("status", event.target.value as ProjectStatus | "")}><option value="">All statuses</option>{(["planning", "in_progress", "completed", "on_hold"] as const).map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></label>
        <label><span className="sr-only">Filter by priority</span><select className="feature-select" value={filterValues.priority ?? ""} onChange={(event) => updateFilter("priority", event.target.value as ProjectPriority | "")}><option value="">All priorities</option>{(["low", "medium", "high"] as const).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label><span className="sr-only">Project archive visibility</span><select className="feature-select" value={filterValues.archived} onChange={(event) => updateFilter("archived", event.target.value as ProjectFilters["archived"])}><option value="false">Active projects</option><option value="all">All projects</option><option value="true">Archived projects</option></select></label>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={24} />}
          title="No projects found"
          description={filterValues.search || filterValues.status || filterValues.priority || filterValues.archived !== "false"
            ? "Try changing the search or filters."
            : "Create the first project for this workspace."}
          action={canEdit && projects.length === 0 && !filterValues.search && !filterValues.status && !filterValues.priority && filterValues.archived === "false"
            ? <Button onClick={() => setCreateOpen(true)}><CirclePlus size={17} /> Create project</Button>
            : undefined}
        />
      ) : (
        <div className="project-list" aria-label="Projects">
          {projects.map((project) => <ProjectCard key={project.id} project={project} onOpen={(id) => void openProject(id)} />)}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="Create a project" description="Add a project to this workspace.">
        <ProjectForm onCancel={() => setCreateOpen(false)} onSubmit={async (input) => { await onCreate(input); setCreateOpen(false); }} />
      </Dialog>
    </section>
  );
}
