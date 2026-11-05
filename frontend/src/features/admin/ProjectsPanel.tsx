import { useEffect, useState } from "react";
import { ExternalLink, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import { formatDate } from "../../lib/format";
import { projectStatusLabels, projectStatusTones } from "../../lib/labels";
import type { Project } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { LoadingView } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { ProjectForm } from "./ProjectForm";

/** Projektverwaltung mit Karten, Fortschritt und Löschdialog. */
export function ProjectsPanel() {
  const { success, error: toastError } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<{ project: Project | null } | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.projects.list();
      setProjects(response.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await endpoints.projects.remove(deleting.id);
      success("Projekt gelöscht.");
      setDeleting(null);
      load();
    } catch (deleteError) {
      toastError(errorMessage(deleteError));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <LoadingView />;
  if (error) {
    return (
      <section className="panel error-panel">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={load}>Erneut laden</button>
      </section>
    );
  }

  return (
    <>
      <div className="panel-heading panel-heading-actions">
        <div>
          <h2>Projekte</h2>
          <p>{projects.filter((project) => project.status === "active").length} aktiv von {projects.length}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ project: null })}>
          <Plus size={15} /> Neues Projekt
        </button>
      </div>

      {projects.length === 0 ? (
        <section className="panel">
          <EmptyState
            icon={<FolderKanban size={24} />}
            title="Noch keine Projekte"
            description="Lege das erste Projekt an, um Fortschritt und Verantwortliche sichtbar zu machen."
            action={<button type="button" className="btn btn-primary" onClick={() => setEditor({ project: null })}><Plus size={15} /> Projekt anlegen</button>}
          />
        </section>
      ) : (
        <div className="project-admin-grid">
          {projects.map((project) => (
            <article key={project.id} className="project-admin-card">
              <header>
                <div>
                  <strong>{project.name}</strong>
                  <Badge tone={projectStatusTones[project.status] ?? "neutral"}>
                    {projectStatusLabels[project.status] ?? project.status}
                  </Badge>
                </div>
                <div className="project-actions">
                  <button type="button" className="icon-button" onClick={() => setEditor({ project })} title="Projekt bearbeiten">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="icon-button danger" onClick={() => setDeleting(project)} title="Projekt löschen">
                    <Trash2 size={14} />
                  </button>
                </div>
              </header>
              {project.description && <p>{project.description}</p>}
              <ProgressBar value={project.progress} tone={project.status === "completed" ? "success" : "neutral"} />
              <footer>
                <span className="table-user">
                  <Avatar name={project.ownerName} src={project.ownerAvatar} size="xs" />
                  {project.ownerName}
                </span>
                <span>{project.progress}%</span>
                {project.link && (
                  <a href={project.link} target="_blank" rel="noreferrer" className="icon-button" aria-label="Projektlink öffnen">
                    <ExternalLink size={14} />
                  </a>
                )}
              </footer>
              <small className="project-created">Angelegt am {formatDate(project.createdAt)}</small>
            </article>
          ))}
        </div>
      )}

      {editor && (
        <ProjectForm
          open
          project={editor.project}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null);
            success(message);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Projekt löschen?"
        description={`„${deleting?.name ?? ""}“ und sein Fortschritt werden dauerhaft entfernt.`}
        confirmLabel="Projekt löschen"
        danger
        loading={deleteLoading}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
