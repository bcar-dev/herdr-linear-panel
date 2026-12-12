import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { COMPLETED, ORDERINGS, herdrIcon, icon } from "../config.js";
import { ask } from "../channel.js";
import { RequestKind } from "../enums.js";
import { ElementRole } from "../herdr-names.js";
import { HerdrIcon, Icon } from "../icon-names.js";
import { takeKeyboard } from "../focus.js";
import { frame, item } from "./menu.js";
import { Radius, Space, Text } from "../style.js";

const DROPDOWN_WIDTH_PX = 124;

/** @type {Readonly<{ by: readonly NamedOption<Ordering>[], completed: readonly NamedOption<Completed>[] }>} */
const OPTIONS = Object.freeze({ by: ORDERINGS, completed: COMPLETED });
/** @typedef {keyof typeof OPTIONS} DropdownName */

/** Each dropdown's name is the field of Display it sets. */
const Dropdown = Object.freeze({ BY: "by", COMPLETED: "completed" });
const ElementId = Object.freeze({ DIRECTION: "direction", POPUP: "display-options", RECENCY: "recency" });
const DROPDOWN_ID_PREFIX = "option-";
const LineLabel = Object.freeze({
  COMPLETED: "Completed issues", ORDERING: "Ordering", RECENCY: "Order completed by recency",
});

/**
 * @param {Theme} theme
 * @param {string} label
 * @param {NativeElement[]} controls
 */
function optionLine(theme, label, controls) {
  return h_flex()
    .h(34)
    .flex_none()
    .px(9)
    .gap(Space.M)
    .items_center()
    .child(div()
      .flex_1()
      .min_w(0)
      .truncate()
      .text_size(Text.BODY)
      .text_color(theme.muted)
      .child(label))
    .children(controls);
}

/**
 * Returns the label of the option that the display holds for the dropdown. The display always holds one of the
 * options: the panel reads only those from storage, and the popup sets only those.
 * @param {DropdownName} name
 * @param {Display} display
 */
function shownLabel(name, display) {
  return /** @type {NamedOption<string>} */ (OPTIONS[name].find(({ id }) => id === display[name])).label;
}

export class DisplayOptions {
  /**
   * @param {Opened<DisplayProps>} props
   * @param {Context} context
   */
  constructor({ display }, context) {
    this.display = { ...display };
    /** @type {DropdownName | null} */
    this.openDropdown = null;
    this.handle = context.focus_handle();
    takeKeyboard(this.handle, context);
  }

  /**
   * @param {Partial<Display>} change
   * @param {Context} context
   */
  applyChange(change, context) {
    Object.assign(this.display, change);
    this.openDropdown = null;
    ask({ kind: RequestKind.DISPLAY, ids: [], change });
    context.notify();
  }

  /**
   * Draws a closed dropdown, which shows the option's value. A click opens its choices.
   * @param {Theme} theme
   * @param {DropdownName} name
   * @private
   */
  dropdown(theme, name) {
    return h_flex()
      .id(`${DROPDOWN_ID_PREFIX}${name}`)
      .h(30)
      .w(DROPDOWN_WIDTH_PX)
      .flex_none()
      .px(10)
      .gap(Space.S)
      .items_center()
      .rounded(Radius.CARD)
      .cursor_pointer()
      .border_1()
      .border_color(theme.border)
      .bg(theme.raised)
      .text_color(theme.foreground)
      .hover((style) => style.bg(theme.hover))
      .on_click((_event, context) => { this.openDropdown = name; context.notify(); })
      .child(div()
        .flex_1()
        .min_w(0)
        .truncate()
        .child(shownLabel(name, this.display)))
      .child(svg(herdrIcon(HerdrIcon.CHEVRON_DOWN))
        .size(13)
        .flex_none()
        .text_color(theme.muted));
  }

  /**
   * Draws the choices of the open dropdown. They replace the popup's content until one is picked, because the popup
   * cannot grow.
   * @param {Theme} theme
   * @param {DropdownName} openDropdown
   * @private
   */
  choices(theme, openDropdown) {
    /**
     * TypeScript types an object with a computed key by its value alone. `openDropdown` names a field of Display, and
     * `value` is one of that field's options.
     * @param {string} value
     */
    const pick = (value) => this.applyOnClick(/** @type {Partial<Display>} */ ({ [openDropdown]: value }));
    return OPTIONS[openDropdown].map(({ id: value, label }) =>
      item(theme, value, [div()
        .child(label)], pick(value), this.display[openDropdown] === value)
        .h(21));
  }

  /**
   * @param {Partial<Display>} change
   * @return {OnClick}
   * @private
   */
  applyOnClick(change) {
    return (_event, context) => this.applyChange(change, context);
  }

  /**
   * Draws the button that reverses the order.
   * @param {Theme} theme
   * @private
   */
  directionButton(theme) {
    return div()
      .id(ElementId.DIRECTION)
      .size(28)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded_full()
      .cursor_pointer()
      .text_color(theme.foreground)
      .hover((style) => style.bg(theme.hover))
      .on_click(this.applyOnClick({ reversed: !this.display.reversed }))
      .child(svg(icon(this.display.reversed ? Icon.SORT_UP : Icon.SORT_DOWN))
        .size(16));
  }

  /**
   * Draws the switch that orders the completed issues by recency.
   * @param {Theme} theme
   * @private
   */
  recencySwitch(theme) {
    const display = this.display;
    const knob = div()
      .size(14)
      .flex_none()
      .rounded(Radius.CONTROL)
      .bg(display.recency ? theme.accent_foreground : theme.muted);
    return h_flex()
      .id(ElementId.RECENCY)
      .w(32)
      .h(18)
      .flex_none()
      .px(2)
      .items_center()
      .rounded_full()
      .cursor_pointer()
      .bg(display.recency ? theme.accent : theme.input)
      .on_click(this.applyOnClick({ recency: !display.recency }))
      .children(display.recency ? [div()
        .flex_1(), knob] : [knob]);
  }

  /** @param {Theme} theme */
  render(theme) {
    const root = frame(theme, ElementId.POPUP, this.handle, ElementRole.DIALOG);
    if (this.openDropdown) return root.children(this.choices(theme, this.openDropdown));
    /**
     * @param {string} label
     * @param {NativeElement[]} controls
     */
    const line = (label, controls) => optionLine(theme, label, controls);
    return root.py(8)
      .child(line(LineLabel.ORDERING, [this.directionButton(theme), this.dropdown(theme, Dropdown.BY)]))
      .child(line(LineLabel.RECENCY, [this.recencySwitch(theme)]))
      .child(div()
        .my(7)
        .h(1)
        .flex_none()
        .bg(theme.border))
      .child(line(LineLabel.COMPLETED, [this.dropdown(theme, Dropdown.COMPLETED)]));
  }
}
