/**
 * The prefix of every entry. Its version goes up with any change to what is kept, so the panel never reads older
 * entries.
 */
const PREFIX = "cache.v1.";

/**
 * Returns the entry kept under `name`, else `fallback`. The panel keeps these entries in its storage between runs.
 * They hold unsent comment text and the tracker's data that rarely changes, such as a team's states, members and
 * cycles, a project's members and the labels. The panel's settings, such as a view or an ordering, go through
 * `readSetting` and `writeSetting`. Storage can be missing or full, so no function in this file throws.
 *
 * The check covers the entry's kind only. Beyond that, the entry is trusted to have the fallback's type, since its
 * name sets the shape it was kept in.
 * @template T
 * @param {string} name
 * @param {T} fallback The value to return when the entry is missing, corrupt, or of another kind than the fallback.
 *   The two kinds are list and record.
 * @return {T}
 */
export function readCache(name, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(`${PREFIX}${name}`) ?? "null");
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
 * Stores a setting. When storage is missing or full, the write fails and the next run starts from the default.
 * @param {string} name
 * @param {string} value
 */
export function writeSetting(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {
    /* Storage is missing or full, so the setting is lost. */
  }
}

/**
 * Stores an entry. When storage is missing or full, the write fails and the next run starts without the entry.
 * @param {string} name
 * @param {unknown} value
 */
export function writeCache(name, value) {
  try {
    localStorage.setItem(`${PREFIX}${name}`, JSON.stringify(value));
  } catch {
    /* Storage is missing or full, so the entry is lost. */
  }
}
