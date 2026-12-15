import { div } from "gpui-kit";
import { v_flex, h_flex, Textarea } from "gpui-base";
import { MouseButton } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { ButtonTone, button } from "../controls.js";
import { timeLabel } from "../lib/history.js";
import { required } from "../lib/required.js";
import { memberName } from "../lib/teams.js";
import { markdownView } from "./markdown-view.js";
import { Space, Text } from "../style.js";
import { ElementId, IdPrefix, PageText } from "./page-names.js";
import { PAGE_BUTTON_GLYPH_PX, PAGE_BUTTON_PX, edgeColor, faceOf, pageBox, pressFocuses } from "./page-look.js";

/** @typedef {import("./issue-page.js").Field} Field */

/** The id of a composer's send button is the composer's id followed by this suffix. */
const SEND_ID_SUFFIX = "-send";
const COMMENT_AVATAR_PX = 22;
const COMMENT_MENU_GLYPH_PX = 15;
const COMPOSER_AVATAR_PX = 20;
/**
 * The composer's line height. The mod sets it rather than leaving it to Herdr, so three lines add up exactly to the
 * box's minimum height.
 */
const COMPOSER_LINE_PX = 21;
const COMPOSER_LINE_HEIGHT = `${COMPOSER_LINE_PX}px`;
const COMPOSER_MIN_LINES = 3;
const COMPOSER_PADDING_Y_PX = 6;

/** @param {PageComment} comment */
function authorName(comment) {
  return comment.user ? memberName(comment.user) : comment.botActor?.name || PageText.UNKNOWN_AUTHOR;
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {string} id
 * @param {Field} field
 * @param {string} replyTo The id of the thread's first comment, or NEW_THREAD.
 * @param {boolean} [withViewerFace]
 */
export function drawComposerRow(page, theme, id, field, replyTo, withViewerFace = false) {
  return h_flex()
    .flex_none()
    .px(12)
    .py(COMPOSER_PADDING_Y_PX)
    .min_h(COMPOSER_MIN_LINES * COMPOSER_LINE_PX + 2 * COMPOSER_PADDING_Y_PX)
    .gap(Space.M)
    .items_end()
    .on_mouse_down(MouseButton.LEFT, pressFocuses(field))
    .children(withViewerFace ? [faceOf(page.panel.store.viewer, COMPOSER_AVATAR_PX)] : [])
    .child(Textarea.new(field)
      .flex_1()
      .min_w(0)
      .text_size(Text.BODY)
      .line_height(COMPOSER_LINE_HEIGHT)
      .text_color(theme.foreground))
    .child(page.panel.iconButton(theme, {
      id: `${id}${SEND_ID_SUFFIX}`,
      name: Icon.SEND,
      label: PageText.SEND,
      glyphPx: PAGE_BUTTON_GLYPH_PX,
      size: PAGE_BUTTON_PX,
      bordered: false,
      action: (context) => page.comments.send(replyTo, context),
    }));
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {PageComment} comment
 */
function drawCommentBody(page, theme, comment) {
  const { edited } = page.comments;
  if (edited?.id !== comment.id) {
    return markdownView(`${IdPrefix.COMMENT_BODY}${comment.id}`, comment.body, true)
      .on_mouse_down(MouseButton.LEFT, (_event, context) => {
        context.stop_propagation();
        page.commentHasKeyboard = true;
        context.notify();
      });
  }
  const { field } = edited;
  return v_flex()
    .gap(Space.XL)
    .child(h_flex()
      .w_full()
      .on_mouse_down(MouseButton.LEFT, pressFocuses(field))
      .child(Textarea.new(field)
        .flex_1()
        .min_w(0)
        .text_size(Text.BODY)
        .text_color(theme.foreground)))
    .child(h_flex()
      .gap(Space.M)
      .items_center()
      .justify_end()
      .child(button(theme, {
        id: ElementId.EDIT_CANCEL,
        label: PageText.CANCEL,
        tone: ButtonTone.QUIET,
        action: (_event, context) => page.comments.stopEdit(context),
      }))
      .child(button(theme, {
        id: ElementId.EDIT_SAVE,
        label: PageText.SAVE,
        action: (_event, context) => page.comments.saveEdit(context),
      })));
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {PageComment} comment
 * @param {boolean} isFirst
 */
function drawComment(page, theme, comment, isFirst) {
  return v_flex()
    .id(`${IdPrefix.COMMENT}${comment.id}`)
    .flex_none()
    .px(12)
    .pt(isFirst ? 8 : 10)
    .pb(10)
    .gap(Space.M)
    .when(!isFirst, (element) => element.border_t(1)
      .border_color(edgeColor(theme)))
    .child(h_flex()
      .gap(Space.M)
      .items_center()
      .child(faceOf(comment.user, COMMENT_AVATAR_PX))
      .child(div()
        .font_medium()
        .text_size(Text.BODY)
        .child(authorName(comment)))
      .child(div()
        .text_size(Text.SMALL)
        .text_color(theme.dim)
        .child(`${timeLabel(Date.now() - Date.parse(comment.createdAt))} ${PageText.AGO}`))
      .when(Boolean(comment.resolvedAt),
        (element) => element.child(div()
          .text_size(Text.SMALL)
          .text_color(theme.dim)
          .child(PageText.RESOLVED)))
      .child(div()
        .flex_1())
      .children(page.comments.edited?.id === comment.id ? [] : [
        page.panel.iconButton(theme, {
          id: `${IdPrefix.COMMENT_MENU}${comment.id}`,
          name: Icon.MORE,
          label: PageText.COMMENT_OPTIONS,
          glyphPx: COMMENT_MENU_GLYPH_PX,
          bordered: false,
          action: () => page.panel.openers.commentMenu(comment),
        }),
      ]))
    .child(drawCommentBody(page, theme, comment));
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {string} rootId
 * @param {PageComment[]} thread
 */
export function drawThread(page, theme, rootId, thread) {
  const replyField = required(page.comments.replies.get(rootId), "the reply field of the thread", rootId);
  return pageBox(theme, v_flex()
    .flex_none()
    .mt(10))
    .children(thread.map((comment, nth) => drawComment(page, theme, comment, nth === 0)))
    .child(div()
      .h(1)
      .flex_none()
      .bg(edgeColor(theme)))
    .child(drawComposerRow(page, theme, `${IdPrefix.REPLY}${rootId}`, replyField, rootId, true));
}
