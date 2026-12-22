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
 * The list's shortcuts. A Shortcut needs no other key than those it names, so Shift with "r" does not reload. Shift
 * may be up or down for Tick, because Shift extends the tick to a range.
 */
export const LIST_KEYS = Object.freeze({
  COMMANDS: { key: "k", command: true },
  COMPOSE: { key: "c" },
  DISPLAY: { key: "v", shift: true },
  RELOAD: { key: "r" },
  TICK: { key: "x", anyShift: true },
  UNASSIGN: { key: "i" },
});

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
 * Returns true when the key event is the shortcut. A keyboard may report a letter in either case while Shift is down,
 * so the key is compared in lowercase.
 * @param {KeyEvent} event
 * @param {Shortcut} shortcut
 * @param {boolean} mac
 */
export function matches(event, { key, spellings = [], shift = false, anyShift = false, alt = false, command = false },
  mac) {
  const { modifiers } = event;
  const typed = event.key.toLowerCase();
  const commandFits = command ? commandWithoutOther(modifiers, mac) : !modifiers.control && !modifiers.platform;
  return (typed === key || spellings.includes(typed)) && commandFits && Boolean(modifiers.alt) === alt
    && (anyShift || Boolean(modifiers.shift) === shift);
}

/**
 * Returns the keycap of the command key: Command on a Mac, Control elsewhere.
 * @param {boolean} mac
 */
export function commandCap(mac) {
  return mac ? Keycap.COMMAND : Keycap.CTRL;
}

/**
 * Returns the keycaps of a shortcut, as tooltips and menus show them: the command key, Option, Shift, then the key.
 * Off macOS, Option shows as Alt.
 * @param {Shortcut} shortcut
 * @param {boolean} mac
 */
export function capsOf({ key, shift, alt, command }, mac) {
  return [
    ...(command ? [commandCap(mac)] : []),
    ...(alt ? [mac ? Keycap.OPTION : Keycap.ALT] : []),
    ...(shift ? [Keycap.SHIFT] : []),
    key.toUpperCase(),
  ];
}

/**
 * The shortcut of each property, with its labels and icon. No other place in the code defines a property's shortcut.
 * @type {readonly (Shortcut & { page: Property, label: string, tooltip: string, icon: string })[]}
 */
export const PROPERTIES = Object.freeze([
  { page: Property.STATUS, label: "Status", tooltip: "Change status", key: "s", icon: Icon.STATUS },
  { page: Property.PRIORITY, label: "Priority", tooltip: "Change priority", key: "p", icon: Icon.PRIORITY_HIGH },
  { page: Property.ASSIGN, label: "Assignee", tooltip: "Change assignee", key: "a", icon: Icon.ASSIGN },
  {
    page: Property.ESTIMATE, label: "Estimate", tooltip: "Change estimate", key: "e", shift: true, icon: Icon.ESTIMATE,
  },
  { page: Property.CYCLE, label: "Cycle", tooltip: "Change cycle", key: "c", shift: true, icon: Icon.CYCLE },
]);

/** The issue page's shortcuts other than those in PROPERTIES, with their tooltips. The list takes LABELS too. */
export const PAGE_KEYS = Object.freeze({
  TEAM: { key: "m", shift: true, command: true, tooltip: "Move to a different team" },
  LABELS: { key: "l", tooltip: "Add labels" },
  DETAILS: { key: "d", tooltip: "Show details" },
});

/**
 * @param {KeyEvent} event
 * @param {boolean} mac
 */
export function pageShortcut(event, mac) {
  return Object.values(PAGE_KEYS).find((shortcut) => matches(event, shortcut, mac)) ?? null;
}

/**
 * Returns the property whose shortcut the key event is, or undefined.
 * @param {KeyEvent} event
 * @param {boolean} mac
 */
export function propertyOf(event, mac) {
  return PROPERTIES.find((entry) => matches(event, entry, mac))?.page;
}

/**
 * Returns a property's entry, which is its shortcut and holds its labels.
 * @param {Property} page
 */
export function propertyEntry(page) {
  return required(PROPERTIES.find((entry) => entry.page === page), "the property", page);
}

/**
 * The copy shortcuts. Every copy shortcut needs the command key. `spellings` lists the other characters a keyboard may
 * report for the key, since Shift or Option changes the character.
 * @type {readonly (Shortcut & { what: CopyWhat })[]}
 */
const COPY_KEYS = Object.freeze([
  { what: CopyWhat.ID, key: ".", command: true },
  { what: CopyWhat.URL, key: ",", spellings: ["<"], shift: true, command: true },
  { what: CopyWhat.TITLE, key: "'", spellings: ['"'], shift: true, command: true },
  { what: CopyWhat.LINK, key: "c", command: true },
  { what: CopyWhat.MARKDOWN, key: "m", spellings: ["µ"], alt: true, command: true },
  { what: CopyWhat.EVERYTHING, key: "c", spellings: ["ç"], alt: true, command: true },
  { what: CopyWhat.BRANCH, key: ".", spellings: [">"], shift: true, command: true },
  { what: CopyWhat.DIFFS, key: "x", spellings: ["≈"], alt: true, command: true },
  { what: CopyWhat.PROMPT, key: "p", spellings: ["π"], alt: true, command: true },
]);

/**
 * Returns the shortcut of a copy entry. Every copy entry has one.
 * @param {CopyWhat} what
 * @return {Shortcut}
 */
export function copyKeyOf(what) {
  return required(COPY_KEYS.find((entry) => entry.what === what), "the copy shortcut of", what);
}

/**
 * Returns what the key event copies, or null when it is no copy shortcut.
 * @param {KeyEvent} event
 * @param {boolean} mac
 */
export function copyShortcut(event, mac) {
  return COPY_KEYS.find((entry) => matches(event, entry, mac))?.what ?? null;
}

/**
 * Returns the action a key press in the panel triggers, or null when the key has none.
 * @param {KeyEvent} event
 * @param {{ mac: boolean, viewCount: number, hasTicked: boolean, hasHighlighted: boolean, canCopy: boolean }} state
 * @return {KeyAsk | null}
 */
export function panelKey(event, { mac, viewCount, hasTicked, hasHighlighted, canCopy }) {
  const is = (/** @type {Shortcut} */ shortcut) => matches(event, shortcut, mac);
  const page = propertyOf(event, mac);
  const what = copyShortcut(event, mac);
  const nth = Number(event.key) - 1;
  if (is(LIST_KEYS.COMMANDS)) return { do: KeyAction.COMMANDS };
  if (what && canCopy) return { do: KeyAction.COPY, what };
  if (is(LIST_KEYS.COMPOSE)) return { do: KeyAction.COMPOSE };
  if (is(LIST_KEYS.RELOAD)) return { do: KeyAction.RELOAD };
  if (is(LIST_KEYS.DISPLAY)) return { do: KeyAction.DISPLAY };
  if (page && hasTicked) return { do: KeyAction.COMMANDS, page };
  if (page && hasHighlighted) return { do: KeyAction.CHOOSE, page };
  if (is(PAGE_KEYS.LABELS) && (hasTicked || hasHighlighted)) return { do: KeyAction.LABELS };
  if (is(LIST_KEYS.UNASSIGN) && (hasTicked || hasHighlighted)) return { do: KeyAction.UNASSIGN };
  if (is(LIST_KEYS.TICK) && hasHighlighted) return { do: KeyAction.TICK, extend: Boolean(event.modifiers.shift) };
  if (!noChordModifier(event.modifiers)) return null;
  if (Number.isInteger(nth) && nth >= 0 && nth < viewCount) return { do: KeyAction.VIEW, nth };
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
  for (const { key, spellings: others = [] } of COPY_KEYS) {
    spellings[key] = [...new Set([...spellings[key] ?? [key], ...others])];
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
