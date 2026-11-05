export type DashboardWidgetId =
  | "stats"
  | "news"
  | "warnings"
  | "online"
  | "projects"
  | "absences"
  | "activity"
  | "navigator";

export interface DashboardWidgetLayout {
  id: DashboardWidgetId;
  /** Breite in Raster-Spalten (3 bis 12). */
  w: number;
  /** Mindesthöhe in Rasterzeilen (2 bis 8). */
  h: number;
  hidden: boolean;
}

export interface DashboardWidgetDefinition {
  id: DashboardWidgetId;
  label: string;
  description: string;
  defaultW: number;
  defaultH: number;
}

/** Das Raster hat zwölf Spalten; jede Zeile ist 56 Pixel hoch. */
export const DASHBOARD_COLUMNS = 12;
export const DASHBOARD_ROW_UNIT = 56;
export const DASHBOARD_GAP = 14;
const STORAGE_PREFIX = "intranet:dashboard:v1:";

export const DASHBOARD_WIDGETS: DashboardWidgetDefinition[] = [
  { id: "stats", label: "Kennzahlen", description: "Mitglieder, Online, offene Fälle", defaultW: 12, defaultH: 2 },
  { id: "news", label: "Neuigkeiten", description: "Das Wichtigste aus dem Team", defaultW: 8, defaultH: 6 },
  { id: "warnings", label: "Verwarnungen", description: "Entwicklung der letzten Monate", defaultW: 4, defaultH: 6 },
  { id: "online", label: "Team online", description: "Wer gerade aktiv ist", defaultW: 4, defaultH: 4 },
  { id: "projects", label: "Projekte", description: "Aktuelle Arbeit im Überblick", defaultW: 4, defaultH: 4 },
  { id: "absences", label: "Abwesenheiten", description: "Genehmigte Urlaube", defaultW: 4, defaultH: 4 },
  { id: "activity", label: "Letzte Aktivität", description: "Was zuletzt passiert ist", defaultW: 6, defaultH: 4 },
  { id: "navigator", label: "Navigator", description: "Direkt zu deinen Werkzeugen", defaultW: 6, defaultH: 4 }
];

export function widgetLabel(id: DashboardWidgetId): string {
  return DASHBOARD_WIDGETS.find((widget) => widget.id === id)?.label ?? id;
}

export function dashboardDefaults(): DashboardWidgetLayout[] {
  return DASHBOARD_WIDGETS.map((widget) => ({
    id: widget.id,
    w: widget.defaultW,
    h: widget.defaultH,
    hidden: false
  }));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Prüft gespeicherte Daten und ergänzt neue Bereiche mit ihren Standardwerten. */
export function normalizeDashboardLayout(value: unknown): DashboardWidgetLayout[] {
  const stored = Array.isArray(value) ? value : [];
  const layout: DashboardWidgetLayout[] = [];
  for (const entry of stored) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<DashboardWidgetLayout>;
    const definition = DASHBOARD_WIDGETS.find((widget) => widget.id === candidate.id);
    if (!definition || layout.some((widget) => widget.id === definition.id)) continue;
    layout.push({
      id: definition.id,
      w: clamp(Number(candidate.w) || definition.defaultW, 3, DASHBOARD_COLUMNS),
      h: clamp(Number(candidate.h) || definition.defaultH, 2, 8),
      hidden: Boolean(candidate.hidden)
    });
  }

  for (const definition of DASHBOARD_WIDGETS) {
    if (layout.some((widget) => widget.id === definition.id)) continue;
    layout.push({
      id: definition.id,
      w: definition.defaultW,
      h: definition.defaultH,
      hidden: false
    });
  }

  return layout;
}

/** Liest das persönliche Dashboard-Layout; ohne Eintrag gilt die Standardanordnung. */
export function readDashboardLayout(userId: number | undefined): DashboardWidgetLayout[] {
  if (!userId) return dashboardDefaults();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return dashboardDefaults();
    return normalizeDashboardLayout(JSON.parse(raw));
  } catch {
    return dashboardDefaults();
  }
}

export function writeDashboardLayout(userId: number, layout: DashboardWidgetLayout[]): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(layout));
  } catch {
    // Ohne Speicher gilt die Anordnung nur für diese Sitzung.
  }
}

export function clearDashboardLayout(userId: number): void {
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
  } catch {
    // Siehe writeDashboardLayout.
  }
}

/** Mindesthöhe eines Bereichs in Pixeln. */
export function widgetMinHeight(h: number): number {
  return h * DASHBOARD_ROW_UNIT + (h - 1) * DASHBOARD_GAP;
}
