// A comment's menu, a popup: edit it, resolve its thread, copy it, delete it. Only the signed-in user's comments offer
// Edit and Delete, and only a thread's first comment offers to resolve it. Delete asks the panel for the dialog that
// confirms it
import { MENU_RULE_HEIGHT_PX } from "../config.js";
import { ask, dismiss } from "../channel.js";
import { CommentAction, CommentChange, RequestKind } from "../enums.js";
import { glyph, takeKeyboard } from "../ui.js";
import { FRAME_CHROME_PX, entry, frame, rule } from "./menu.js";
import { Height } from "../style.js";

/** @typedef {Extract<Work, { kind: "comment" | "clipboard" }>} Request */
/** @typedef {{ name: string, icon: string, label: string, request: Request }} Entry */

/**
 * @param {PageComment} comment
 * @param {boolean} isMine
 * @return {Entry[][]}
 */
function entriesOf(comment, isMine) {
  const isResolved = Boolean(comment.resolvedAt);
  const { id, url, body } = comment;
  /**
   * @param {CommentChange | CommentAction} what
   * @return {Request}
   */
  const change = (what) => ({ kind: RequestKind.COMMENT, change: what, comment: id });
  /**
   * @param {string} text
   * @param {string} label
   * @return {Request}
   */
  const copy = (text, label) => ({ kind: RequestKind.CLIPBOARD, text, label });
  /** @type {Entry[][]} */
  const groups = [];
  if (isMine) {
    groups.push([{ name: "edit", icon: "pencil", label: "Edit…", request: change(CommentAction.START_EDIT) }]);
  }
  if (!comment.parent) {
    groups.push([{
      name: "resolve",
      icon: "resolve",
      label: isResolved ? "Unresolve thread" : "Resolve thread",
      request: change(isResolved ? CommentChange.UNRESOLVE : CommentChange.RESOLVE),
    }]);
  }
  groups.push([
    { name: "link", icon: "copy-link", label: "Copy link to comment", request: copy(url, "Copied link to comment") },
    {
      name: "markdown",
      icon: "copy-markdown",
      label: "Copy content as Markdown",
      request: copy(body, "Copied comment as Markdown"),
    },
  ]);
  if (isMine) {
    groups.push([{ name: "delete", icon: "trash", label: "Delete", request: change(CommentAction.CONFIRM_DELETE) }]);
  }
  return groups;
}

/** @param {{ comment: PageComment, isMine: boolean }} props */
export function heightFor({ comment, isMine }) {
  const groups = entriesOf(comment, isMine);
  return groups.flat().length * Height.MENU_ROW + (groups.length - 1) * MENU_RULE_HEIGHT_PX + FRAME_CHROME_PX;
}

export class CommentMenu {
  /**
   * @param {Opened<CommentMenuProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    takeKeyboard(this.handle, context);
  }

  /** @param {Request} request */
  run(request) {
    const { issue, overlay } = this.props;
    ask({ ids: [issue.id], ...request });
    dismiss(overlay);
  }

  /** @param {Theme} theme */
  render(theme) {
    const { comment, isMine } = this.props;
    return frame(theme, "comment-menu", this.handle)
      .children(entriesOf(comment, isMine)
        .flatMap((group, index) => [
          ...(index > 0 ? [rule(theme)] : []),
          ...group.map(({ name, icon, label, request }) =>
            entry(theme, name, glyph(theme, icon), label).on_click(() => this.run(request))),
        ]));
  }
}
