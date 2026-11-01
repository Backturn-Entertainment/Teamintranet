import { Ban, FolderKanban, Plane, Radio, ShieldAlert, UsersRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DashboardData } from "../../lib/types";

interface StatDefinition {
  key: keyof DashboardData["counts"];
  label: string;
  icon: LucideIcon;
  tone: string;
  hint: string;
}

const stats: StatDefinition[] = [
  { key: "members", label: "Teammitglieder", icon: UsersRound, tone: "violet", hint: "aktive Accounts" },
  { key: "online", label: "Jetzt online", icon: Radio, tone: "success", hint: "letzte 15 Minuten" },
  { key: "warnings", label: "Aktive Verwarnungen", icon: ShieldAlert, tone: "warning", hint: "offene Fälle" },
  { key: "bans", label: "Aktive Bans", icon: Ban, tone: "danger", hint: "gesperrte Accounts" },
  { key: "pendingVacations", label: "Urlaubsanträge", icon: Plane, tone: "info", hint: "warten auf Entscheidung" },
  { key: "activeProjects", label: "Aktive Projekte", icon: FolderKanban, tone: "lime", hint: "in Bearbeitung" }
];

/** Kompakte Kennzahlenleiste für den ersten Blick. */
export function StatsGrid({ counts }: { counts: DashboardData["counts"] }) {
  return (
    <section className="stats-grid" aria-label="Team-Kennzahlen">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <article key={stat.key} className={`stat-card stat-${stat.tone}`}>
            <span className="stat-icon"><Icon size={19} /></span>
            <div>
              <strong>{counts[stat.key]}</strong>
              <span className="stat-label">{stat.label}</span>
              <small>{stat.hint}</small>
            </div>
          </article>
        );
      })}
    </section>
  );
}
