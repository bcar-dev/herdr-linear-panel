/**
 * The changes that the tracker applies to a comment. The mod stores, sends and compares the values of every set in this
 * file, so a value must never change.
 */
export const CommentChange = Object.freeze({
  DELETE: "delete", EDIT: "edit", RESOLVE: "resolve", UNRESOLVE: "unresolve",
});
/** @typedef {typeof CommentChange[keyof typeof CommentChange]} CommentChange */

/** The actions that a comment's menu requests from the issue page itself, besides a `CommentChange` for the tracker. */
export const CommentAction = Object.freeze({ CONFIRM_DELETE: "confirm-delete", START_EDIT: "start-edit" });
/** @typedef {typeof CommentAction[keyof typeof CommentAction]} CommentAction */

export const Completed = Object.freeze({
  ALL: "all", CYCLE: "cycle", DAY: "day", MONTH: "month", NONE: "none", WEEK: "week",
});
/** @typedef {typeof Completed[keyof typeof Completed]} Completed */

export const CopyWhat = Object.freeze({
  BRANCH: "branch", DIFFS: "diffs", EVERYTHING: "everything", ID: "id", LINK: "link", MARKDOWN: "markdown",
  PROMPT: "prompt", TITLE: "title", URL: "url",
});
/** @typedef {typeof CopyWhat[keyof typeof CopyWhat]} CopyWhat */

export const EstimateScale = Object.freeze({
  EXPONENTIAL: "exponential", FIBONACCI: "fibonacci", LINEAR: "linear", NOT_USED: "notUsed", T_SHIRT: "tShirt",
});
/** @typedef {typeof EstimateScale[keyof typeof EstimateScale]} EstimateScale */

export const KeyAction = Object.freeze({
  CHOOSE: "choose", COMMANDS: "commands", COMPOSE: "compose", COPY: "copy", DISPLAY: "display", LABELS: "labels",
  MOVE: "move", OPEN: "open", RELOAD: "reload", TICK: "tick", UNASSIGN: "unassign", UNTICK: "untick", VIEW: "view",
});
/** @typedef {typeof KeyAction[keyof typeof KeyAction]} KeyAction */

export const Mark = Object.freeze({ ALL: "all", SOME: "some" });
/** @typedef {typeof Mark[keyof typeof Mark]} Mark */

export const Ordering = Object.freeze({ PRIORITY: "priority", STATUS: "status", TITLE: "title" });
/** @typedef {typeof Ordering[keyof typeof Ordering]} Ordering */

export const Platform = Object.freeze({ LINUX: "linux", MAC: "macos", WINDOWS: "windows" });
/** @typedef {typeof Platform[keyof typeof Platform]} Platform */

export const Property = Object.freeze({
  ASSIGN: "assign", CYCLE: "cycle", ESTIMATE: "estimate", PRIORITY: "priority", STATUS: "status",
});
/** @typedef {typeof Property[keyof typeof Property]} Property */

export const Page = Object.freeze({ ...Property, ACTIONS: "actions" });
/** @typedef {typeof Page[keyof typeof Page]} Page */

/** The parts that a copy of the mod shows, by the `part` of its props, which main.js reads. The panel has no `part`. */
export const PartName = Object.freeze({
  BUTTON: "button", COMMANDS: "commands", COMMENT_MENU: "comment-menu", CONFIRM_DELETE: "confirm-delete",
  COPY_MENU: "copy-menu", DISPLAY: "display", ISSUE_MENU: "issue-menu", LABELS: "labels", START: "start",
  TEAMS: "teams",
});
/** @typedef {typeof PartName[keyof typeof PartName]} PartName */

/**
 * The phases of the reload button's look. At rest, the button shows a ring with the arrows. While the panel loads or
 * saves a change, the ring and the arrows take the accent color, and a halo around the ring fades in and out. The
 * arrows do not turn, because turning arrows look laggy. Then a check shows for a moment, or a warning when the load
 * failed, before the arrows come back. The loader holds the phase, and reload-look.js draws it.
 */
export const ReloadPhase = Object.freeze({ BUSY: "busy", DONE: "done", FAILED: "failed", IDLE: "idle" });
/** @typedef {typeof ReloadPhase[keyof typeof ReloadPhase]} ReloadPhase */

export const RequestKind = Object.freeze({
  CLIPBOARD: "clipboard", COMMENT: "comment", COMPOSE: "compose", COPY: "copy", DISPLAY: "display", OPEN: "open",
  START: "start", STATUS: "status", UPDATE: "update",
});
/** @typedef {typeof RequestKind[keyof typeof RequestKind]} RequestKind */

export const Side = Object.freeze({ ABOVE: "above", BELOW: "below", RIGHT: "right" });
/** @typedef {typeof Side[keyof typeof Side]} Side */

export const SourceType = Object.freeze({ GITHUB: "github", GITLAB: "gitlab" });
/** @typedef {typeof SourceType[keyof typeof SourceType]} SourceType */

export const StateType = Object.freeze({
  BACKLOG: "backlog", CANCELED: "canceled", COMPLETED: "completed", DUPLICATE: "duplicate", STARTED: "started",
  TRIAGE: "triage", UNSTARTED: "unstarted",
});
/** @typedef {typeof StateType[keyof typeof StateType]} StateType */

/** What every group's figure shows: its issue count or its estimate points. */
export const Totals = Object.freeze({ COUNT: "count", POINTS: "points" });
/** @typedef {typeof Totals[keyof typeof Totals]} Totals */

export const ViewKey = Object.freeze({ ALL: "all", CYCLE: "cycle" });
/** @typedef {typeof ViewKey[keyof typeof ViewKey]} ViewKey */
