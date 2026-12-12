import { MENU_RULE_HEIGHT_PX } from "../config.js";
import { ask, dismiss } from "../channel.js";
import { CommentAction, CommentChange, RequestKind } from "../enums.js";
import { Icon } from "../icon-names.js";
import { glyph } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { FRAME_CHROME_PX, entry, frame, rule } from "./menu.js";
import { Height } from "../style.js";

/** @typedef {Extract<Work, { kind: "comment" | "clipboard" }>} Request */
/** @typedef {{ name: string, icon: string, label: string, request: Request }} Entry */

/** The id, icon and label of each entry. A copy entry also has `done`, the toast that says what it copied. */
const MenuEntry = Object.freeze({
  EDIT: { name: "edit", icon: Icon.PENCIL, label: "Edit…" },
  RESOLVE: { name: "resolve", icon: Icon.RESOLVE, label: "Resolve thread" },
  UNRESOLVE: { name: "resolve", icon: Icon.RESOLVE, label: "Unresolve thread" },
  COPY_LINK: { name: "link", icon: Icon.COPY_LINK, label: "Copy link to comment", done: "Copied link to comment" },
  COPY_MARKDOWN: {
    name: "markdown", icon: Icon.COPY_MARKDOWN, label: "Copy content as Markdown", done: "Copied comment as Markdown",
  },
  DELETE: { name: "delete", icon: Icon.TRASH, label: "Delete" },
});
const MENU_ID = "comment-menu";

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
  const { EDIT, RESOLVE, UNRESOLVE, COPY_LINK, COPY_MARKDOWN, DELETE } = MenuEntry;
  /** @type {Entry[][]} */
  const groups = [];
  if (isMine) groups.push([{ ...EDIT, request: change(CommentAction.START_EDIT) }]);
  if (!comment.parent) {
    groups.push([isResolved ? { ...UNRESOLVE, request: change(CommentChange.UNRESOLVE) }
      : { ...RESOLVE, request: change(CommentChange.RESOLVE) }]);
  }
  groups.push([
    { ...COPY_LINK, request: copy(url, COPY_LINK.done) },
    { ...COPY_MARKDOWN, request: copy(body, COPY_MARKDOWN.done) },
  ]);
  if (isMine) groups.push([{ ...DELETE, request: change(CommentAction.CONFIRM_DELETE) }]);
  return groups;
}

/** @param {{ comment: PageComment, isMine: boolean }} props */
export function heightFor({ comment, isMine }) {
  const groups = entriesOf(comment, isMine);
  return groups.flat().length * Height.MENU_ROW + (groups.length - 1) * MENU_RULE_HEIGHT_PX + FRAME_CHROME_PX;
}

/**
 * A comment's menu, a popup with these entries: edit the comment, resolve its thread, copy it, delete it. Edit and
 * Delete show on the signed-in user's comments only, and the entry that resolves a thread shows on its first comment
 * only. Delete sends the panel a request to open the dialog that confirms the deletion.
 */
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
    return frame(theme, MENU_ID, this.handle)
      .children(entriesOf(comment, isMine)
        .flatMap((group, index) => [
          ...(index > 0 ? [rule(theme)] : []),
          ...group.map(({ name, icon, label, request }) =>
            entry(theme, name, glyph(theme, icon), label).on_click(() => this.run(request))),
        ]));
  }
}
