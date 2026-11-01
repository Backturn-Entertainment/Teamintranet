import {
  LayoutDashboard,
  Newspaper,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasAnyPermission } from "./permissions";
import type { User } from "./types";

export interface NavigationItem {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
  permissions?: string[];
}

export interface NavigationSection {
  title: string;
  items: NavigationItem[];
}

export const navigationSections: NavigationSection[] = [
  {
    title: "Übersicht",
    items: [
      {
        label: "Dashboard",
        description: "Kennzahlen, Neuigkeiten und Schnellzugriff",
        to: "/",
        icon: LayoutDashboard
      },
      {
        label: "Neuigkeiten",
        description: "Ankündigungen und Updates aus dem Team",
        to: "/news",
        icon: Newspaper
      }
    ]
  },
  {
    title: "Zusammenarbeit",
    items: [
      {
        label: "Moderation",
        description: "Verwarnungen und Sperren verwalten",
        to: "/moderation",
        icon: ShieldCheck,
        permissions: ["moderation.view"]
      },
      {
        label: "Teamintern",
        description: "Cloud, Ränge, Urlaub und Discord",
        to: "/team",
        icon: UsersRound,
        permissions: [
          "team.ranks",
          "team.vacations",
          "team.vacations.manage",
          "team.cloud",
          "team.discord"
        ]
      }
    ]
  },
  {
    title: "Verwaltung",
    items: [
      {
        label: "Administration",
        description: "Rollen, Projekte, Accounts und Protokoll",
        to: "/admin",
        icon: SlidersHorizontal,
        permissions: ["admin.roles", "admin.projects", "admin.users", "audit.view"]
      },
      {
        label: "Einstellungen",
        description: "Profil, Sicherheit und Darstellung",
        to: "/settings",
        icon: Settings
      }
    ]
  }
];

export function visibleSections(user: User | null): NavigationSection[] {
  return navigationSections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.permissions || hasAnyPermission(user, item.permissions)
      )
    }))
    .filter((section) => section.items.length > 0);
}

export function pageTitle(pathname: string): string {
  const allItems = navigationSections.flatMap((section) => section.items);
  return allItems.find((item) => item.to === pathname)?.label ?? "Intranet";
}
