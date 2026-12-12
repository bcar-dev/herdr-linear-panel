import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { zoom } from "../focus.js";
import { priorityMark } from "../marks.js";
import { isFinished } from "../lib/listing.js";
import { Radius, Space, Text } from "../style.js";

/** @typedef {import("./issue-list.js").ListPanel} ListPanel */

export const CARRIED_OPACITY = 0.5;
const GHOST_MAX_WIDTH_PX = 320;
const GHOST_OFFSET_X_PX = 14;
const GHOST_OFFSET_Y_PX = 10;

/**
 * Draws the carried issue beside the pointer, so the group under the pointer still receives the release.
 * @param {ListPanel} panel
 * @param {Theme} theme
 */
export function carriedIssue(panel, theme) {
  const { selection } = panel;
  /** The drag sets both while the user carries an issue, and the panel draws the carried issue only then. */
  const pressed = /** @type {string} */ (panel.drag.pressed);
  const ghost = /** @type {Point} */ (panel.drag.ghost);
  const issue = panel.store.issuesById()
    .get(pressed);
  if (!issue) return div();
  const others = selection.has(pressed) ? selection.count() - 1 : 0;
  /** The pointer's position is in window pixels, so dividing it by the zoom gives style pixels. */
  const scale = zoom();
  return h_flex()
    .absolute()
    .left(ghost.x / scale + GHOST_OFFSET_X_PX)
    .top(ghost.y / scale + GHOST_OFFSET_Y_PX)
    .h(30)
    .max_w(GHOST_MAX_WIDTH_PX)
    .px(9)
    .gap(Space.M)
    .items_center()
    .rounded(Radius.CARD)
    .bg(theme.popover)
    .border_1()
    .border_color(theme.accent)
    .shadow_md()
    .text_size(Text.BODY)
    .child(priorityMark(theme, issue.priority, isFinished(issue)))
    .child(div()
      .flex_none()
      .text_size(Text.CAPTION)
      .text_color(theme.dim)
      .child(issue.identifier))
    .child(div()
      .min_w(0)
      .truncate()
      .child(issue.title))
    .when(others > 0, (element) => element.child(div()
      .flex_none()
      .px(5)
      .rounded(Radius.CARD)
      .bg(theme.accent)
      .text_size(Text.CAPTION)
      .text_color(theme.accent_foreground)
      .child(`+${others}`)));
}
