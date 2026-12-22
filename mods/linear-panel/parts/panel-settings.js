import { COMPLETED, ORDERINGS } from "../config.js";
import { Completed, Ordering, Totals, ViewKey } from "../enums.js";
import { readSetting, writeSetting } from "../lib/cache.js";

const StoredBoolean = Object.freeze({ OFF: "0", ON: "1" });
/** @typedef {typeof StoredBoolean[keyof typeof StoredBoolean]} StoredBoolean */

/** The names the panel keeps the user's choices under between runs. */
const Setting = Object.freeze({
  COMPLETED: "completed", FOLDED: "folded", ORDER: "order", RECENCY: "recency", REVERSED: "reversed", TOTALS: "totals",
  VIEW: "view",
});
/** A list stored as JSON reads as this when the setting is missing. */
const NO_NAMES = "[]";

/**
 * Returns the stored setting when it is the id of one of the options.
 * @template {string} T
 * @param {string} name
 * @param {readonly { id: T }[]} options
 */
function stored(name, options) {
  return options.find(({ id }) => id === readSetting(name))?.id;
}

/** @param {string} name */
function storedNames(name) {
  try {
    const names = JSON.parse(readSetting(name) ?? NO_NAMES);
    return Array.isArray(names) ? names.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Returns the choices the user made in an earlier run: the view, the display, the totals and the folded groups.
 * @param {readonly { id: string }[]} views The views that the panel shows. A view that left them is not restored.
 */
export function savedChoices(views) {
  return {
    view: stored(Setting.VIEW, views) ?? ViewKey.CYCLE,
    display: {
      by: stored(Setting.ORDER, ORDERINGS) ?? Ordering.PRIORITY,
      reversed: readSetting(Setting.REVERSED) === StoredBoolean.ON,
      recency: readSetting(Setting.RECENCY) !== StoredBoolean.OFF,
      completed: stored(Setting.COMPLETED, COMPLETED) ?? Completed.WEEK,
    },
    totals: readSetting(Setting.TOTALS) === Totals.COUNT ? Totals.COUNT : Totals.POINTS,
    folded: new Set(storedNames(Setting.FOLDED)),
  };
}

/** @param {Display} display */
export function saveDisplay(display) {
  writeSetting(Setting.ORDER, display.by);
  writeSetting(Setting.REVERSED, display.reversed ? StoredBoolean.ON : StoredBoolean.OFF);
  writeSetting(Setting.RECENCY, display.recency ? StoredBoolean.ON : StoredBoolean.OFF);
  writeSetting(Setting.COMPLETED, display.completed);
}

/** @param {string} view */
export function saveView(view) {
  writeSetting(Setting.VIEW, view);
}

/** @param {Set<string>} folded */
export function saveFolded(folded) {
  writeSetting(Setting.FOLDED, JSON.stringify([...folded]));
}

/** @param {Totals} totals */
export function saveTotals(totals) {
  writeSetting(Setting.TOTALS, totals);
}
