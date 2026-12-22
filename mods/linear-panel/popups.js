import { openOverlay } from "herdr";
import { MOD, PICK_MAX_ROWS, copiesFor } from "./config.js";
import { addOpenPopup, markPopupIssue, projectMembersOf } from "./channel.js";
import { PartName, Side } from "./enums.js";
import { AT_POINTER, OverlayFrame, OverlayKind } from "./herdr-names.js";
import { choiceRows } from "./lib/choices.js";
import { CONTROL_GAP_PX, EDGE_MARGIN_PX, SUBMENU_GAP_PX, fitWidth, listFit, place, sideOf } from "./lib/placement.js";
import { zoom } from "./focus.js";
import { breaksHeight, heightFor as choicesHeightFor, leadFor as choicesLeadFor } from "./parts/command-sizes.js";
import { heightFor as commentHeightFor } from "./parts/comment-menu.js";
import { placeholderFor, shownLabels } from "./lib/labels.js";
import { FRAME_CHROME_PX } from "./parts/menu.js";
import { chromeFor, copyHeightFor, listHeightFor, menuHeightFor } from "./parts/sizes.js";
import { heightFor as teamsHeightFor } from "./parts/team-picker.js";
import { Height } from "./style.js";

const COMMANDS_DIALOG_HEIGHT_PX = 380;
const COMMANDS_DIALOG_WIDTH_PX = 460;
const COMMENT_MENU_WIDTH_PX = 240;
const CONFIRM_DELETE_HEIGHT_PX = 150;
const CONFIRM_DELETE_WIDTH_PX = 400;
const COPY_MENU_BESIDE_LABEL_PX = 130;
const COPY_MENU_MAX_WIDTH_PX = 340;
const COPY_MENU_MIN_WIDTH_PX = 220;
const DISPLAY_HEIGHT_PX = 138;
const DISPLAY_WIDTH_PX = 280;
const ISSUE_MENU_WIDTH_PX = 228;
const LABELS_BESIDE_LABEL_PX = 80;
const LABELS_MAX_WIDTH_PX = 320;
const LABELS_MIN_WIDTH_PX = 120;
const NARROWEST_POPUP_PX = 190;
const PICK_BESIDE_LABEL_PX = 104;
const PICK_LEAST_ROWS = 6;
const PICK_MAX_WIDTH_PX = 300;
const PICK_MIN_WIDTH_PX = 208;
const START_PROMPT_HEIGHT_PX = 80;
const START_PROMPT_WIDTH_PX = 280;
const TEAM_PICKER_BESIDE_LABEL_PX = 96;
const TEAM_PICKER_ISSUE_BESIDE_LABEL_PX = 120;
const TEAM_PICKER_ISSUE_MAX_WIDTH_PX = 320;
const TEAM_PICKER_ISSUE_MIN_WIDTH_PX = 220;
const TEAM_PICKER_MAX_WIDTH_PX = 300;
const TEAM_PICKER_MIN_WIDTH_PX = 200;
const WORD_SEPARATOR = " ";

/**
 * Returns the widest a popup at `where` can be and stay inside the panel, in style pixels.
 * @param {Where | null | undefined} where
 */
function availableWidth(where) {
  if (!where?.frame) return Infinity;
  if (where.narrow && where.beside) {
    const rightOfEntry = where.frame.x + where.frame.width - where.beside.x - where.beside.width;
    return rightOfEntry / zoom() - SUBMENU_GAP_PX - EDGE_MARGIN_PX;
  }
  if (where.below || where.above) return where.frame.width / zoom() - 2 * EDGE_MARGIN_PX;
  return Infinity;
}

/**
 * Opens a popup at `where`, or at the pointer when `where` is missing.
 * @param {number} width
 * @param {number} height
 * @param {Where | null | undefined} where
 * @param {PopupProps} props
 */
function popup(width, height, where, props) {
  const fittedWidth = Math.max(Math.min(width, NARROWEST_POPUP_PX), Math.min(width, Math.floor(availableWidth(where))));
  const fittedWhere = where?.below && where.frame && sideOf(where.below, where.frame, height, zoom()) === Side.ABOVE
    ? { above: where.below, frame: where.frame, gap: where.gap } : where;
  return popupAt(fittedWidth, height, fittedWhere ? spot(fittedWhere, fittedWidth, height) : AT_POINTER, props);
}

/**
 * Returns where a popup of `width` by `height` style pixels opens at `where`. Beside an entry, without `narrow` or a
 * `lead`, the middle of the popup's first row is level with the middle of the entry. That row sits under the popup's
 * border and padding, and is as tall as the entry.
 * @param {Where} where
 * @param {number} width
 * @param {number} height
 */
function spot(where, width, height) {
  return place(
    where.beside && !where.narrow && where.lead === undefined
      ? { ...where, lead: FRAME_CHROME_PX / 2 * zoom() + where.beside.height / 2 } : where,
    width * zoom(), height * zoom());
}

/**
 * Opens a popup and adds it to the list of open popups at once. The popup's own copy of the mod adds it too, but that
 * copy starts a moment later, and until then the menu that opened the popup would count it as closed. main.js builds
 * the popup's part from `props`.
 * @param {number} width
 * @param {number} height
 * @param {Point | typeof AT_POINTER} at
 * @param {PopupProps} props
 */
function popupAt(width, height, at, props) {
  const overlay = openOverlay({
    mod: MOD, kind: OverlayKind.POPUP, frame: OverlayFrame.NONE, width, height, at, props,
  });
  addOpenPopup(overlay);
  return overlay;
}

/**
 * Highlights the issue's row while the popup is open. A page opened beside a menu has that menu as its `parent`, and
 * the menu keeps the row highlighted instead.
 * @param {Issue} issue
 * @param {string} overlay
 * @param {string} [parent]
 * @param {string} [anchor]
 */
function markPopupRow(issue, overlay, parent, anchor) {
  if (!parent) markPopupIssue(issue, overlay, anchor);
  return overlay;
}

/**
 * Opens the menu of the issues. The menu's props hold `origin`, the point where the menu opened, so a page opened by
 * its key takes the menu's place there.
 * @param {Issue[]} issues
 * @param {Team[]} teams
 * @param {string} myId
 * @param {Where} where
 * @param {string | null} agentName
 * @param {Bounds} [row] The row pressed, under which the Start prompt opens.
 * @param {OfferedLabels} [labels]
 */
export function openIssueMenu(issues, teams, myId, where, agentName, row, labels) {
  const height = menuHeightFor({ issues, teams, agentName, labels });
  const at = spot(where, ISSUE_MENU_WIDTH_PX, height);
  const origin = at === AT_POINTER ? undefined : at;
  const props = {
    part: PartName.ISSUE_MENU,
    issues,
    teams,
    myId,
    agentName,
    frame: where?.frame,
    origin,
    row,
    labels,
  };
  const overlay = popupAt(ISSUE_MENU_WIDTH_PX, height, at, props);
  const [only] = issues;
  return only && issues.length === 1 ? markPopupRow(only, overlay) : overlay;
}

/**
 * @param {Issue[]} issues
 * @param {Where} where
 * @param {string} parent
 */
export function openCopyMenu(issues, where, parent) {
  const entries = copiesFor(issues.length);
  const width = fitWidth(entries.map((entry) => entry.label), COPY_MENU_BESIDE_LABEL_PX, COPY_MENU_MIN_WIDTH_PX,
    COPY_MENU_MAX_WIDTH_PX);
  return popup(width, copyHeightFor({ issues }), where, { part: PartName.COPY_MENU, issues, parent });
}

/**
 * @param {Issue} issue
 * @param {Where} where
 * @param {string} agentName
 */
export function openStartPrompt(issue, where, agentName) {
  const width = where.below ? where.below.width / zoom() : START_PROMPT_WIDTH_PX;
  return markPopupRow(issue, popup(width, START_PROMPT_HEIGHT_PX, where, { part: PartName.START, issue, agentName }));
}

/**
 * Returns how many of `rowCount` rows fit in `room`, but at least PICK_LEAST_ROWS of them, or all of them when there
 * are fewer.
 * @param {number} room
 * @param {number} rowCount
 */
function rowsFitting(room, rowCount) {
  return Math.max(Math.min(PICK_LEAST_ROWS, rowCount), Math.min(rowCount, Math.floor(room / Height.MENU_ROW)));
}

/**
 * Opens a property's choices for the issues. The chip that names the issue is left out beside the issue menu, because
 * the menu names the issue. It is also left out when a control of the row or of the issue's page opened the choices,
 * because that control stays highlighted.
 * @param {Issue[]} targets
 * @param {Team[]} teams
 * @param {Property} page
 * @param {string} myId
 * @param {Where} where
 * @param {{ parent?: string, hideIssueChip?: boolean, anchor?: string }} options
 */
export function openChoices(targets, teams, page, myId, where,
  { parent, hideIssueChip = Boolean(parent), anchor } = {}) {
  const choices = choiceRows(page, { targets, teams, myId, projectMembers: projectMembersOf(targets) });
  const labels = choices.map((row) => [row.label, row.note].filter(Boolean).join(WORD_SEPARATOR));
  const breaksPx = breaksHeight(choices);
  const chrome = choicesHeightFor({ breaksPx, hideIssueChip, visible: 0 });
  const rowCount = labels.length;
  let visible = Math.min(rowCount, PICK_MAX_ROWS);
  if (where?.below && where.frame) {
    const { below: control, frame } = where;
    const scale = zoom();
    const room = {
      below: (frame.y + frame.height - control.y - control.height) / scale - CONTROL_GAP_PX,
      above: (control.y - frame.y) / scale - CONTROL_GAP_PX,
    };
    const fit = listFit(room, rowCount, Height.MENU_ROW, chrome, PICK_LEAST_ROWS);
    visible = fit.visible;
    if (fit.side === Side.ABOVE) where = { above: control, frame, gap: where.gap };
  } else if (where?.beside && where.frame) {
    const { beside, frame, narrow } = where;
    if (!narrow) where = { ...where, lead: choicesLeadFor({ hideIssueChip }) * zoom() };
    /**
     * The page is at most as tall as the panel, or with `narrow` as tall as the room under the entry. `place` moves
     * the page up to fit.
     */
    const room = narrow ? (frame.y + frame.height - beside.y) / zoom() - CONTROL_GAP_PX : frame.height / zoom();
    visible = rowsFitting(room - chrome, rowCount);
  } else if (where?.frame) {
    visible = rowsFitting(where.frame.height / zoom() - chrome, rowCount);
  }
  const height = choicesHeightFor({ breaksPx, hideIssueChip, visible });
  const width = fitWidth(labels, PICK_BESIDE_LABEL_PX, PICK_MIN_WIDTH_PX, PICK_MAX_WIDTH_PX);
  const overlay = popup(width, height, where, {
    part: PartName.COMMANDS,
    targets,
    teams,
    page,
    myId,
    asPopup: true,
    hideIssueChip,
    parent,
    visible,
  });
  const [only] = targets;
  return only && targets.length === 1 ? markPopupRow(only, overlay, parent, anchor) : overlay;
}

/**
 * @param {Issue[]} targets
 * @param {Team[]} teams
 * @param {Page} page
 * @param {string} myId
 */
export function openCommands(targets, teams, page, myId) {
  const props = { part: PartName.COMMANDS, targets, teams, page, myId };
  return dialog(COMMANDS_DIALOG_WIDTH_PX, COMMANDS_DIALOG_HEIGHT_PX, props);
}

/**
 * Opens the dialog that confirms a comment's deletion. Herdr puts a dialog in the middle of the window, so this one is
 * a popup in the middle of the panel, as wide as the panel allows. While `frame`, the panel's bounds, is unknown, it
 * opens as a dialog.
 * @param {Issue} issue
 * @param {PageComment} comment
 * @param {Bounds} [frame]
 */
export function openConfirmDelete(issue, comment, frame) {
  const props = { part: PartName.CONFIRM_DELETE, issue, comment };
  if (!frame) return dialog(CONFIRM_DELETE_WIDTH_PX, CONFIRM_DELETE_HEIGHT_PX, props);
  const scale = zoom();
  const width = Math.min(CONFIRM_DELETE_WIDTH_PX, frame.width / scale - 2 * EDGE_MARGIN_PX);
  const at = {
    x: frame.x + (frame.width - width * scale) / 2,
    y: frame.y + (frame.height - CONFIRM_DELETE_HEIGHT_PX * scale) / 2,
  };
  return popupAt(width, CONFIRM_DELETE_HEIGHT_PX, at, props);
}

/**
 * @param {number} width
 * @param {number} height
 * @param {PopupProps} props
 */
function dialog(width, height, props) {
  const overlay = openOverlay({ mod: MOD, kind: OverlayKind.DIALOG, frame: OverlayFrame.NONE, width, height, props });
  addOpenPopup(overlay);
  return overlay;
}

/**
 * @param {Display} display
 * @param {(Where & { point: Point }) | undefined} where
 */
export function openDisplayOptions(display, where) {
  /** @type {Where | undefined} */
  const at = where && { frame: where.frame, point: { x: where.point.x - DISPLAY_WIDTH_PX * zoom(), y: where.point.y } };
  return popup(DISPLAY_WIDTH_PX, DISPLAY_HEIGHT_PX, at, { part: PartName.DISPLAY, display });
}

/**
 * @param {Issue} issue
 * @param {AnyLabel[]} labels
 * @param {string[]} frequent
 * @param {Where} where
 * @param {{ group?: string, parent?: string, anchor?: string }} [options]
 */
export function openLabels(issue, labels, frequent, where, { group, parent, anchor } = {}) {
  const standalone = Boolean(group && !parent);
  const texts = shownLabels(labels, group).map((label) => label.name);
  if (!group || standalone) texts.push(placeholderFor(issue, labels, group));
  const width = fitWidth(texts, LABELS_BESIDE_LABEL_PX, LABELS_MIN_WIDTH_PX, LABELS_MAX_WIDTH_PX);
  const chrome = chromeFor({ group, standalone });
  /**
   * The height left for the picker's list. The picker is at most as tall as the panel. `place` moves the picker up to
   * fit.
   */
  const room = !where.frame ? PICK_MAX_ROWS * Height.MENU_ROW : where.frame.height / zoom() - chrome;
  const listHeight = listHeightFor({ issue, labels, frequent, group }, room);
  const overlay = popup(width, listHeight + chrome, where, {
    part: PartName.LABELS,
    issue,
    labels,
    frequent,
    group,
    parent,
    list: listHeight,
    standalone,
    frame: where.frame,
  });
  return markPopupRow(issue, overlay, parent, anchor);
}

/**
 * @param {Issue} issue
 * @param {PageComment} comment
 * @param {boolean} isMine
 * @param {Where} where
 */
export function openCommentMenu(issue, comment, isMine, where) {
  return popup(COMMENT_MENU_WIDTH_PX, commentHeightFor({ comment, isMine }), where,
    { part: PartName.COMMENT_MENU, issue, comment, isMine });
}

/**
 * @param {MyTeam[]} teams
 * @param {Issue} [issue]
 * @param {Where} [where]
 * @param {string} [anchor]
 */
export function openTeamPicker(teams, issue, where, anchor) {
  const names = teams.map((team) => team.name);
  const width = issue
    ? fitWidth(names, TEAM_PICKER_ISSUE_BESIDE_LABEL_PX, TEAM_PICKER_ISSUE_MIN_WIDTH_PX, TEAM_PICKER_ISSUE_MAX_WIDTH_PX)
    : fitWidth(names, TEAM_PICKER_BESIDE_LABEL_PX, TEAM_PICKER_MIN_WIDTH_PX, TEAM_PICKER_MAX_WIDTH_PX);
  const overlay = popup(width, teamsHeightFor({ teams, issue }), where ?? null, { part: PartName.TEAMS, teams, issue });
  return issue && anchor ? markPopupRow(issue, overlay, undefined, anchor) : overlay;
}
