import { useEffect, useState } from "react";
import {
  Download,
  FileArchive,
  FileImage,
  FileText,
  FolderOpen,
  Lock,
  Search,
  Trash2,
  Upload,
  Users
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatDateTime, formatFileSize } from "../../lib/format";
import type { CloudFile } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { CloudUploadForm } from "./CloudUploadForm";

function iconFor(file: CloudFile) {
  if (file.mime.startsWith("image/")) return FileImage;
  if (file.mime.includes("zip") || file.mime.includes("compressed") || file.mime.includes("tar")) return FileArchive;
  return FileText;
}

/** Team-Cloud mit Suche, Ordnern und Zugriffsschutz. */
export function CloudPanel() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [totalSize, setTotalSize] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleting, setDeleting] = useState<CloudFile | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.cloud.list();
      setFiles(response.items);
      setTotalSize(response.totalSize);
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
      await endpoints.cloud.remove(deleting.id);
      success("Datei gelöscht.");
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

  const folders = Array.from(new Set(files.map((file) => file.folder).filter(Boolean))).sort();
  const normalized = query.trim().toLowerCase();
  const filtered = files.filter((file) => {
    const matchesQuery = `${file.name} ${file.folder} ${file.ownerName}`.toLowerCase().includes(normalized);
    const matchesFolder =
      folderFilter === "all" ||
      (folderFilter === "none" ? file.folder === "" : file.folder === folderFilter);
    return matchesQuery && matchesFolder;
  });

  const canDelete = (file: CloudFile) =>
    user && (file.ownerId === user.id || user.permissions.includes("*"));

  return (
    <>
      <div className="panel-heading panel-heading-actions">
        <div>
          <h2>Team-Cloud</h2>
          <p>{files.length} Dateien · {formatFileSize(totalSize)} belegt</p>
        </div>
        <div className="heading-actions">
          <label className="search-input compact">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Dateien suchen…"
              aria-label="Cloud-Dateien durchsuchen"
            />
          </label>
          <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
            <Upload size={15} /> Hochladen
          </button>
        </div>
      </div>

      <div className="cloud-toolbar">
        <button
          type="button"
          className={`filter-chip ${folderFilter === "all" ? "is-active" : ""}`}
          onClick={() => setFolderFilter("all")}
        >
          Alle
        </button>
        <button
          type="button"
          className={`filter-chip ${folderFilter === "none" ? "is-active" : ""}`}
          onClick={() => setFolderFilter("none")}
        >
          Ohne Ordner
        </button>
        {folders.map((folder) => (
          <button
            key={folder}
            type="button"
            className={`filter-chip ${folderFilter === folder ? "is-active" : ""}`}
            onClick={() => setFolderFilter(folder)}
          >
            <FolderOpen size={13} /> {folder}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <section className="panel">
          <EmptyState
            icon={<FolderOpen size={24} />}
            title="Keine Dateien gefunden"
            description={files.length === 0 ? "Lade die erste Datei für dein Team hoch." : "Passe Suche oder Ordnerfilter an."}
            action={
              files.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
                  <Upload size={15} /> Datei hochladen
                </button>
              ) : undefined
            }
          />
        </section>
      ) : (
        <div className="table-wrap">
          <table className="data-table cloud-table">
            <thead>
              <tr>
                <th>Datei</th>
                <th>Ordner</th>
                <th>Größe</th>
                <th>Besitzer</th>
                <th>Sichtbarkeit</th>
                <th>Hochgeladen</th>
                <th aria-label="Aktionen" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((file) => {
                const Icon = iconFor(file);
                return (
                  <tr key={file.id}>
                    <td data-label="Datei">
                      <span className="file-cell">
                        <span className="file-icon"><Icon size={18} /></span>
                        <strong title={file.name}>{file.name}</strong>
                      </span>
                    </td>
                    <td data-label="Ordner">{file.folder ? <span className="code-chip">{file.folder}</span> : "–"}</td>
                    <td data-label="Größe">{formatFileSize(file.size)}</td>
                    <td data-label="Besitzer">
                      <span className="table-user">
                        <Avatar name={file.ownerName} src={file.ownerAvatar} size="xs" />
                        {file.ownerName}
                      </span>
                    </td>
                    <td data-label="Sichtbarkeit">
                      {file.visibility === "team" ? (
                        <Badge tone="info"><Users size={11} /> Team</Badge>
                      ) : (
                        <Badge tone="neutral"><Lock size={11} /> Privat</Badge>
                      )}
                    </td>
                    <td data-label="Hochgeladen">{formatDateTime(file.createdAt)}</td>
                    <td className="cell-actions">
                      <a className="icon-button" href={endpoints.cloud.downloadUrl(file.id)} title="Herunterladen">
                        <Download size={15} />
                      </a>
                      {canDelete(file) && (
                        <button type="button" className="icon-button danger" onClick={() => setDeleting(file)} title="Datei löschen">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {uploadOpen && (
        <CloudUploadForm
          open
          onClose={() => setUploadOpen(false)}
          onUploaded={(message) => {
            setUploadOpen(false);
            success(message);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Datei löschen?"
        description={`„${deleting?.name ?? ""}“ wird dauerhaft aus der Cloud entfernt.`}
        confirmLabel="Datei löschen"
        danger
        loading={deleteLoading}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
