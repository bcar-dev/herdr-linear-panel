import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { icon } from "../config.js";
import { Icon } from "../icon-names.js";
import { HOST, KEY_PAGE, KEY_PAGE_PATH, NAME, openLink, keySetup } from "../tracker.js";
import { ICON_PX, Radius, Space, Text } from "../style.js";

const ElementId = Object.freeze({ COPY_COMMAND: "copy-command", KEY_PAGE: "key-page" });
const CopyLabel = Object.freeze({ COPIED: "Copied", COPY: "Copy" });

/**
 * What the panel shows until an API key is set up. It shows where to create a key, and how to give the key to the mod
 * on this system.
 */
export class Setup {
  copied = false;

  /** @param {Theme} theme */
  render(theme) {
    const { how, command } = keySetup();
    /** @param {string} text */
    const line = (text) => div()
      .text_color(theme.muted)
      .child(text);
    return v_flex()
      .p(14)
      .gap(Space.M)
      .text_size(Text.SMALL)
      .child(div()
        .font_semibold()
        .child(`Connect ${NAME}`))
      .child(line("1. Create a personal API key. Start and every change to an issue need write access:"))
      .child(div()
        .id(ElementId.KEY_PAGE)
        .cursor_pointer()
        .text_color(theme.accent)
        .on_click(() => { openLink(KEY_PAGE); })
        .child(`${HOST}/${KEY_PAGE_PATH}`))
      .child(line(`2. ${how}`))
      .child(h_flex()
        .id(ElementId.COPY_COMMAND)
        .p(8)
        .gap(Space.M)
        .items_center()
        .rounded(Radius.ROW)
        .bg(theme.raised)
        .text_size(Text.CAPTION)
        .cursor_pointer()
        .hover((style) => style.bg(theme.hover))
        .on_click((_event, context) => {
          context.write_to_clipboard(command);
          this.copied = true;
          context.notify();
        })
        .child(div()
          .flex_1()
          .min_w(0)
          .child(command))
        .child(div()
          .flex_none()
          .text_color(this.copied ? theme.success : theme.dim)
          .child(this.copied ? CopyLabel.COPIED : CopyLabel.COPY)))
      .child(h_flex()
        .gap(Space.S)
        .items_center()
        .text_color(theme.muted)
        .child("3. Press")
        .child(svg(icon(Icon.REFRESH))
          .size(ICON_PX))
        .child("above."));
  }
}
