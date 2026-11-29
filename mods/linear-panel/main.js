// A side panel listing the signed-in user's issues from an issue tracker, with its top-bar button and its popups
//
// Herdr runs one copy of this mod per place it shows, and tells the copies apart by their props:
//   none                       the panel
//   { part: "button" }         the panel's button, for the top bar
//   { part: <a popup>, ... }   one of the popups, opened by popups.js with the props its part needs
// This file picks the part, and keeps a popup's bookkeeping as it opens and closes. Each part is a class with
// render(theme, context), built from (props, context)
import { View } from "gpui-kit";
import { props, theme } from "herdr";
import { addOpenPopup, giveKeyboardBack, removeOpenPopup, clearPopupIssue } from "./channel.js";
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

const PARTS = {
  button: PanelButton,
  commands: Commands,
  "comment-menu": CommentMenu,
  "confirm-delete": ConfirmDelete,
  "copy-menu": CopyMenu,
  display: DisplayOptions,
  "issue-menu": IssueMenu,
  labels: LabelPicker,
  start: StartPrompt,
  teams: TeamPicker,
};

export default class IssuesPanel extends View {
  // Assigned by `init`, which Herdr runs once on a new view, before it closes or draws it
  /** @type {Part} */ part;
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
   * Cleans up after a copy of the mod. Herdr calls this when a copy goes, however a popup was closed: by a choice, or
   * by Herdr on Escape. Two cases keep the keyboard away from the panel: a press outside the popup closed it, and that
   * press says where the keyboard goes; or the popup only made way for another one (`replaced`)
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
