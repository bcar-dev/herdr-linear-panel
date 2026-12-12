import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { ask, dismiss } from "../channel.js";
import { CommentChange, RequestKind } from "../enums.js";
import { ElementRole } from "../herdr-names.js";
import { KeyName } from "../lib/keys.js";
import { ButtonTone, button } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { boxed } from "./menu.js";
import { Space, Text } from "../style.js";

/** The space between Delete and the ring around it. The ring shows that Enter presses Delete. */
const RING_GAP_PX = Space.XXS;
const ElementId = Object.freeze({ DIALOG: "confirm-delete", NO: "confirm-delete-no", YES: "confirm-delete-yes" });

/**
 * The dialog that asks for a confirmation before the panel deletes a comment, because a deletion cannot be undone.
 * Herdr closes the dialog on Escape before the mod receives the key, so the dialog has no handler for Escape.
 */
export class ConfirmDelete {
  /**
   * @param {Opened<ConfirmDeleteProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    takeKeyboard(this.handle, context);
  }

  confirm() {
    const { issue, comment, overlay } = this.props;
    ask({ ids: [issue.id], kind: RequestKind.COMMENT, change: CommentChange.DELETE, comment: comment.id });
    dismiss(overlay);
  }

  /** @param {Theme} theme */
  render(theme) {
    const deleteButton = button(theme, {
      id: ElementId.YES,
      label: "Delete",
      tone: ButtonTone.DANGER,
      action: () => this.confirm(),
    });
    const cancelButton = button(theme, {
      id: ElementId.NO,
      label: "Cancel",
      action: () => dismiss(this.props.overlay),
    });
    return boxed(theme, v_flex()
      .id(ElementId.DIALOG)
      .role(ElementRole.ALERT_DIALOG)
      .track_focus(this.handle)
      .on_key_down((event, context) => {
        if (event.key !== KeyName.ENTER) return;
        context.stop_propagation();
        this.confirm();
      })
      .size_full()
      .p(Space.XXL)
      .gap(Space.L))
      .child(div()
        .text_size(Text.TITLE)
        .font_semibold()
        .text_color(theme.foreground)
        .child("Delete this comment?"))
      .child(div()
        .text_size(Text.LARGE)
        .text_color(theme.muted)
        .child("You cannot undo this action."))
      .child(h_flex()
        .flex_1()
        .items_end()
        .justify_end()
        .gap(Space.M)
        .child(cancelButton)
        .child(div()
          .p(RING_GAP_PX)
          .rounded_full()
          .border_1()
          .border_color(theme.danger)
          .child(deleteButton)));
  }
}
