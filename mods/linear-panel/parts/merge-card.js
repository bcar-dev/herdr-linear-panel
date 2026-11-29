// The tooltip of an issue's merge requests: a card on one, or a block for each of several. Drawing only: what they
// changed and who reviewed them comes from the panel, which asks the tracker when the pointer rests on them
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { herdrIcon, icon } from "../config.js";
import { MERGE_COLORS, face } from "../ui.js";
import { MergeStanding, initials, merges, reference, reviewedBy, standing, statusAge } from "../lib/merges.js";
import { PENDING } from "../lib/lookups.js";
import { textWidth } from "../lib/placement.js";
import { ICON_PX, Palette, Space } from "../style.js";

const BLOCK_GAP_PX = Space.S;
const BLOCK_HEIGHT_PX = 46;
const CARD_MAX_WIDTH_PX = 360;
/** Left and right together */
const CARD_PADDING_X_PX = 12;
/** Top and bottom together */
const CARD_PADDING_Y_PX = 17;
const DETAILS_GAP_PX = 16;
const FACTS_ROW_HEIGHT_PX = 22;
const LINE_HEIGHT_PX = 20;
const MORE_ROW_HEIGHT_PX = 26;
const MOST_BLOCKS_SHOWN = 8;
const REVIEWER_WIDTH_PX = 40;
/** The card on one merge request, without its title's lines */
const SINGLE_HEIGHT_PX = 67;
/** The mark and the author's face on either side of the title */
const TITLE_BESIDE_PX = 48;
const TITLE_INDENT_PX = 22;
const TITLE_WRAP_MARGIN_PX = 60;

/** @type {Record<MergeStanding, string>} */
const STANDING_ICONS = {
  [MergeStanding.CLOSED]: "git-pull-request-closed", [MergeStanding.DRAFT]: "git-pull-request-draft",
  [MergeStanding.MERGED]: "git-merge", [MergeStanding.OPEN]: "git-pull-request",
};

/** @param {Merge} merge */
function standingMark(merge) {
  const mergeStanding = standing(merge);
  return div()
    .h(LINE_HEIGHT_PX)
    .flex_none()
    .flex()
    .items_center()
    .child(svg(icon(STANDING_ICONS[mergeStanding]))
      .size(ICON_PX)
      .text_color(MERGE_COLORS[mergeStanding]));
}

/**
 * @param {Merge} merge
 * @param {number} titleLines
 * @param {string} subtitle
 * @param {Theme} theme
 */
const heading = (merge, titleLines, subtitle, theme) => [
  h_flex()
    .gap(Space.M)
    .items_start()
    .child(standingMark(merge))
    .child(div()
      .flex_1()
      .min_w(0)
      .h(LINE_HEIGHT_PX * titleLines)
      .overflow_hidden()
      .when(titleLines === 1, (element) => element.truncate())
      .child(merge.title))
    .child(div()
      .h(LINE_HEIGHT_PX)
      .flex_none()
      .flex()
      .items_center()
      .child(face(initials(merge.userLogin), Palette.AUTHOR_FACE_BLUE))),
  div()
    .h(LINE_HEIGHT_PX)
    .flex_none()
    .pl(TITLE_INDENT_PX)
    .truncate()
    .text_color(theme.muted)
    .child(subtitle),
];

/**
 * @param {Panel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @return {TooltipBody}
 */
export function mergeCard(panel, issue, theme) {
  const list = merges(issue);
  const [only] = list;
  if (only && list.length === 1) return mergeCardOf(panel, issue, only, theme);
  const fetched = panel.store.mergeDetailsByIssueId.get(issue.id);
  return severalCard(list, (merge) => fetched?.find((details) => details.url === merge.url), theme);
}

/**
 * @param {Panel} panel
 * @param {Issue} issue
 * @param {Merge} merge
 * @param {Theme} theme
 * @return {TooltipBody}
 */
export function mergeCardOf(panel, issue, merge, theme) {
  const fetched = panel.store.mergeDetailsByIssueId.get(issue.id);
  return singleCard(merge, fetched?.find((details) => details.url === merge.url), fetched === PENDING, theme);
}

/**
 * @param {Merge} merge
 * @param {MergeDetails | undefined} details
 * @param {boolean} isPending
 * @param {Theme} theme
 * @return {TooltipBody}
 */
function singleCard(merge, details, isPending, theme) {
  const facts = [statusAge(merge, Date.now()), details ? `${details.files} files` : isPending && "…"].filter(Boolean)
    .join(" · ");
  const added = details ? `+${details.added}` : "";
  const removed = details ? `-${details.removed}` : "";
  const reviewers = details?.reviewers ?? [];
  const subtitle = reference(merge, false);
  const titleWidth = textWidth(merge.title);
  const changesWidth = details ? DETAILS_GAP_PX + textWidth(added) + textWidth(removed) : 0;
  const factsWidth = TITLE_INDENT_PX + textWidth(facts) + changesWidth + REVIEWER_WIDTH_PX * reviewers.length;
  const contentWidth = Math.max(TITLE_BESIDE_PX + titleWidth, TITLE_INDENT_PX + textWidth(subtitle), factsWidth);
  const width = Math.ceil(Math.min(CARD_MAX_WIDTH_PX, CARD_PADDING_X_PX + contentWidth));
  const lines = titleWidth > width - TITLE_WRAP_MARGIN_PX ? 2 : 1;
  const card = v_flex()
    .w(width)
    .px(6)
    .pt(9)
    .pb(8)
    .children(heading(merge, lines, subtitle, theme))
    .child(h_flex()
      .h(FACTS_ROW_HEIGHT_PX)
      .mt(8)
      .pl(TITLE_INDENT_PX)
      .gap(Space.M)
      .flex_none()
      .items_center()
      .child(div()
        .flex_none()
        .text_color(theme.muted)
        .child(facts))
      .children(details ? [div()
        .flex_none()
        .text_color(MERGE_COLORS[MergeStanding.OPEN])
        .child(added),
      div()
        .flex_none()
        .text_color(MERGE_COLORS[MergeStanding.CLOSED])
        .child(removed)] : [])
      .child(div()
        .flex_1())
      .children(reviewers.map((reviewer) => h_flex()
        .flex_none()
        .gap(Space.XS)
        .items_center()
        .child(face(initials(reviewer.name), Palette.AUTHOR_FACE_BLUE))
        .children(reviewer.approved
          ? [svg(herdrIcon("check"))
            .size(12)
            .text_color(MERGE_COLORS[MergeStanding.OPEN])] : []))));
  return { element: card, width, height: SINGLE_HEIGHT_PX + LINE_HEIGHT_PX * lines };
}

/**
 * @param {Merge[]} list
 * @param {(merge: Merge) => MergeDetails | undefined} detailsOf
 * @param {Theme} theme
 * @return {TooltipBody}
 */
function severalCard(list, detailsOf, theme) {
  const shown = list.slice(0, MOST_BLOCKS_SHOWN);
  const hiddenCount = list.length - shown.length;
  /** @param {Merge} merge */
  const subtitleOf = (merge) => [
    reference(merge, true),
    reviewedBy((detailsOf(merge)?.reviewers ?? []).map((reviewer) => reviewer.name)),
  ].filter(Boolean)
    .join(" · ");
  const blocks = shown.map((merge) => ({ merge, subtitle: subtitleOf(merge) }));
  const contentWidth = Math.max(...blocks.map(({ merge, subtitle }) =>
    Math.max(TITLE_BESIDE_PX + textWidth(merge.title), TITLE_INDENT_PX + textWidth(subtitle))));
  const width = Math.ceil(Math.min(CARD_MAX_WIDTH_PX, CARD_PADDING_X_PX + contentWidth));
  const card = v_flex()
    .w(width)
    .px(6)
    .pt(9)
    .pb(8)
    .gap(BLOCK_GAP_PX)
    .children(blocks.map(({ merge, subtitle }) => v_flex()
      .flex_none()
      .children(heading(merge, 1, subtitle, theme))))
    .children(hiddenCount ? [div()
      .h(LINE_HEIGHT_PX)
      .flex_none()
      .pl(TITLE_INDENT_PX)
      .text_color(theme.muted)
      .child(`${hiddenCount} more`)] : []);
  const height = CARD_PADDING_Y_PX + BLOCK_HEIGHT_PX * shown.length - BLOCK_GAP_PX
    + (hiddenCount ? MORE_ROW_HEIGHT_PX : 0);
  return { element: card, width, height };
}
