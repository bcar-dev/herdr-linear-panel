import { View } from "gpui-kit";
import { props, theme } from "herdr";
import { addOpenPopup, giveKeyboardBack, removeOpenPopup, clearPopupIssue } from "./channel.js";
import { PartName } from "./enums.js";
import { withPurposes } from "./style.js";
import { PanelButton } from "./parts/button.js";
import { Commands } from "./parts/commands.js";
import { DisplayOptions } from "./parts/display-options.js";
import { CopyMenu, IssueMenu } from "./parts/issue-menu.js";
import { CommentMenu } from "./parts/comment-menu.js";
import { ConfirmDelete } from "./parts/confirm-delete.js";
import { LabelPicker } from "./parts/label-picker.js";
import { Panel } from "./parts/panel.js";
import { StartPrompt } from "./parts/start-prompt.js";
import { TeamPicker } from "./parts/team-picker.js";

const PARTS = Object.freeze({
  [PartName.BUTTON]: PanelButton,
  [PartName.COMMANDS]: Commands,
  [PartName.COMMENT_MENU]: CommentMenu,
  [PartName.CONFIRM_DELETE]: ConfirmDelete,
  [PartName.COPY_MENU]: CopyMenu,
  [PartName.DISPLAY]: DisplayOptions,
  [PartName.ISSUE_MENU]: IssueMenu,
  [PartName.LABELS]: LabelPicker,
  [PartName.START]: StartPrompt,
  [PartName.TEAMS]: TeamPicker,
});

/**
 * A side panel that lists the signed-in user's issues from an issue tracker, with its top-bar button and its popups.
 * Herdr runs one copy of this mod for each place it shows, and the copies differ by their props:
 * - No props, for the panel.
 * - `{ part: "button" }`, for the panel's button in the top bar.
 * - `{ part: <a popup>, ... }`, for one of the popups. popups.js opens each popup with the props its part needs.
 *
 * This view picks the part, and keeps a popup's bookkeeping as the popup opens and closes. Each part is a class built
 * from `(props, context)`, with a method `render(theme, context)`.
 */
export default class IssuesPanel extends View {
  /** @type {Part} `init` sets it, and Herdr runs `init` once on a new view before it closes or draws it. */ part;
  wasPressedOutside = false;

  /**
   * @param {unknown} _props
   * @param {Context} context
   */
  init(_props, context) {
    const partProps = /** @type {PartProps} */ (props() ?? {});
    if (partProps.overlay) addOpenPopup(partProps.overlay);
    const Built = /** @type {PartClass | undefined} */ (partProps.part ? PARTS[partProps.part] : Panel);
    if (!Built) throw new Error(`Unknown part: ${partProps.part}`);
    this.part = new Built(partProps, context);
  }

  /**
   * Cleans up after a copy of the mod. Herdr calls this when a copy closes, whether a choice closed the popup or Herdr
   * closed it on Escape. Then the keyboard goes back to the panel, except in two cases. In the first, a press outside
   * the popup closed it, and the keyboard goes where that press was. In the second, the popup only made way for
   * another one, and its part has `replaced` set.
   */
  close() {
    const overlay = /** @type {PartProps} */ (props())?.overlay;
    if (!overlay) return;
    clearPopupIssue(overlay);
    removeOpenPopup(overlay);
    this.part.release?.();
    if (!this.wasPressedOutside && !this.part.replaced) giveKeyboardBack();
  }

  /** @param {Context} context */
  render(context) {
    const drawn = this.part.render(withPurposes(theme()), context);
    if (!props()?.overlay) return drawn;
    return drawn.on_mouse_down_out(() => { this.wasPressedOutside = true; });
  }
}
