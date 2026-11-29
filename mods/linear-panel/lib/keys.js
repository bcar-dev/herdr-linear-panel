// What a key press means
import { CopyWhat, KeyAction, Property } from "../enums.js";
import { required } from "./required.js";

/** What a keycap shows for a modifier: a Mac's sign, or the name other systems print for Command and Option */
export const Keycap = Object.freeze({ ALT: "Alt", COMMAND: "⌘", CTRL: "Ctrl", OPTION: "⌥", SHIFT: "⇧" });
/** @typedef {typeof Keycap[keyof typeof Keycap]} Keycap */

/** @param {KeyEvent} event */
export function typedKey(event) {
  return event.modifiers.shift ? event.key.toUpperCase() : event.key;
}

/**
 * Tells whether none of Control, Alt and the platform key is held: a plain letter, with Shift or not
 * @param {KeyEvent["modifiers"]} modifiers
 */
export function noChordModifier(modifiers) {
  return !modifiers.control && !modifiers.alt && !modifiers.platform;
}

/**
 * Tells whether the command key is down: Cmd on a Mac, Ctrl elsewhere
 * @param {KeyEvent["modifiers"]} modifiers
 * @param {boolean} mac
 */
export function commandDown(modifiers, mac) {
  return mac ? modifiers.platform : modifiers.control;
}

/**
 * Tells whether the command key is down without the other of Cmd and Ctrl. Shift and Alt may be down too
 * @param {KeyEvent["modifiers"]} modifiers
 * @param {boolean} mac
 */
function commandWithoutOther(modifiers, mac) {
  return mac ? modifiers.platform && !modifiers.control : modifiers.control && !modifiers.platform;
}

/**
 * The key is as `typedKey` names it, the caps as menus show it. This is the one place a property's shortcut is written
 * @type {{ page: Property, label: string, tooltip: string, key: string, caps: string[], icon: string }[]}
 */
export const PROPERTIES = [
  { page: Property.STATUS, label: "Status", tooltip: "Change status", key: "s", caps: ["S"], icon: "status" },
  { page: Property.PRIORITY, label: "Priority", tooltip: "Change priority", key: "p", caps: ["P"], icon: "priority-2" },
  { page: Property.ASSIGN, label: "Assignee", tooltip: "Change assignee", key: "a", caps: ["A"], icon: "assign" },
  { page: Property.ESTIMATE, label: "Estimate", tooltip: "Change estimate", key: "E", caps: [Keycap.SHIFT, "E"],
    icon: "estimate" },
  { page: Property.CYCLE, label: "Cycle", tooltip: "Change cycle", key: "C", caps: [Keycap.SHIFT, "C"], icon: "cycle" },
];

/** The issue page's shortcuts outside PROPERTIES. With `command`, the command key comes before `caps` */
export const PAGE_KEYS = Object.freeze({
  TEAM: { key: "m", shift: true, command: true, caps: [Keycap.SHIFT, "M"], tooltip: "Move to a different team" },
  LABELS: { key: "l", shift: false, command: false, caps: ["L"], tooltip: "Add labels" },
  DETAILS: { key: "d", shift: false, command: false, caps: ["D"], tooltip: "Show details" },
});
/** @typedef {typeof PAGE_KEYS[keyof typeof PAGE_KEYS]} PageShortcut */

/**
 * @param {KeyEvent} event
 * @param {boolean} mac
 * @return {PageShortcut | null}
 */
export function pageShortcut(event, mac) {
  const { modifiers } = event;
  return Object.values(PAGE_KEYS)
    .find((entry) => event.key.toLowerCase() === entry.key && Boolean(modifiers.shift) === entry.shift
      && !modifiers.alt && (entry.command ? commandDown(modifiers, mac) : noChordModifier(modifiers))) ?? null;
}
/** @type {Record<string, Property>} */
const PROPERTY_OF_KEY = Object.fromEntries(PROPERTIES.map(({ page, key }) => [key, page]));

/** @param {KeyEvent} event */
export function propertyOf(event) {
  return PROPERTY_OF_KEY[typedKey(event)];
}

/** @param {Property} page */
export function propertyKey(page) {
  const { key, caps } = propertyEntry(page);
  return { key, caps };
}

/** @param {Property} page */
export function propertyTooltip(page) {
  const { tooltip, caps } = propertyEntry(page);
  return { label: tooltip, caps };
}

/** @param {Property} page */
function propertyEntry(page) {
  return required(PROPERTIES.find((entry) => entry.page === page), `the property "${page}"`);
}

/**
 * Every copy shortcut needs the command key, which `caps` leave out: `chordCaps` adds it. `keys` lists each character
 * a keyboard may report for the key, as Shift or Option changes it
 * @type {CopyKey[]}
 */
const COPY_KEYS = [
  { what: CopyWhat.ID, keys: ["."], held: {}, caps: ["."] },
  { what: CopyWhat.URL, keys: [",", "<"], held: { shift: true }, caps: [Keycap.SHIFT, ","] },
  { what: CopyWhat.TITLE, keys: ["'", '"'], held: { shift: true }, caps: [Keycap.SHIFT, "'"] },
  { what: CopyWhat.LINK, keys: ["c"], held: {}, caps: ["C"] },
  { what: CopyWhat.MARKDOWN, keys: ["m", "µ"], held: { alt: true }, caps: [Keycap.OPTION, "M"] },
  { what: CopyWhat.EVERYTHING, keys: ["c", "ç"], held: { alt: true }, caps: [Keycap.OPTION, "C"] },
  { what: CopyWhat.BRANCH, keys: [".", ">"], held: { shift: true }, caps: [Keycap.SHIFT, "."] },
  { what: CopyWhat.DIFFS, keys: ["x", "≈"], held: { alt: true }, caps: [Keycap.OPTION, "X"] },
  { what: CopyWhat.PROMPT, keys: ["p", "π"], held: { alt: true }, caps: [Keycap.OPTION, "P"] },
];

/**
 * Returns the keycaps of a copy entry's shortcut, or null when it has none
 * @param {CopyWhat} what
 */
export function copyCaps(what) {
  return COPY_KEYS.find((entry) => entry.what === what)?.caps ?? null;
}

/**
 * @param {KeyEvent} event
 * @param {boolean} mac
 */
export function copyShortcut(event, mac) {
  const modifiers = event.modifiers;
  const key = event.key.toLowerCase();
  if (!commandWithoutOther(modifiers, mac)) return null;
  /** @param {CopyKey} entry */
  const held = ({ keys, held: want }) => keys.includes(key) && Boolean(want.shift) === Boolean(modifiers.shift) &&
    Boolean(want.alt) === Boolean(modifiers.alt);
  return COPY_KEYS.find(held)?.what ?? null;
}

/**
 * @param {KeyEvent} event
 * @param {{ mac: boolean, viewCount: number, hasTicked: boolean, hasHighlighted: boolean, canCopy: boolean }} state
 * @return {KeyAsk | null}
 */
export function panelKey(event, { mac, viewCount, hasTicked, hasHighlighted, canCopy }) {
  const modifiers = event.modifiers;
  const page = PROPERTY_OF_KEY[typedKey(event)];
  const nth = Number(event.key) - 1;
  const what = copyShortcut(event, mac);
  if (commandWithoutOther(modifiers, mac) && !modifiers.alt && !modifiers.shift && event.key === "k") {
    return { do: KeyAction.COMMANDS };
  }
  if (what && canCopy) return { do: KeyAction.COPY, what };
  if (!noChordModifier(modifiers)) return null;
  // Lowercase only: Shift+C changes the cycle
  if (typedKey(event) === "c") return { do: KeyAction.COMPOSE };
  if (event.key === "r") return { do: KeyAction.RELOAD };
  if (typedKey(event) === "V") return { do: KeyAction.DISPLAY };
  if (Number.isInteger(nth) && nth >= 0 && nth < viewCount) return { do: KeyAction.VIEW, nth };
  if (page && hasTicked) return { do: KeyAction.COMMANDS, page };
  if (page && hasHighlighted) return { do: KeyAction.CHOOSE, page };
  if (event.key === "i" && (hasTicked || hasHighlighted)) return { do: KeyAction.UNASSIGN };
  if (event.key.toLowerCase() === "x" && hasHighlighted) {
    return { do: KeyAction.TICK, extend: Boolean(modifiers.shift) };
  }
  if (event.key === "down" || event.key === "up") return { do: KeyAction.MOVE, by: event.key === "down" ? 1 : -1 };
  if (event.key === "enter" && hasHighlighted) return { do: KeyAction.OPEN };
  if (event.key === "escape" && hasTicked) return { do: KeyAction.UNTICK };
  return null;
}

/**
 * The characters each shortcut key can arrive as, by the key its keycap shows: Shift turns "," into "<", Option turns
 * "p" into "π". Only the copy shortcuts use Option, or Shift on punctuation, so they are the only source
 * @type {Record<string, string[]>}
 */
const SPELLINGS = {};
for (const { keys, caps } of COPY_KEYS) {
  const cap = required(caps.at(-1), "a copy shortcut's key").toLowerCase();
  SPELLINGS[cap] = [...new Set([...SPELLINGS[cap] ?? [], ...keys])];
}

/**
 * Tells whether the key a keycap shows is down. `cap` is a Keycap or a key; `held` is the modifiers down and the last
 * key pressed
 * @param {string} cap
 * @param {{ modifiers: KeyEvent["modifiers"], key: string | null }} held
 * @param {boolean} mac
 */
export function capHeld(cap, { modifiers, key }, mac) {
  if (cap === Keycap.COMMAND || cap === Keycap.CTRL) return commandDown(modifiers, mac);
  if (cap === Keycap.SHIFT) return modifiers.shift;
  if (cap === Keycap.OPTION || cap === Keycap.ALT) return modifiers.alt;
  const lower = cap.toLowerCase();
  return key !== null && (SPELLINGS[lower] ?? [lower]).includes(key.toLowerCase());
}
