export type ThemeId =
  | "graphite"
  | "autumn"
  | "winter"
  | "christmas"
  | "spring"
  | "summer"
  | "midnight"
  | "rain";

export type ThemeGroup = "season" | "mood";

/** Gespeicherter Wert: eine feste Szene oder die automatische Jahreszeit. */
export type ThemeSetting = ThemeId | "auto";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  group: ThemeGroup;
}

export interface SceneParticle {
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
  opacity: number;
}

export interface ChristmasLight {
  x: number;
  drop: number;
  delay: number;
}

/** Alle auswählbaren Hintergründe. Die Reihenfolge bestimmt die Anzeige. */
export const THEMES: ThemeDefinition[] = [
  { id: "autumn", name: "Herbst", description: "Warme Blätter über weiten Hügeln", group: "season" },
  { id: "winter", name: "Winter", description: "Frost, Schnee und stille Berge", group: "season" },
  { id: "christmas", name: "Weihnachten", description: "Tannengrün, Lichter und Schneefall", group: "season" },
  { id: "spring", name: "Frühling", description: "Zarte Blüten im Morgenlicht", group: "season" },
  { id: "summer", name: "Sommer", description: "Warme Dünen und klare Luft", group: "season" },
  { id: "midnight", name: "Mitternacht", description: "Sterne über ruhigen Bergen", group: "mood" },
  { id: "rain", name: "Regen", description: "Kühle Stadt im Nieselregen", group: "mood" },
  { id: "graphite", name: "Graphit", description: "Ruhiges Grau mit feinem Raster", group: "mood" }
];

const THEME_IDS = new Set<string>(THEMES.map((theme) => theme.id));

/** Alte Presets bleiben lesbar, werden aber auf die neue Auswahl abgebildet. */
const LEGACY_THEMES: Record<string, ThemeId> = {
  aurora: "graphite",
  forest: "spring",
  ember: "autumn",
  nebula: "midnight"
};

export function isThemeId(value: string): value is ThemeId {
  return THEME_IDS.has(value);
}

export function isThemeSetting(value: string): value is ThemeSetting {
  return value === "auto" || isThemeId(value);
}

/** Liefert die gespeicherte Einstellung (inklusive "auto") ohne sie aufzulösen. */
export function resolveThemeSetting(background: string): ThemeSetting {
  if (background === "auto") return "auto";
  if (isThemeId(background)) return background;
  return LEGACY_THEMES[background] ?? "graphite";
}

/** Löst eine Einstellung auf die tatsächlich sichtbare Szene auf. */
export function resolveTheme(background: string): ThemeId {
  const setting = resolveThemeSetting(background);
  return setting === "auto" ? seasonalTheme() : setting;
}

export function themeById(id: ThemeId): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

/** Wählt passend zum aktuellen Monat eine Jahreszeit. */
export function seasonalTheme(date = new Date()): ThemeId {
  const month = date.getMonth();
  if (month === 11) return "christmas";
  if (month <= 1) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "autumn";
}

type ParticleConfig = {
  count: number;
  size: [number, number];
  duration: [number, number];
  drift: number;
  opacity: [number, number];
  top: [number, number];
};

const PARTICLE_CONFIG: Record<ThemeId, ParticleConfig> = {
  graphite: { count: 20, size: [1, 2], duration: [9, 18], drift: 16, opacity: [0.16, 0.38], top: [8, 88] },
  autumn: { count: 18, size: [4, 8], duration: [11, 20], drift: 88, opacity: [0.24, 0.58], top: [0, 0] },
  winter: { count: 38, size: [1.5, 3.4], duration: [12, 25], drift: 34, opacity: [0.28, 0.72], top: [0, 0] },
  christmas: { count: 30, size: [1.5, 3.2], duration: [13, 26], drift: 28, opacity: [0.28, 0.68], top: [0, 0] },
  spring: { count: 22, size: [3, 6], duration: [13, 23], drift: 62, opacity: [0.2, 0.52], top: [0, 0] },
  summer: { count: 20, size: [1.5, 3.2], duration: [15, 29], drift: 46, opacity: [0.16, 0.42], top: [18, 92] },
  midnight: { count: 52, size: [1, 2.4], duration: [2.4, 6], drift: 0, opacity: [0.32, 0.92], top: [3, 66] },
  rain: { count: 56, size: [0.9, 1.7], duration: [0.7, 1.35], drift: 42, opacity: [0.16, 0.44], top: [0, 0] }
};

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function between(seed: number, range: [number, number], digits = 2): number {
  const value = range[0] + pseudoRandom(seed) * (range[1] - range[0]);
  return Number(value.toFixed(digits));
}

/** Erzeugt reproduzierbare Partikelpositionen für eine Szene. */
export function buildSceneParticles(theme: ThemeId): SceneParticle[] {
  const config = PARTICLE_CONFIG[theme];
  if (config.count === 0) return [];

  return Array.from({ length: config.count }, (_, index) => {
    const duration = between(index * 1.71 + 0.4, config.duration);
    return {
      left: between(index * 2.37 + 1.1, [1, 99], 3),
      top: between(index * 3.11 + 2.6, config.top, 3),
      size: between(index * 1.93 + 3.4, config.size),
      delay: -between(index * 2.71 + 4.2, [0, duration]),
      duration,
      drift: between(index * 3.41 + 5.7, [-config.drift, config.drift]),
      spin: between(index * 1.27 + 6.1, [-240, 240], 1),
      opacity: between(index * 2.09 + 7.3, config.opacity)
    };
  });
}

/** Dezente Lichterkette für den Weihnachts-Hintergrund. */
export const CHRISTMAS_LIGHTS: ChristmasLight[] = [
  { x: 7, drop: 58, delay: 0.2 },
  { x: 18, drop: 102, delay: 1.4 },
  { x: 30, drop: 70, delay: 2.1 },
  { x: 43, drop: 128, delay: 0.8 },
  { x: 56, drop: 82, delay: 2.8 },
  { x: 69, drop: 116, delay: 1.7 },
  { x: 81, drop: 64, delay: 3.2 },
  { x: 93, drop: 96, delay: 0.5 }
];
