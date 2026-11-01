import type { User } from "./types";

export function hasPermission(user: User | null, permission: string): boolean {
  if (!user) return false;
  return user.permissions.includes("*") || user.permissions.includes(permission);
}

export function hasAnyPermission(user: User | null, permissions: string[]): boolean {
  return permissions.some((permission) => hasPermission(user, permission));
}

export function canOpenTeam(user: User | null): boolean {
  return hasAnyPermission(user, [
    "team.ranks",
    "team.vacations",
    "team.vacations.manage",
    "team.cloud",
    "team.discord"
  ]);
}

export function canOpenAdministration(user: User | null): boolean {
  return hasAnyPermission(user, [
    "admin.roles",
    "admin.projects",
    "admin.users",
    "audit.view"
  ]);
}

export function canModerate(user: User | null): boolean {
  return hasPermission(user, "moderation.view");
}
