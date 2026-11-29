// What the panel keeps in its storage between runs: its settings (a view, an ordering), unsent comment text, and the
// tracker's data that hardly ever changes (a team's states, members and cycles, a project's members, the labels).
// Storage can be missing or full, so nothing here throws

/** Bumped with any change to what is kept: older entries are never read */
const PREFIX = "cache.v1.";

/**
 * @param {string} name
 * @param {unknown} [fallback] returned when the entry is missing, corrupt, or not of the fallback's kind (list or
 *   record)
 * @return {any}
 */
export function readCache(name, fallback = null) {
  try {
    const value = JSON.parse(localStorage.getItem(`${PREFIX}${name}`) ?? "null");
    if (fallback === null) return value;
    return value !== null && typeof value === "object" && Array.isArray(value) === Array.isArray(fallback)
      ? value : fallback;
  } catch {
    return fallback;
  }
}

/** @param {string} name */
export function readSetting(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

/**
 * @param {string} name
 * @param {string} value
 */
export function writeSetting(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Storage refused the setting, so the next run starts from the default
  }
}

/**
 * @param {string} name
 * @param {unknown} value
 */
export function writeCache(name, value) {
  try {
    localStorage.setItem(`${PREFIX}${name}`, JSON.stringify(value));
  } catch {
    // Storage refused the entry, so the next run starts without it
  }
}
