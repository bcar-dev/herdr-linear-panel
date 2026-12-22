import { HEADER_HEIGHT_PX } from "../config.js";
import { Page } from "../enums.js";
import { openChoices, openCommands, openCommentMenu, openConfirmDelete, openDisplayOptions, openIssueMenu, openLabels,
  openTeamPicker } from "../popups.js";
import { composeIssue } from "../tracker.js";
import { zoom } from "../focus.js";
import { frequent } from "../lib/labels.js";
import { CONTROL_GAP_PX } from "../lib/placement.js";
import { required } from "../lib/required.js";
import { changeable } from "../lib/teams.js";
import { compareText } from "../lib/text.js";
import { PageLine, addLabelsId, lineId } from "./page-names.js";
import { Space } from "../style.js";

const CORNER_OFFSET_X_PX = 8;
const CORNER_OFFSET_Y_PX = 4;
const PROPERTY_GAP_PX = Space.XXS;
/** The name of the issue page in the error of a property's picker opened without it, which nothing does. */
const ISSUE_PAGE = "the issue page";

const Placement = Object.freeze({ BELOW: "below", RIGHT: "right", EITHER_SIDE: "either side" });
/** @typedef {typeof Placement[keyof typeof Placement]} Placement */

/**
 * Opens the panel's popups in their places. A popup opened by a press goes below or beside the pressed control. A popup
 * opened by a key goes where a click on the key's control would open it, or at the pointer when that control is not in
 * sight.
 */
export class Openers {
  /**
   * @param {Pick<Panel, "agent" | "display" | "frame" | "handle" | "inListOrder" | "issuePage" | "loadLabels"
   *   | "pointer" | "pressedAt" | "pressedBounds" | "selection" | "store" | "ticked">} panel
   */
  constructor(panel) {
    this.panel = panel;
  }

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
    this.openChoicesFor(issue, page, this.propertyWhere(), { hideIssueChip: true, anchor: lineId(page) });
  }

  /**
   * @param {Issue} issue
   * @param {Property} page
   */
  pickByKey(issue, page) {
    const anchor = lineId(page);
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
    const bounds = this.panel.issuePage?.visibleBounds(lineId(PageLine.TEAM));
    this.pickTeamAt(issue, bounds ? this.propertyWhere(bounds) : this.atPointer());
  }

  /**
   * @param {Issue} issue
   * @param {Where} where
   * @private
   */
  pickTeamAt(issue, where) {
    const teams = this.myTeamsSortedByKey();
    if (teams.length) openTeamPicker(teams, issue, where, lineId(PageLine.TEAM));
  }

  /**
   * Returns where a property's picker opens from the page. With one column of properties, it opens on the right of the
   * longest line. With several columns, it opens under the pressed line, because the next column is on that line's
   * right.
   * @param {Bounds} [bounds]
   */
  propertyWhere(bounds = this.panel.pressedBounds) {
    const { columns } = required(this.panel.issuePage, ISSUE_PAGE);
    if (bounds && columns === 1) return this.placed(Placement.RIGHT, this.widenedToLongestLine(bounds));
    return { ...this.placed(Placement.BELOW, bounds), gap: PROPERTY_GAP_PX };
  }

  /**
   * Returns a property line's bounds, widened to the longest property line of the page. A picker opened beside these
   * bounds then starts past all the lines, at the same place whichever line was pressed.
   * @param {Bounds} bounds
   */
  widenedToLongestLine(bounds) {
    const { widestLinePx } = required(this.panel.issuePage, ISSUE_PAGE);
    return { ...bounds, width: Math.max(bounds.width, widestLinePx * zoom()) };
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
      panel.agent()?.name ?? null, rowBounds, issues.length === 1 ? this.labelsFor(issue) : undefined);
  }

  /**
   * Returns the labels the issue's team offers, or undefined until they are loaded.
   * @param {Issue} issue
   * @return {OfferedLabels | undefined}
   */
  labelsFor(issue) {
    const { store } = this.panel;
    const offered = store.labels.get(issue.team.id);
    return offered && { offered, frequent: frequent([...store.issuesById().values()], offered) };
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
   * Opens the popup of one of the issue's labels. For a label in a group, the popup lists the group's labels, to
   * change or remove it. For any other label, the popup is the label picker.
   * @param {Issue} issue
   * @param {IssueLabel} label
   * @param {Context} context
   * @param {string} [anchor] The id of the label's control, which stays highlighted while its popup is open.
   */
  chooseLabel(issue, label, context, anchor) {
    const { panel } = this;
    const labels = this.labelsFor(issue);
    if (!label.parent || !labels || !panel.pressedBounds) return this.chooseLabels(issue, context, anchor);
    openLabels(issue, labels.offered, labels.frequent, this.placed(Placement.EITHER_SIDE),
      { group: label.parent.id, anchor });
  }

  /**
   * @param {Issue} issue
   * @param {Context} context
   * @param {string} [anchor] The id of the page's pressed control, which stays highlighted while the picker is open.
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
    const labels = this.labelsFor(issue);
    if (!labels) {
      this.panel.loadLabels(issue.team.id, context);
      return;
    }
    openLabels(issue, labels.offered, labels.frequent, where, { anchor });
  }
}
