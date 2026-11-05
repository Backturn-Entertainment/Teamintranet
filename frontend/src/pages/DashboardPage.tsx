import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  LayoutGrid,
  Newspaper,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { endpoints } from "../lib/endpoints";
import { errorMessage } from "../lib/api";
import { formatFullDate, greeting } from "../lib/format";
import type { DashboardData } from "../lib/types";
import {
  dashboardDefaults,
  readDashboardLayout,
  widgetLabel,
  writeDashboardLayout,
  clearDashboardLayout,
  type DashboardWidgetId,
  type DashboardWidgetLayout
} from "../lib/dashboardLayout";
import { PageHeader } from "../components/ui/PageHeader";
import { StatsGrid } from "../components/dashboard/StatsGrid";
import { WarningsChart } from "../components/dashboard/WarningsChart";
import { Navigator } from "../components/dashboard/Navigator";
import { OnlineMembers } from "../components/dashboard/OnlineMembers";
import { UpcomingAbsences } from "../components/dashboard/UpcomingAbsences";
import { ProjectList } from "../components/dashboard/ProjectList";
import { ActivityFeed } from "../components/dashboard/ActivityFeed";
import { DashboardWidget } from "../components/dashboard/DashboardWidget";
import { NewsCard } from "../components/news/NewsCard";
import { EmptyState } from "../components/ui/EmptyState";
import { DashboardSkeleton } from "../components/ui/Skeleton";

/** Startseite mit Kennzahlen, News, Teamstatus und einem persönlich anpassbaren Raster. */
export function DashboardPage() {
  const { user, setUnread, can } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState<DashboardWidgetLayout[]>(() => readDashboardLayout(user?.id));
  const [draggingId, setDraggingId] = useState<DashboardWidgetId | null>(null);
  const [dropId, setDropId] = useState<DashboardWidgetId | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLayout(readDashboardLayout(user?.id));
  }, [user?.id]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.dashboard();
      setData(response);
      setUnread(response.unreadNotifications);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const persist = (next: DashboardWidgetLayout[]) => {
    setLayout(next);
    if (user?.id) writeDashboardLayout(user.id, next);
  };

  const updateWidget = (id: DashboardWidgetId, patch: Partial<DashboardWidgetLayout>) => {
    persist(layout.map((widget) => (widget.id === id ? { ...widget, ...patch } : widget)));
  };

  const moveWidget = (dragId: DashboardWidgetId, overId: DashboardWidgetId) => {
    if (dragId === overId) return;
    const next = layout.filter((widget) => widget.id !== dragId);
    const overIndex = next.findIndex((widget) => widget.id === overId);
    const dragWidget = layout.find((widget) => widget.id === dragId);
    if (!dragWidget) return;
    next.splice(overIndex < 0 ? next.length : overIndex, 0, dragWidget);
    persist(next);
  };

  const resetLayout = () => {
    persist(dashboardDefaults());
    if (user?.id) clearDashboardLayout(user.id);
  };

  const firstName = user?.displayName.split(" ")[0] ?? "";
  const showActivity = can("audit.view");
  const visible = layout.filter(
    (widget) => !widget.hidden && (widget.id !== "activity" || showActivity)
  );
  const hidden = layout.filter((widget) => widget.hidden);

  const renderWidget = (id: DashboardWidgetId) => {
    if (!data) return null;
    switch (id) {
      case "stats":
        return <StatsGrid counts={data.counts} />;
      case "news":
        return (
          <section className="panel dashboard-main">
            <header className="panel-heading">
              <div>
                <h2>Neuigkeiten</h2>
                <p>Das Wichtigste aus dem Team</p>
              </div>
              <Link to="/news" className="text-button">
                Alle ansehen <ArrowRight size={14} />
              </Link>
            </header>
            {data.recentNews.length === 0 ? (
              <EmptyState
                icon={<Newspaper size={22} />}
                title="Noch keine Neuigkeiten"
                description="Sobald etwas Wichtiges ansteht, erscheint es hier."
              />
            ) : (
              <div className="news-list">
                {data.recentNews.map((item) => (
                  <NewsCard key={item.id} item={item} compact canManage={false} />
                ))}
              </div>
            )}
          </section>
        );
      case "warnings":
        return (
          <section className="panel">
            <header className="panel-heading">
              <div>
                <h2>Verwarnungen</h2>
                <p>Entwicklung der letzten Monate</p>
              </div>
            </header>
            <WarningsChart data={data.warningsByMonth} />
          </section>
        );
      case "online":
        return (
          <section className="panel">
            <header className="panel-heading">
              <div>
                <h2>Team online</h2>
                <p>{data.counts.online} von {data.counts.members} aktiv</p>
              </div>
            </header>
            <OnlineMembers members={data.onlineMembers} />
          </section>
        );
      case "projects":
        return (
          <section className="panel">
            <header className="panel-heading">
              <div>
                <h2>Projekte</h2>
                <p>Aktuelle Arbeit im Überblick</p>
              </div>
            </header>
            <ProjectList projects={data.projects} />
          </section>
        );
      case "absences":
        return (
          <section className="panel">
            <header className="panel-heading">
              <div>
                <h2>Abwesenheiten</h2>
                <p>Genehmigte Urlaube</p>
              </div>
            </header>
            <UpcomingAbsences vacations={data.upcomingAbsences} />
          </section>
        );
      case "activity":
        return (
          <section className="panel">
            <header className="panel-heading">
              <div>
                <h2>Letzte Aktivität</h2>
                <p>Was zuletzt im Intranet passiert ist</p>
              </div>
            </header>
            <ActivityFeed entries={data.recentActivity ?? []} />
          </section>
        );
      case "navigator":
        return (
          <section className="panel dashboard-navigator">
            <header className="panel-heading">
              <div>
                <h2>Navigator</h2>
                <p>Direkt zu deinen Werkzeugen</p>
              </div>
            </header>
            <Navigator />
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={formatFullDate(new Date())}
        title={`${greeting()}, ${firstName}`}
        description={
          editing
            ? "Ziehe am Griff, um Bereiche zu verschieben, und an der Ecke, um ihre Größe zu ändern."
            : "Hier siehst du, was im Team passiert und wo deine Unterstützung gefragt ist."
        }
        actions={
          editing ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={resetLayout}>
                <RotateCcw size={15} /> Zurücksetzen
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setEditing(false)}>
                <Check size={15} /> Fertig
              </button>
            </>
          ) : (
            <>
              <Link to="/news" className="btn btn-secondary">
                <Newspaper size={16} /> Neuigkeiten
              </Link>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
                <LayoutGrid size={15} /> Anpassen
              </button>
            </>
          )
        }
      />

      {loading && <DashboardSkeleton />}

      {!loading && error && (
        <section className="panel error-panel">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={load}>
            <RefreshCw size={15} /> Erneut versuchen
          </button>
        </section>
      )}

      {!loading && data && (
        <>
          <div ref={gridRef} className={`dashboard-board ${editing ? "is-editing" : ""}`}>
            {visible.map((widget) => (
              <DashboardWidget
                key={widget.id}
                layout={widget}
                label={widgetLabel(widget.id)}
                editing={editing}
                dragging={draggingId === widget.id}
                dropTarget={dropId === widget.id && draggingId !== widget.id}
                gridRef={gridRef}
                onDragStart={() => setDraggingId(widget.id)}
                onDragOver={() => setDropId(widget.id)}
                onDrop={() => {
                  if (draggingId) moveWidget(draggingId, widget.id);
                  setDraggingId(null);
                  setDropId(null);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropId(null);
                }}
                onHide={() => updateWidget(widget.id, { hidden: true })}
                onResize={(w, h) => updateWidget(widget.id, { w, h })}
              >
                {renderWidget(widget.id)}
              </DashboardWidget>
            ))}
          </div>

          {editing && hidden.length > 0 && (
            <section className="widget-tray">
              <header className="widget-tray-heading">
                <div>
                  <h2>Ausgeblendete Bereiche</h2>
                  <p>Blende sie jederzeit wieder ein.</p>
                </div>
              </header>
              <div className="widget-tray-list">
                {hidden.map((widget) => (
                  <button
                    key={widget.id}
                    type="button"
                    className="widget-tray-chip"
                    onClick={() => updateWidget(widget.id, { hidden: false })}
                  >
                    <Plus size={13} /> {widgetLabel(widget.id)}
                  </button>
                ))}
              </div>
            </section>
          )}

          {editing && (
            <p className="dashboard-edit-tip">
              <Sparkles size={13} /> Deine Anordnung wird automatisch auf diesem Gerät gespeichert.
            </p>
          )}
        </>
      )}
    </div>
  );
}
