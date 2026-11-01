import { ExternalLink } from "lucide-react";
import { projectStatusLabels, projectStatusTones } from "../../lib/labels";
import type { Project } from "../../lib/types";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { ProgressBar } from "../ui/ProgressBar";

export function ProjectList({ projects }: { projects: Project[] }) {
  if (projects.length === 0) {
    return <p className="muted-text">Aktuell sind keine Projekte aktiv.</p>;
  }
  return (
    <ul className="project-list">
      {projects.map((project) => (
        <li key={project.id} className="project-item">
          <div className="project-head">
            <div>
              <strong>{project.name}</strong>
              <Badge tone={projectStatusTones[project.status] ?? "neutral"}>
                {projectStatusLabels[project.status] ?? project.status}
              </Badge>
            </div>
            {project.link && (
              <a href={project.link} target="_blank" rel="noreferrer" className="icon-button" aria-label="Projekt öffnen">
                <ExternalLink size={15} />
              </a>
            )}
          </div>
          {project.description && <p>{project.description}</p>}
          <ProgressBar value={project.progress} />
          <div className="project-foot">
            <span><Avatar name={project.ownerName} src={project.ownerAvatar} size="xs" /> {project.ownerName}</span>
            <span>{project.progress}%</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
