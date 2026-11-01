import { useEffect, useState } from "react";
import { Newspaper, Plus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { endpoints } from "../lib/endpoints";
import { errorMessage } from "../lib/api";
import type { NewsItem } from "../lib/types";
import { PageHeader } from "../components/ui/PageHeader";
import { NewsCard } from "../components/news/NewsCard";
import { NewsForm } from "../features/news/NewsForm";
import { EmptyState } from "../components/ui/EmptyState";
import { LoadingView } from "../components/ui/Spinner";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";

/** Übersicht aller Ankündigungen inklusive Redaktionsfunktionen. */
export function NewsPage() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [deleting, setDeleting] = useState<NewsItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const canManage = can("news.manage");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.news.list();
      setItems(response.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: NewsItem) => {
    setEditing(item);
    setFormOpen(true);
  };

  const handleSaved = (message: string) => {
    setFormOpen(false);
    success(message);
    load();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await endpoints.news.remove(deleting.id);
      success("Neuigkeit gelöscht.");
      setDeleting(null);
      load();
    } catch (deleteError) {
      toastError(errorMessage(deleteError));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Team-Newsroom"
        title="Neuigkeiten"
        description="Ankündigungen, Updates und alles, was das Team wissen sollte."
        actions={
          canManage && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Neuigkeit verfassen
            </button>
          )
        }
      />

      {loading && <LoadingView />}
      {!loading && error && <p className="form-alert" role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <section className="panel">
          <EmptyState
            icon={<Newspaper size={24} />}
            title="Noch keine Neuigkeiten"
            description={canManage ? "Veröffentliche den ersten Beitrag für dein Team." : "Hier erscheinen bald Neuigkeiten aus dem Team."}
            action={canManage ? <button type="button" className="btn btn-primary" onClick={openCreate}><Plus size={15} /> Neuigkeit verfassen</button> : undefined}
          />
        </section>
      )}

      {!loading && items.length > 0 && (
        <div className="news-page-list">
          {items.map((item) => (
            <NewsCard
              key={item.id}
              item={item}
              canManage={canManage}
              onEdit={openEdit}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      {formOpen && (
        <NewsForm
          open={formOpen}
          item={editing}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Neuigkeit löschen?"
        description={`„${deleting?.title ?? ""}“ wird dauerhaft entfernt.`}
        confirmLabel="Endgültig löschen"
        danger
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
