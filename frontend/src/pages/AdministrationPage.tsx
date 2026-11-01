import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { PageHeader } from "../components/ui/PageHeader";
import { Tabs } from "../components/ui/Tabs";
import { AccessDenied } from "../components/ui/AccessDenied";
import { RolesPanel } from "../features/admin/RolesPanel";
import { ProjectsPanel } from "../features/admin/ProjectsPanel";
import { UsersPanel } from "../features/admin/UsersPanel";
import { AuditPanel } from "../features/admin/AuditPanel";
import type { TabItem } from "../components/ui/Tabs";

/** Zentrale Verwaltung für Rollen, Projekte, Accounts und Protokoll. */
export function AdministrationPage() {
  const { can } = useAuth();
  const [selected, setSelected] = useState("roles");

  if (!can("admin.roles") && !can("admin.projects") && !can("admin.users") && !can("audit.view")) {
    return <AccessDenied />;
  }

  const tabs: TabItem[] = [];
  if (can("admin.roles")) tabs.push({ key: "roles", label: "Rollen" });
  if (can("admin.projects")) tabs.push({ key: "projects", label: "Projekte" });
  if (can("admin.users")) tabs.push({ key: "users", label: "Accounts" });
  if (can("audit.view")) tabs.push({ key: "audit", label: "Protokoll" });

  const active = tabs.some((tab) => tab.key === selected) ? selected : tabs[0].key;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Administration"
        title="Strukturen, die das Team tragen"
        description="Rollen und Rechte pflegen, Projekte steuern und Accounts sicher verwalten."
      />

      <section className="panel admin-shell">
        <Tabs items={tabs} active={active} onChange={setSelected} />
        <div className="admin-body">
          {active === "roles" && <RolesPanel />}
          {active === "projects" && <ProjectsPanel />}
          {active === "users" && <UsersPanel />}
          {active === "audit" && <AuditPanel />}
        </div>
      </section>
    </div>
  );
}
