// Opens the panel's popups where they belong: below or beside the control pressed or, for a key, where a click on its
// control would open them, else at the pointer
import { HEADER_HEIGHT_PX } from "../config.js";
import { Page } from "../enums.js";
import { openChoices, openCommands, openCommentMenu, openConfirmDelete, openDisplayOptions, openIssueMenu, openLabels,
  openTeamPicker } from "../popups.js";
import { composeIssue } from "../tracker.js";
import { zoom } from "../ui.js";
import { frequent } from "../lib/labels.js";
import { CONTROL_GAP_PX } from "../lib/placement.js";
import { changeable } from "../lib/teams.js";
import { compareText } from "../lib/text.js";
import { addLabelsId } from "./issue-page.js";
import { Space } from "../style.js";

const CORNER_OFFSET_X_PX = 8;
const CORNER_OFFSET_Y_PX = 4;
const PROPERTY_GAP_PX = Space.XXS;

/** Where a popup opens against the control pressed */
const Placement = Object.freeze({ BELOW: "below", RIGHT: "right", EITHER_SIDE: "either side" });
/** @typedef {typeof Placement[keyof typeof Placement]} Placement */

export class Openers {
  /**
   * @param {Pick<Panel, "agent" | "display" | "frame" | "handle" | "inListOrder" | "issuePage" | "loadLabels"
   *   | "pointer" | "pressedAt" | "pressedBounds" | "selection" | "store" | "ticked">} panel
   */
  constructor(panel) {
    this.panel = panel;
  }

  /** The signed-in user's teams, sorted by key */
  myTeamsSortedByKey() {
    return [...this.panel.store.myTeams].sort((first, second) => compareText(first.key, second.key));
  }

  compose() {
    const teams = this.myTeamsSortedByKey();
    const [only] = teams;
    if (only && teams.length === 1) {
      composeIssue(only);
    } else if (teams.length) { openTeamPicker(teams); }
  }

  displayOptions() {
    const { frame } = this.panel;
    const scale = zoom();
    const corner = frame && {
      x: frame.x + frame.width - CORNER_OFFSET_X_PX * scale,
      y: frame.y + (HEADER_HEIGHT_PX + CORNER_OFFSET_Y_PX) * scale,
    };
    openDisplayOptions(this.panel.display, corner && { point: corner, frame });
  }

  /** @param {Page} page */
  commands(page = Page.ACTIONS) {
    const { panel } = this;
    const targets = panel.ticked();
    const teams = panel.store.teamsOf(targets);
    if (!targets.length || !teams.length) return;
    if (page !== Page.ACTIONS && !changeable(teams).includes(page)) return;
    openCommands(targets, teams, page, panel.store.myId);
  }

  atPointer() {
    return { point: this.panel.pointer, frame: this.panel.frame };
  }

  /**
   * @param {Placement} placement
   * @param {Bounds} [bounds]
   * @return {Where}
   */
  placed(placement, bounds = this.panel.pressedBounds) {
    const { frame, pressedAt, pointer } = this.panel;
    if (!bounds) return { point: pressedAt ?? pointer, frame };
    switch (placement) {
      case Placement.BELOW: return { below: bounds, frame };
      case Placement.RIGHT: return { beside: bounds, frame, narrow: true };
      default: return { beside: bounds, frame, gap: CONTROL_GAP_PX };
    }
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   */
  chooseByKey(issue, page) {
    this.openChoicesFor(issue, page, this.atPointer(), { hideIssueChip: false });
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   * @param {Bounds} [bounds]
   */
  pick(issue, page, bounds = this.panel.pressedBounds) {
    this.openChoicesFor(issue, page, this.placed(Placement.BELOW, bounds), { hideIssueChip: true });
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   */
  pickBeside(issue, page) {
    this.openChoicesFor(issue, page, this.propertyWhere(), { hideIssueChip: true, anchor: `page-${page}` });
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   */
  pickByKey(issue, page) {
    const anchor = `page-${page}`;
    const bounds = this.panel.issuePage?.visibleBounds(anchor);
    if (!bounds) return this.openChoicesFor(issue, page, this.atPointer(), { hideIssueChip: false, anchor });
    this.openChoicesFor(issue, page, this.propertyWhere(bounds), { hideIssueChip: true, anchor });
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   * @param {Where} where
   * @param {{ hideIssueChip: boolean, anchor?: string }} options
   */
  openChoicesFor(issue, page, where, { hideIssueChip, anchor }) {
    const { panel } = this;
    const teams = panel.store.teamsOf([issue]);
    if (!changeable(teams).includes(page)) return;
    openChoices([issue], teams, page, panel.store.myId, where, { hideIssueChip, anchor });
  }

  /** @param {Issue} issue */
  pickTeam(issue) {
    this.pickTeamAt(issue, this.propertyWhere());
  }

  /** @param {Issue} issue */
  pickTeamByKey(issue) {
    const bounds = this.panel.issuePage?.visibleBounds("page-team");
    this.pickTeamAt(issue, bounds ? this.propertyWhere(bounds) : this.atPointer());
  }

  /**
   * @param {Issue} issue
   * @param {Where} where
   * @private
   */
  pickTeamAt(issue, where) {
    const teams = this.myTeamsSortedByKey();
    if (teams.length) openTeamPicker(teams, issue, where, "page-team");
  }

  /**
   * Where a picker of a property opens, from the page: with one column of properties, on the right of the longest line;
   * with several, under the line pressed, since the next column is on its right
   * @param {Bounds} [bounds]
   */
  propertyWhere(bounds = this.panel.pressedBounds) {
    const columns = this.panel.issuePage?.columns ?? 1;
    if (bounds && columns === 1) return this.placed(Placement.RIGHT, this.widenedToLongestLine(bounds));
    return { ...this.placed(Placement.BELOW, bounds), gap: PROPERTY_GAP_PX };
  }

  /**
   * A property line's bounds as wide as the longest line of the page's properties: a picker opened beside it then
   * starts past all of them, at one place whichever line was pressed
   * @param {Bounds} bounds
   */
  widenedToLongestLine(bounds) {
    return { ...bounds, width: Math.max(bounds.width, (this.panel.issuePage?.widestLinePx ?? 0) * zoom()) };
  }

  /**
   * @param {Issue} issue
   * @param {Point} point
   * @param {Bounds} [rowBounds]
   */
  openMenu(issue, point, rowBounds) {
    const { panel } = this;
    const { selection } = panel;
    panel.handle.focus();
    const isAmongTicked = selection.count() > 1 && selection.has(issue.id);
    const issues = isAmongTicked ? panel.inListOrder(panel.ticked()) : [issue];
    openIssueMenu(issues, panel.store.teamsOf(issues), panel.store.myId, { point, frame: panel.frame },
      panel.agent()?.name ?? null, rowBounds);
  }

  /** @param {PageComment} comment */
  commentMenu(comment) {
    const { panel } = this;
    const page = panel.issuePage;
    if (page) openCommentMenu(page.issue, comment, comment.user?.id === panel.store.myId, this.placed(Placement.BELOW));
  }

  /**
   * @param {import("./issue-page.js").IssuePage} page
   * @param {string} commentId
   */
  confirmDelete(page, commentId) {
    const comment = page.comments.posted.find((found) => found.id === commentId);
    if (comment) openConfirmDelete(page.issue, comment, this.panel.frame);
  }

  /**
   * Opens the popup of one of the issue's labels: for a label in a group, the group's labels, to change or remove it;
   * for any other, the label picker
   * @param {Issue} issue
   * @param {IssueLabel} label
   * @param {Context} context
   * @param {string} [anchor] the label's control, kept highlighted while its popup is open
   */
  chooseLabel(issue, label, context, anchor) {
    const { panel } = this;
    const offered = panel.store.labels.get(issue.team.id);
    if (!label.parent || !offered || !panel.pressedBounds) return this.chooseLabels(issue, context, anchor);
    openLabels(issue, offered, frequent([...panel.store.issuesById()
      .values()], offered), this.placed(Placement.EITHER_SIDE),
    { group: label.parent.id, anchor });
  }

  /**
   * @param {Issue} issue
   * @param {Context} context
   * @param {string} [anchor] the page's control pressed, kept highlighted while the picker is open
   */
  chooseLabels(issue, context, anchor) {
    this.chooseLabelsAt(issue, this.placed(Placement.EITHER_SIDE), context, anchor);
  }

  /**
   * @param {Issue} issue
   * @param {Context} context
   */
  chooseLabelsByKey(issue, context) {
    const anchor = addLabelsId(issue);
    const bounds = this.panel.issuePage?.visibleBounds(anchor);
    const where = bounds ? this.placed(Placement.EITHER_SIDE, bounds) : this.atPointer();
    this.chooseLabelsAt(issue, where, context, anchor);
  }

  /**
   * @param {Issue} issue
   * @param {Where} where
   * @param {Context} context
   * @param {string} [anchor]
   * @private
   */
  chooseLabelsAt(issue, where, context, anchor) {
    const { panel } = this;
    const offered = panel.store.labels.get(issue.team.id);
    if (!offered) {
      panel.loadLabels(issue.team.id, context);
      return;
    }
    openLabels(issue, offered, frequent([...panel.store.issuesById()
      .values()], offered), where, { anchor });
  }
}
