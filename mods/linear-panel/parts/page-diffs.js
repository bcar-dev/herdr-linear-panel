import { div, svg } from "gpui-kit";
import { icon } from "../config.js";
import { Side } from "../enums.js";
import { Icon } from "../icon-names.js";
import { openLink } from "../tracker.js";
import { mergeMark } from "../marks.js";
import { clipped, merges, standing } from "../lib/merges.js";
import { mergeCardOf } from "./merge-card.js";
import { ICON_PX } from "../style.js";
import { ElementId, IdPrefix, PageText } from "./page-names.js";
import { iconColumn } from "./page-look.js";
import { Heading } from "./page-properties.js";

const DIFF_TITLE_MAX_CHARS = 48;
const DIFFS_SHOWN = 3;

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
export function drawDiffs(page, theme, issue) {
  const linked = merges(issue);
  if (!linked.length) return [];
  const shown = page.diffsOpen ? linked : linked.slice(0, DIFFS_SHOWN);
  const more = linked.length > DIFFS_SHOWN ? [drawMoreDiffsLine(page, theme, linked.length - DIFFS_SHOWN)] : [];
  const lines = shown.map((merge) => drawDiffLine(page, theme, issue, merge));
  return [page.heading(theme, Heading.DIFFS), ...lines, ...more];
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 * @param {Merge} merge
 */
function drawDiffLine(page, theme, issue, merge) {
  const id = `${IdPrefix.MERGE}${merge.url}`;
  const isHovered = page.panel.hoveredControl === id;
  const line = page.panel.hints.on(page.pageLine(theme, id), "", {
    id,
    side: Side.RIGHT,
    body: (theme) => mergeCardOf(page.panel, issue, merge, theme),
    hover: (hovered, context) => {
      page.panel.hoverControl(id, hovered, context);
      if (hovered) page.panel.loadMergeDetails(issue, context);
    },
  });
  return page.panel.control(line, () => { openLink(merge.url); })
    .child(iconColumn(mergeMark(standing(merge), ICON_PX)))
    .child(div()
      .flex_1()
      .min_w(0)
      .truncate()
      .child(isHovered ? merge.title : clipped(merge.title, DIFF_TITLE_MAX_CHARS)));
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {number} hiddenCount
 */
function drawMoreDiffsLine(page, theme, hiddenCount) {
  const line = page.pageLine(theme, ElementId.MORE_DIFFS)
    .text_color(theme.muted);
  return page.panel.control(line, (context) => { page.diffsOpen = !page.diffsOpen; context.notify(); })
    .child(iconColumn(svg(icon(Icon.UNFOLD))
      .size(ICON_PX)))
    .child(page.diffsOpen ? PageText.SHOW_LESS : `Show ${hiddenCount} more`);
}
