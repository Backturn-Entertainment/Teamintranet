import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Newspaper, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { endpoints } from "../lib/endpoints";
import { errorMessage } from "../lib/api";
import { formatFullDate, greeting } from "../lib/format";
import type { DashboardData } from "../lib/types";
import { PageHeader } from "../components/ui/PageHeader";
import { StatsGrid } from "../components/dashboard/StatsGrid";
import { WarningsChart } from "../components/dashboard/WarningsChart";
import { Navigator } from "../components/dashboard/Navigator";
import { OnlineMembers } from "../components/dashboard/OnlineMembers";
import { UpcomingAbsences } from "../components/dashboard/UpcomingAbsences";
import { ProjectList } from "../components/dashboard/ProjectList";
import { ActivityFeed } from "../components/dashboard/ActivityFeed";
import { NewsCard } from "../components/news/NewsCard";
import { EmptyState } from "../components/ui/EmptyState";
import { LoadingView } from "../components/ui/Spinner";

/** Startseite mit Kennzahlen, News, Teamstatus und Schnellnavigation. */
export function DashboardPage() {
  const { user, setUnread, can } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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

  const firstName = user?.displayName.split(" ")[0] ?? "";

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={formatFullDate(new Date())}
        title={`${greeting()}, ${firstName}`}
        description="Hier siehst du, was im Team passiert und wo deine Unterstützung gefragt ist."
        actions={
          <Link to="/news" className="btn btn-secondary">
            <Newspaper size={16} /> Neuigkeiten
          </Link>
        }
      />

      {loading && <LoadingView label="Dashboard wird zusammengestellt…" />}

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
          <StatsGrid counts={data.counts} />

          <div className="dashboard-grid">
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

            <section className="panel">
              <header className="panel-heading">
                <div>
                  <h2>Verwarnungen</h2>
                  <p>Entwicklung der letzten Monate</p>
                </div>
              </header>
              <WarningsChart data={data.warningsByMonth} />
            </section>

            <section className="panel">
              <header className="panel-heading">
                <div>
                  <h2>Team online</h2>
                  <p>{data.counts.online} von {data.counts.members} aktiv</p>
                </div>
              </header>
              <OnlineMembers members={data.onlineMembers} />
            </section>

            <section className="panel">
              <header className="panel-heading">
                <div>
                  <h2>Projekte</h2>
                  <p>Aktuelle Arbeit im Überblick</p>
                </div>
              </header>
              <ProjectList projects={data.projects} />
            </section>

            <section className="panel">
              <header className="panel-heading">
                <div>
                  <h2>Abwesenheiten</h2>
                  <p>Genehmigte Urlaube</p>
                </div>
              </header>
              <UpcomingAbsences vacations={data.upcomingAbsences} />
            </section>

            <section className="panel dashboard-navigator">
              <header className="panel-heading">
                <div>
                  <h2>Navigator</h2>
                  <p>Direkt zu deinen Werkzeugen</p>
                </div>
              </header>
              <Navigator />
            </section>

            {can("audit.view") && data.recentActivity && (
              <section className="panel">
                <header className="panel-heading">
                  <div>
                    <h2>Letzte Aktivität</h2>
                    <p>Was zuletzt im Intranet passiert ist</p>
                  </div>
                </header>
                <ActivityFeed entries={data.recentActivity} />
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}
