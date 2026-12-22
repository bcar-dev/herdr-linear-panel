import { Completed, CopyWhat, Ordering, ViewKey } from "./enums.js";
import { copyKeyOf } from "./lib/keys.js";
import { required } from "./lib/required.js";

/**
 * The name of this mod's folder under Herdr's home. The addresses of the mod's files and overlays use it, so a renamed
 * folder needs this value renamed too.
 */
export const MOD = "linear-panel";
/** Herdr keeps the icons of its own window in this folder of its home. */
const HERDR_ICONS_FOLDER = "mods/workspace-chrome";
/**
 * The tracker publishes a logo for each background. The light file is for a dark theme, and the dark file is for a
 * light theme.
 */
const LogoFile = Object.freeze({ ON_DARK: "logo-light", ON_LIGHT: "logo-dark" });

/** @param {string} name */
export function icon(name) {
  return `mods/${MOD}/icons/${name}.svg`;
}
/** @param {string} name */
export function herdrIcon(name) {
  return `${HERDR_ICONS_FOLDER}/${name}.svg`;
}
/**
 * Returns the path of the tracker's logo for a dark or a light theme. The files are the logos that the tracker
 * publishes, as brand/README.md says.
 * @param {boolean} onDark
 */
export function logo(onDark) {
  return `mods/${MOD}/brand/${onDark ? LogoFile.ON_DARK : LogoFile.ON_LIGHT}.svg`;
}

export const MIN_BUSY_MS = 600;
/** How long the reload button shows its check, or its warning, once the panel has loaded. */
export const RELOAD_RESULT_MS = 700;
export const RELOAD_EVERY_MS = 60_000;
export const TOAST_MS = 1500;

/**
 * The height of the header. The row of pills and buttons that the list starts with has the same height, and the
 * display options open under that row.
 */
export const HEADER_HEIGHT_PX = 42;
export const MENU_RULE_HEIGHT_PX = 9;
export const PICK_MAX_ROWS = 16;
/** The columns of the issue page's properties. 1 makes a list, and 3 makes 2 rows of 3. lib/grid.js lays them out. */
export const PROPERTY_COLUMNS = 3;

/**
 * Each view's digit shortcut follows its place in this list, from "1". A new view also needs an alias of its key in
 * the issues query of queries.js, and a filter in lib/listing.js. The custom views of the settings follow this list.
 * @type {readonly { id: ViewKey, label: string, icon: string }[]}
 */
export const VIEWS = Object.freeze([
  { id: ViewKey.CYCLE, label: "Current cycle", icon: "view-cycle" },
  { id: ViewKey.ALL, label: "My issues", icon: "view-all" },
]);

/** @type {readonly NamedOption<Completed>[]} */
export const COMPLETED = Object.freeze([
  { id: Completed.ALL, label: "All" },
  { id: Completed.DAY, label: "Past day" },
  { id: Completed.WEEK, label: "Past week" },
  { id: Completed.MONTH, label: "Past month" },
  { id: Completed.CYCLE, label: "Current cycle" },
  { id: Completed.NONE, label: "None" },
]);
/** @type {readonly NamedOption<Ordering>[]} */
export const ORDERINGS = Object.freeze([
  { id: Ordering.PRIORITY, label: "Priority" },
  { id: Ordering.TITLE, label: "Title" },
  { id: Ordering.STATUS, label: "Status" },
]);

export const Priority = Object.freeze({ NONE: 0, URGENT: 1, HIGH: 2, MEDIUM: 3, LOW: 4 });
/** @typedef {typeof Priority[keyof typeof Priority]} Priority */

const NO_PRIORITY = Object.freeze({ id: Priority.NONE, label: "No priority", icon: "priority-0" });
/** @type {readonly { id: number, label: string, icon: string }[]} */
export const PRIORITIES = Object.freeze([
  NO_PRIORITY,
  { id: Priority.URGENT, label: "Urgent", icon: "priority-1" },
  { id: Priority.HIGH, label: "High", icon: "priority-2" },
  { id: Priority.MEDIUM, label: "Medium", icon: "priority-3" },
  { id: Priority.LOW, label: "Low", icon: "priority-4" },
]);

/** @param {number | null | undefined} priority */
export function priorityEntry(priority) {
  return PRIORITIES.find(({ id }) => id === priority) ?? NO_PRIORITY;
}

/**
 * The labels and toasts of each copy entry, for one issue and for several. `labelMany` is null when the entry is not
 * offered for several issues. Only the entries with a `pageLabel` show on an issue's page. Their shortcuts are in
 * lib/keys.js.
 * @type {readonly { what: CopyWhat, icon: string, label: string, labelMany: string | null, done: string,
 *   doneMany: string | null, pageLabel?: string }[]}
 */
const COPIES = Object.freeze([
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
    labelMany: "Copy git branch names",
    done: "Copied git branch name",
    doneMany: "Copied git branch names",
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
]);

/** @type {readonly CopyWhat[]} */
export const PAGE_COPY_ORDER = Object.freeze([CopyWhat.URL, CopyWhat.ID, CopyWhat.BRANCH, CopyWhat.PROMPT]);

export function pageCopies() {
  return PAGE_COPY_ORDER.map((what) => {
    const { icon: name, pageLabel } = required(COPIES.find((entry) => entry.what === what), "the copy entry", what);
    return { what, icon: name, label: required(pageLabel, "the page label of", what), shortcut: copyKeyOf(what) };
  });
}

/** @param {number} count */
export function copiesFor(count) {
  return COPIES.flatMap(({ what, icon: name, label, labelMany, done, doneMany }) => {
    const shownLabel = count === 1 ? label : labelMany;
    if (!shownLabel) return [];
    const toast = count === 1 ? done : required(doneMany, "the toast for several issues of", what);
    return [{ what, icon: name, label: shownLabel, done: toast, shortcut: copyKeyOf(what) }];
  });
}
