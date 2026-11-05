const STORAGE_PREFIX = "intranet:background:";

/** Wird ausgelöst, wenn sich die lokale Darstellung geändert hat. */
export const BACKGROUND_EVENT = "intranet:background-changed";

/**
 * Manche älteren Server-Builds kennen die neuen Szenen noch nicht.
 * Damit die Auswahl trotzdem sofort funktioniert, wird sie lokal gespiegelt
 * und beim nächsten erfolgreichen Speichern wieder entfernt.
 */
export function readLocalBackground(userId: number | undefined): string | null {
  if (!userId) return null;
  try {
    return window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

export function writeLocalBackground(userId: number, value: string | null): void {
  try {
    const key = `${STORAGE_PREFIX}${userId}`;
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Privater Modus oder gesperrter Speicher: Die Auswahl gilt dann nur für diese Sitzung.
  }
  window.dispatchEvent(new CustomEvent(BACKGROUND_EVENT));
}
