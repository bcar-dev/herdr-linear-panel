// A side panel listing my issues from an issue tracker, with its top-bar button and its popups.
//
// Herdr runs one copy of this mod per place it shows, and tells the copies apart by their props:
//   none                       the panel
//   { part: "button" }         the panel's button, for the top bar
//   { part: <a popup>, ... }   one of the popups, opened by popups.js with the props its part needs
// This file picks the part, and keeps a popup's bookkeeping as it opens and closes. Each part is a class with
// render(theme, context), built from (props, context)
import { View } from "gpui-kit";
import { props, theme } from "herdr";
import { closed, giveBack, opened, unlight } from "./channel.js";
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
  // Set once a press outside the popup closed it
  pressedBeside = false;

  /**
   * @param {unknown} _props
   * @param {Context} context
   */
  init(_props, context) {
    const given = /** @type {PartProps} */ (props() ?? {});
    if (given.overlay) opened(given.overlay);
    const Built = /** @type {PartClass | undefined} */ (given.part ? PARTS[given.part] : Panel);
    if (!Built) throw new Error(`Unknown part: ${given.part}`);
    this.part = new Built(given, context);
  }

  /**
   * Herdr calls this when a copy goes, however a popup was closed: by a choice, or by Herdr on Escape. Two cases keep
   * the keyboard away from the panel: a press outside the popup closed it, and that press says where the keyboard
   * goes; or the popup only made way for another one (`replaced`)
   */
  close() {
    const overlay = /** @type {PartProps} */ (props())?.overlay;
    if (!overlay) return;
    unlight(overlay);
    closed(overlay);
    this.part.release?.();
    if (!this.pressedBeside && !this.part.replaced) giveBack();
  }

  /** @param {Context} context */
  render(context) {
    const drawn = this.part.render(withPurposes(theme()), context);
    if (!props()?.overlay) return drawn;
    return drawn.on_mouse_down_out(() => { this.pressedBeside = true; });
  }
}
