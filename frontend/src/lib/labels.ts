import type { BadgeTone } from "../components/ui/Badge";

export const projectStatusLabels: Record<string, string> = {
  active: "Aktiv",
  paused: "Pausiert",
  completed: "Abgeschlossen",
  archived: "Archiviert"
};

export const projectStatusTones: Record<string, BadgeTone> = {
  active: "success",
  paused: "warning",
  completed: "info",
  archived: "neutral"
};

export const severityLabels: Record<string, string> = {
  low: "Leicht",
  medium: "Mittel",
  high: "Schwer"
};

export const severityTones: Record<string, BadgeTone> = {
  low: "info",
  medium: "warning",
  high: "danger"
};

export const vacationStatusLabels: Record<string, string> = {
  pending: "Offen",
  approved: "Genehmigt",
  rejected: "Abgelehnt"
};

export const vacationStatusTones: Record<string, BadgeTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger"
};
