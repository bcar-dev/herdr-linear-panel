// The panel's button, for a block of the top bar: shows the panel, or hides the side panel when the panel is showing
import { image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { logo } from "../config.js";
import * as dock from "../dock.js";
import { isDark } from "../lib/color.js";
import { NAME, SLOT } from "../tracker.js";
import { Bar, Height, ICON_PX, Radius, Space } from "../style.js";

export class PanelButton {
  constructor() {
    dock.register();
  }

  /** @param {Theme} theme */
  render(theme) {
    const isShown = dock.isShown();
    return h_flex()
      .size_full()
      .pr(10)
      .items_end()
      .bg(theme.chrome)
      // The tab bar's band, so the button lines up with Files and Changes whatever the bar's height
      .child(h_flex()
        .h(Bar.BAND)
        .items_center()
        .child(h_flex()
          .id(`panel-${SLOT}`)
          .h(Height.ROW)
          .px(Bar.PADDING)
          .gap(Space.S)
          .flex_none()
          .items_center()
          .rounded(Radius.CONTROL)
          .text_size(Bar.TEXT)
          .bg(isShown ? theme.selected : theme.chrome)
          .text_color(isShown ? theme.foreground : theme.muted)
          .hover((style) => style.bg(theme.hover))
          // The bar around the button drags the window, so the button keeps its presses from the bar
          .on_mouse_down("left", (_event, context) => context.stop_propagation())
          .on_click(() => (isShown ? dock.hide() : dock.show()))
          .child(image(logo(isDark(theme.chrome)))
            .size(ICON_PX)
            .flex_none())
          .child(NAME)));
  }
}
