
export const ElementId = Object.freeze({
  ACTIONS: "actions",
  DISPLAY_OPTIONS: "display-options",
  FAILED: "failed",
  HOME: "home",
  ISLAND: "island",
  LIST: "issues",
  NEW_ISSUE: "new-issue",
  PANEL: "issues-panel",
  RELOAD: "reload",
  TOTAL: "total-view",
  UNTICK: "untick",
  VIEWS_DIVIDER: "views-divider",
});
/** The id of a view's button is this prefix followed by the view's key. */
export const VIEW_ID_PREFIX = "view-";
export const PanelText = Object.freeze({
  ACTIONS: "Actions",
  CLEAR_SELECTED: "Clear selected",
  CREATE_ISSUE: "Create new issue",
  DISPLAY_OPTIONS: "Show display options",
  LOADING: "Loading issues…",
  NO_ASSIGNED_ISSUES: "No assigned issues",
  NO_CYCLE_ISSUES: "No issues in the current cycle",
  NO_VIEW_ISSUES: "No issues in this view",
  OPEN_COMMANDS: "Open command menu",
  RELOAD: "Reload",
  SELECTED: "selected",
});
/** The word after the count of issues is singular for one issue and plural for any other count. */
export const IssueWord = Object.freeze({ ONE: "issue", MANY: "issues" });
/** This character separates the count of ticked issues from their points. */
export const POINTS_SEPARATOR = "·";
