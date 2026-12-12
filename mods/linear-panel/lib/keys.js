import { CopyWhat, KeyAction, Property } from "../enums.js";
import { Icon } from "../icon-names.js";
import { required } from "./required.js";

/**
 * The text a keycap shows for a modifier. It is the Mac sign, or the name other systems print for Command and Option.
 */
export const Keycap = Object.freeze({
  ALT: "Alt", CLICK: "Click", COMMAND: "⌘", CTRL: "Ctrl", ESCAPE: "Esc", OPTION: "⌥", SHIFT: "⇧",
});
/** @typedef {typeof Keycap[keyof typeof Keycap]} Keycap */

/** Herdr names these keys in a key event's `key`. */
export const KeyName = Object.freeze({ DOWN: "down", ENTER: "enter", ESCAPE: "escape", UP: "up" });

/**
 * The list's letter shortcuts. `key` is the key in the form `panelKey` compares, and `caps` lists the keys a tooltip
 * shows. The Commands shortcut also needs the command key.
 */
export const LIST_KEYS = Object.freeze({
  COMMANDS: { key: "k", caps: ["K"] },
  COMPOSE: { key: "c", caps: ["C"] },
  DISPLAY: { key: "V", caps: [Keycap.SHIFT, "V"] },
  RELOAD: { key: "r", caps: ["R"] },
  TICK: { key: "x", caps: ["X"] },
  UNASSIGN: { key: "i", caps: ["I"] },
});

/** @param {KeyEvent} event */
export function typedKey(event) {
  return event.modifiers.shift ? event.key.toUpperCase() : event.key;
}

/**
 * Returns true when none of Control, Alt and the platform key is held. A plain letter passes, with or without Shift.
 * @param {KeyEvent["modifiers"]} modifiers
 */
export function noChordModifier(modifiers) {
  return !modifiers.control && !modifiers.alt && !modifiers.platform;
}

/**
 * Returns true when the command key is down. The command key is Command on a Mac and Control elsewhere.
 * @param {KeyEvent["modifiers"]} modifiers
 * @param {boolean} mac
 */
export function commandDown(modifiers, mac) {
  return mac ? modifiers.platform : modifiers.control;
}

/**
 * Returns true when the command key is down and the other of Command and Control is up. Shift and Alt may be down too.
 * @param {KeyEvent["modifiers"]} modifiers
 * @param {boolean} mac
 */
function commandWithoutOther(modifiers, mac) {
  return mac ? modifiers.platform && !modifiers.control : modifiers.control && !modifiers.platform;
}

/**
 * The shortcut of each property. `key` is the key as `typedKey` returns it, and `caps` are the keys as menus show them.
 * No other place in the code defines a property's shortcut.
 * @type {readonly { page: Property, label: string, tooltip: string, key: string, caps: string[], icon: string }[]}
 */
export const PROPERTIES = Object.freeze([
  { page: Property.STATUS, label: "Status", tooltip: "Change status", key: "s", caps: ["S"], icon: Icon.STATUS },
  {
    page: Property.PRIORITY, label: "Priority", tooltip: "Change priority", key: "p", caps: ["P"],
    icon: Icon.PRIORITY_HIGH,
  },
  { page: Property.ASSIGN, label: "Assignee", tooltip: "Change assignee", key: "a", caps: ["A"], icon: Icon.ASSIGN },
  {
    page: Property.ESTIMATE, label: "Estimate", tooltip: "Change estimate", key: "E", caps: [Keycap.SHIFT, "E"],
    icon: Icon.ESTIMATE,
  },
  {
    page: Property.CYCLE, label: "Cycle", tooltip: "Change cycle", key: "C", caps: [Keycap.SHIFT, "C"],
    icon: Icon.CYCLE,
  },
]);

/** The issue page's shortcuts other than those in PROPERTIES. With `command`, the command key comes before `caps`. */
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
/** @type {Lookup<Property>} */
const PROPERTY_OF_KEY = Object.freeze(Object.fromEntries(PROPERTIES.map(({ page, key }) => [key, page])));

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
 * The copy shortcuts. Every copy shortcut needs the command key. `caps` leave it out, and `chordCaps` adds it. `keys`
 * lists each character a keyboard may report for the key, since Shift or Option changes the character.
 * @type {readonly CopyKey[]}
 */
const COPY_KEYS = Object.freeze([
  { what: CopyWhat.ID, keys: ["."], held: {}, caps: ["."] },
  { what: CopyWhat.URL, keys: [",", "<"], held: { shift: true }, caps: [Keycap.SHIFT, ","] },
  { what: CopyWhat.TITLE, keys: ["'", '"'], held: { shift: true }, caps: [Keycap.SHIFT, "'"] },
  { what: CopyWhat.LINK, keys: ["c"], held: {}, caps: ["C"] },
  { what: CopyWhat.MARKDOWN, keys: ["m", "µ"], held: { alt: true }, caps: [Keycap.OPTION, "M"] },
  { what: CopyWhat.EVERYTHING, keys: ["c", "ç"], held: { alt: true }, caps: [Keycap.OPTION, "C"] },
  { what: CopyWhat.BRANCH, keys: [".", ">"], held: { shift: true }, caps: [Keycap.SHIFT, "."] },
  { what: CopyWhat.DIFFS, keys: ["x", "≈"], held: { alt: true }, caps: [Keycap.OPTION, "X"] },
  { what: CopyWhat.PROMPT, keys: ["p", "π"], held: { alt: true }, caps: [Keycap.OPTION, "P"] },
]);

/**
 * Returns the keycaps of a copy entry's shortcut. Every copy entry has one.
 * @param {CopyWhat} what
 */
export function copyCaps(what) {
  return required(COPY_KEYS.find((entry) => entry.what === what), `the copy shortcut of "${what}"`).caps;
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
 * Returns the action a key press in the panel triggers, or null when the key has none. Compose needs a lowercase "c",
 * since Shift with C changes the cycle.
 * @param {KeyEvent} event
 * @param {{ mac: boolean, viewCount: number, hasTicked: boolean, hasHighlighted: boolean, canCopy: boolean }} state
 * @return {KeyAsk | null}
 */
export function panelKey(event, { mac, viewCount, hasTicked, hasHighlighted, canCopy }) {
  const modifiers = event.modifiers;
  const page = PROPERTY_OF_KEY[typedKey(event)];
  const nth = Number(event.key) - 1;
  const what = copyShortcut(event, mac);
  const isCommandsChord = commandWithoutOther(modifiers, mac) && !modifiers.alt && !modifiers.shift;
  if (isCommandsChord && event.key === LIST_KEYS.COMMANDS.key) {
    return { do: KeyAction.COMMANDS };
  }
  if (what && canCopy) return { do: KeyAction.COPY, what };
  if (!noChordModifier(modifiers)) return null;
  if (typedKey(event) === LIST_KEYS.COMPOSE.key) return { do: KeyAction.COMPOSE };
  if (event.key === LIST_KEYS.RELOAD.key) return { do: KeyAction.RELOAD };
  if (typedKey(event) === LIST_KEYS.DISPLAY.key) return { do: KeyAction.DISPLAY };
  if (Number.isInteger(nth) && nth >= 0 && nth < viewCount) return { do: KeyAction.VIEW, nth };
  if (page && hasTicked) return { do: KeyAction.COMMANDS, page };
  if (page && hasHighlighted) return { do: KeyAction.CHOOSE, page };
  if (event.key === LIST_KEYS.UNASSIGN.key && (hasTicked || hasHighlighted)) return { do: KeyAction.UNASSIGN };
  if (event.key.toLowerCase() === LIST_KEYS.TICK.key && hasHighlighted) {
    return { do: KeyAction.TICK, extend: Boolean(modifiers.shift) };
  }
  if (event.key === KeyName.DOWN || event.key === KeyName.UP) {
    return { do: KeyAction.MOVE, by: event.key === KeyName.DOWN ? 1 : -1 };
  }
  if (event.key === KeyName.ENTER && hasHighlighted) return { do: KeyAction.OPEN };
  if (event.key === KeyName.ESCAPE && hasTicked) return { do: KeyAction.UNTICK };
  return null;
}

/**
 * Returns, for each key a keycap shows, the characters a keyboard may report for that key. For example, Shift turns ","
 * into "<" and Option turns "p" into "π". Only the copy shortcuts use Option, or Shift on punctuation, so COPY_KEYS is
 * the only source.
 */
function spellingsByCap() {
  /** @type {Record<string, string[]>} */
  const spellings = {};
  for (const { keys, caps } of COPY_KEYS) {
    const cap = required(caps.at(-1), "a copy shortcut's key").toLowerCase();
    spellings[cap] = [...new Set([...spellings[cap] ?? [], ...keys])];
  }
  return spellings;
}

/** @type {Lookup<string[]>} */
const SPELLINGS = Object.freeze(spellingsByCap());

/**
 * Returns true when the key a keycap shows is down. `cap` is a Keycap or a key. `held` holds the modifiers that are
 * down and the last key pressed.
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
