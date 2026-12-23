import { ArrowUpRight, CalendarDays, FolderKanban } from "lucide-react";
import type { Project } from "@/lib/contracts";
import { Button } from "@/components/ui/button";

type ProjectCardProps = {
  project: Project;
  onOpen: (projectId: string) => void;
};

export function ProjectCard({ project, onOpen }: ProjectCardProps) {
  return (
    <article className="project-card">
      <div className="project-card-icon"><FolderKanban size={19} /></div>
      <div className="project-card-main">
        <div className="project-card-title">
          <h2>{project.name}</h2>
          {project.isArchived ? <span className="archive-badge">Archived</span> : null}
        </div>
        <p>{project.description || "No description"}</p>
        <div className="project-card-meta">
          <span className={`project-status status-${project.status}`}>{project.status.replaceAll("_", " ")}</span>
          <span className={`project-priority priority-${project.priority}`}>{project.priority} priority</span>
          <span className="project-date"><CalendarDays size={13} />{project.startDate || project.endDate
            ? [project.startDate, project.endDate].filter(Boolean).join(" – ")
            : "No dates set"}</span>
        </div>
      </div>
      <Button variant="ghost" size="small" onClick={() => onOpen(project._id)}>Open <ArrowUpRight size={15} /></Button>
    </article>
  );
}
