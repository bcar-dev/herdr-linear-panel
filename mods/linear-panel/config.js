// The mod's name, its option lists, and the sizes and timings that several files share
import { Completed, CopyWhat, Ordering, ViewKey } from "./enums.js";
import { copyCaps } from "./lib/keys.js";
import { required } from "./lib/required.js";

/**
 * The name of this mod's folder under Herdr's home, which addresses its files and overlays: rename the folder with it
 */
export const MOD = "linear-panel";

/** @param {string} name */
export function icon(name) {
  return `mods/${MOD}/icons/${name}.svg`;
}
/** @param {string} name */
export function herdrIcon(name) {
  return `mods/workspace-chrome/${name}.svg`;
}
/**
 * The tracker's logo, as the tracker publishes it (brand/README.md)
 * @param {boolean} onDark
 */
export function logo(onDark) {
  return `mods/${MOD}/brand/logo-${onDark ? "light" : "dark"}.svg`;
}

export const MIN_SPIN_MS = 600;
export const RELOAD_EVERY_MS = 60_000;
export const TOAST_MS = 1500;

/** Also the height of the row of pills and buttons the list starts with: the display options open under it */
export const HEADER_HEIGHT_PX = 42;
export const MENU_RULE_HEIGHT_PX = 9;
export const PICK_MAX_ROWS = 16;
/** 1 is a list, 3 makes 2 rows of 3 (lib/grid.js) */
export const PROPERTY_COLUMNS = 3;

/**
 * Each view's digit shortcut follows its place here, from "1". A new view also needs an alias of its key in the issues
 * query (api.js) and a filter (lib/listing.js)
 * @type {{ id: ViewKey, label: string, icon: string }[]}
 */
export const VIEWS = [
  { id: ViewKey.CYCLE, label: "Current cycle", icon: "view-cycle" },
  { id: ViewKey.ALL, label: "My issues", icon: "view-all" },
];

/** @type {NamedOption<Completed>[]} */
export const COMPLETED = [
  { id: Completed.ALL, label: "All" },
  { id: Completed.DAY, label: "Past day" },
  { id: Completed.WEEK, label: "Past week" },
  { id: Completed.MONTH, label: "Past month" },
  { id: Completed.CYCLE, label: "Current cycle" },
  { id: Completed.NONE, label: "None" },
];
/** @type {NamedOption<Ordering>[]} */
export const ORDERINGS = [
  { id: Ordering.PRIORITY, label: "Priority" },
  { id: Ordering.TITLE, label: "Title" },
  { id: Ordering.STATUS, label: "Status" },
];

/** The tracker's priorities, by the number it stores */
export const Priority = Object.freeze({ NONE: 0, URGENT: 1, HIGH: 2, MEDIUM: 3, LOW: 4 });
/** @typedef {typeof Priority[keyof typeof Priority]} Priority */

const NO_PRIORITY = { id: Priority.NONE, label: "No priority", icon: "priority-0" };
/** @type {{ id: number, label: string, icon: string }[]} */
export const PRIORITIES = [
  NO_PRIORITY,
  { id: Priority.URGENT, label: "Urgent", icon: "priority-1" },
  { id: Priority.HIGH, label: "High", icon: "priority-2" },
  { id: Priority.MEDIUM, label: "Medium", icon: "priority-3" },
  { id: Priority.LOW, label: "Low", icon: "priority-4" },
];

/** @param {number | null | undefined} priority */
export function priorityEntry(priority) {
  return PRIORITIES.find(({ id }) => id === priority) ?? NO_PRIORITY;
}

/**
 * The labels and toasts for one issue and for several: `labelMany` is null when the entry is not offered for several.
 * Only the entries with a `pageLabel` show on an issue's page. Their shortcuts are in lib/keys.js
 * @type {{ what: CopyWhat, icon: string, label: string, labelMany: string | null, done: string,
 *   doneMany: string | null, pageLabel?: string }[]}
 */
const COPIES = [
  {
    what: CopyWhat.ID,
    icon: "copy-id",
    label: "Copy ID",
    labelMany: "Copy IDs",
    done: "Copied ID",
    doneMany: "Copied IDs",
    pageLabel: "Copy issue ID",
  },
  {
    what: CopyWhat.URL,
    icon: "copy-url",
    label: "Copy URL",
    labelMany: "Copy URLs",
    done: "Copied URL",
    doneMany: "Copied URLs",
    pageLabel: "Copy issue URL",
  },
  {
    what: CopyWhat.TITLE,
    icon: "copy-title",
    label: "Copy title",
    labelMany: "Copy titles",
    done: "Copied title",
    doneMany: "Copied titles",
  },
  {
    what: CopyWhat.LINK,
    icon: "copy-link",
    label: "Copy title as link",
    labelMany: "Copy titles as links",
    done: "Copied title as link",
    doneMany: "Copied titles as links",
  },
  {
    what: CopyWhat.MARKDOWN,
    icon: "copy-markdown",
    label: "Copy issue as Markdown",
    labelMany: "Copy issues as Markdown",
    done: "Copied issue as Markdown",
    doneMany: "Copied issues as Markdown",
  },
  {
    what: CopyWhat.EVERYTHING,
    icon: "copy-everything",
    label: "Copy everything as Markdown",
    labelMany: "Copy everything as Markdown",
    done: "Copied everything as Markdown",
    doneMany: "Copied everything as Markdown",
  },
  {
    what: CopyWhat.BRANCH,
    icon: "copy-branch",
    label: "Copy git branch name",
    labelMany: "Copy git branch name",
    done: "Copied git branch name",
    doneMany: "Copied git branch name",
    pageLabel: "Copy git branch name",
  },
  {
    what: CopyWhat.DIFFS,
    icon: "copy-diffs",
    label: "Copy diff links",
    labelMany: "Copy diff links",
    done: "Copied diff links",
    doneMany: "Copied diff links",
  },
  {
    what: CopyWhat.PROMPT,
    icon: "copy-prompt",
    label: "Copy as prompt",
    labelMany: null,
    done: "Copied as prompt",
    doneMany: null,
    pageLabel: "Copy as prompt",
  },
];

/** @type {CopyWhat[]} */
export const PAGE_COPY_ORDER = [CopyWhat.URL, CopyWhat.ID, CopyWhat.BRANCH, CopyWhat.PROMPT];

export function pageCopies() {
  return PAGE_COPY_ORDER.map((what) => {
    const { icon: name, pageLabel } = required(COPIES.find((entry) => entry.what === what), `the copy entry "${what}"`);
    return { what, icon: name, label: required(pageLabel, `the page label of "${what}"`), keys: copyCaps(what) };
  });
}

/** @param {number} count */
export function copiesFor(count) {
  return COPIES.flatMap(({ what, icon: name, label, labelMany, done, doneMany }) => {
    const shownLabel = count === 1 ? label : labelMany;
    if (!shownLabel) return [];
    const toast = count === 1 ? done : required(doneMany, `the toast of "${what}" for several issues`);
    return [{ what, icon: name, label: shownLabel, done: toast, keys: copyCaps(what) }];
  });
}
