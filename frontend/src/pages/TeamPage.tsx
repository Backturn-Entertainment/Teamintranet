import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { canOpenTeam } from "../lib/permissions";
import { PageHeader } from "../components/ui/PageHeader";
import { Tabs } from "../components/ui/Tabs";
import { AccessDenied } from "../components/ui/AccessDenied";
import { CloudPanel } from "../features/team/CloudPanel";
import { RanksPanel } from "../features/team/RanksPanel";
import { VacationsPanel } from "../features/team/VacationsPanel";
import { DiscordPanel } from "../features/team/DiscordPanel";
import type { TabItem } from "../components/ui/Tabs";

/** Teaminterner Bereich mit Cloud, Rängen, Urlaub und Discord. */
export function TeamPage() {
  const { user, can } = useAuth();
  const [selected, setSelected] = useState("cloud");

  if (!canOpenTeam(user)) return <AccessDenied />;

  const tabs: TabItem[] = [];
  if (can("team.cloud")) tabs.push({ key: "cloud", label: "Cloud" });
  if (can("team.ranks")) tabs.push({ key: "ranks", label: "Ränge" });
  if (can("team.vacations") || can("team.vacations.manage")) tabs.push({ key: "vacations", label: "Urlaub" });
  if (can("team.discord")) tabs.push({ key: "discord", label: "Discord" });
  if (tabs.length === 0) return <AccessDenied />;

  const active = tabs.some((tab) => tab.key === selected) ? selected : tabs[0].key;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Teamintern"
        title="Gemeinsam organisiert"
        description="Dateien teilen, Ränge pflegen, Urlaub planen und Discord verbinden."
      />

      <section className="panel admin-shell">
        <Tabs items={tabs} active={active} onChange={setSelected} />
        <div className="admin-body">
          {active === "cloud" && <CloudPanel />}
          {active === "ranks" && <RanksPanel />}
          {active === "vacations" && <VacationsPanel />}
          {active === "discord" && <DiscordPanel />}
        </div>
      </section>
    </div>
  );
}
