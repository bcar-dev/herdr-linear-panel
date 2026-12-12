import { div, image } from "gpui-kit";
import { checking, nextCommand } from "herdr";
import { Popup, h_flex } from "gpui-base";
import { logo } from "../config.js";
import * as dock from "../dock.js";
import { ModCommand, MouseButton, PopupAnchor } from "../herdr-names.js";
import { isDark } from "../lib/color.js";
import { NAME, SLOT } from "../tracker.js";
import { BAR_ICON_PX, Bar, Height, Radius, Space, Text } from "../style.js";

/**
 * The logo's tooltip. It is a card centered under the button, on the theme's background color like Herdr's own
 * tooltips, and it opens once the pointer has rested on the logo for 750 milliseconds. In pixels, GAP is the space
 * above the card, HEIGHT is its height and PADDING_X is its side padding.
 */
export const BarTooltip = Object.freeze({ DELAY_MS: 750, GAP: 6, HEIGHT: 26, PADDING_X: 9 });
/** The button's id is this prefix followed by the panel's id in the layout. */
const BUTTON_ID_PREFIX = "panel-";
const TOOLTIP_ID_SUFFIX = "-tooltip";

/**
 * Draws the tooltip's card. The gap above the card is the card's own padding, because the popup puts the card's top at
 * the button's bottom.
 * @param {Theme} theme
 * @param {string} label
 */
function tooltipCard(theme, label) {
  return div()
    .pt(BarTooltip.GAP)
    .child(h_flex()
      .h(BarTooltip.HEIGHT)
      .px(BarTooltip.PADDING_X)
      .items_center()
      .rounded(Radius.CARD)
      .bg(theme.background)
      .border_1()
      .border_color(theme.border)
      .shadow_md()
      .text_size(Text.SMALL)
      .text_color(theme.foreground)
      .child(label));
}

/**
 * The panel's button, for a block of the top bar. A press shows the panel, or hides the side panel when the panel is
 * showing. A key bound to "linear-panel.toggle" does the same as a press. With `label: false` in its props, the button
 * shows the logo alone, with the name as its tooltip. `width` sets the button's width, so that the top bar's buttons
 * can share one size.
 */
export class PanelButton {
  /** True while the logo's tooltip shows. */
  tipShown = false;
  /**
   * Counts the pointer's visits and presses, so that a timer started on an earlier visit or before a press does not
   * open the tooltip.
   */
  visit = 0;

  /**
   * Herdr ends the loop that waits for commands at its use of the context, `context.notify()`, once a newer build of
   * the mod runs.
   * @param {{ label?: boolean, width?: number }} [buttonProps]
   * @param {Context} [context]
   */
  constructor(buttonProps, context) {
    this.hasLabel = buttonProps?.label !== false;
    this.width = Number(buttonProps?.width) > 0 ? Number(buttonProps?.width) : null;
    dock.register();
    if (!context || checking()) return;
    context.spawn(async (/** @type {Context} */ context) => {
      for (;;) {
        if ((await nextCommand()) === ModCommand.TOGGLE) this.press();
        context.notify();
      }
    });
  }

  press() {
    if (dock.isShown()) dock.hide();
    else dock.show();
  }

  /**
   * Draws the button in the middle of the block's bottom 35 pixels, where Herdr's tab bar centers its own buttons, so
   * the button lines up with them whatever the block's height. The bar around the button drags the window, so the
   * button stops its presses from reaching the bar. A press also hides the tooltip until the pointer comes back.
   * @param {Theme} theme
   */
  render(theme) {
    const isShown = dock.isShown();
    return h_flex()
      .size_full()
      .items_end()
      .bg(theme.chrome)
      .child(h_flex()
        .h(Bar.BAND)
        .items_center()
        .child(h_flex()
          .id(`${BUTTON_ID_PREFIX}${SLOT}`)
          .h(Height.ROW)
          .px(Bar.PADDING)
          .gap(Space.S)
          .flex_none()
          .items_center()
          .when(this.width !== null, (element) => element.w(/** @type {number} */ (this.width)).justify_center())
          .rounded(Radius.CONTROL)
          .text_size(Bar.TEXT)
          .bg(isShown ? theme.selected : theme.chrome)
          .text_color(isShown ? theme.foreground : theme.muted)
          .hover((style) => style.bg(theme.hover))
          .on_mouse_down(MouseButton.LEFT, (_event, context) => {
            context.stop_propagation();
            this.hideTip(context);
          })
          .on_click(() => this.press())
          .child(image(logo(isDark(theme.chrome)))
            .size(BAR_ICON_PX)
            .flex_none())
          .when(this.hasLabel, (element) => element.child(NAME))
          .when(!this.hasLabel, (element) => this.withTip(element, theme))));
  }

  /**
   * Gives the logo its name as a tooltip, which opens once the pointer rests on the logo. The tooltip's anchor is as
   * big as the button and placed out of the layout's flow, so the button keeps its size and place.
   * @param {NativeElement} element
   * @param {Theme} theme
   */
  withTip(element, theme) {
    return element
      .relative()
      .on_hover((hovered, context) => {
        if (!hovered) {
          this.hideTip(context);
          return;
        }
        const visit = ++this.visit;
        context.timer.after(BarTooltip.DELAY_MS, (later) => {
          if (this.visit !== visit) return;
          this.tipShown = true;
          later.notify();
        });
      })
      .child(Popup.new(`${BUTTON_ID_PREFIX}${SLOT}${TOOLTIP_ID_SUFFIX}`, div().size_full())
        .absolute()
        .top(0)
        .left(0)
        .size_full()
        .anchor(PopupAnchor.TOP_CENTER)
        .when(this.tipShown, (popup) => popup.content(tooltipCard(theme, NAME))));
  }

  /** @param {Context} context */
  hideTip(context) {
    this.visit += 1;
    if (!this.tipShown) return;
    this.tipShown = false;
    context.notify();
  }
}
