import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { Side } from "../enums.js";
import { MouseButton } from "../herdr-names.js";
import { isMac } from "../tracker.js";
import { KEYCAP_MIN_WIDTH_PX, KEYCAP_SIDE_PADDING_PX, keycaps } from "../controls.js";
import { zoom } from "../focus.js";
import { capHeld } from "../lib/keys.js";
import { textWidth, tooltipSpot, unzoomed } from "../lib/placement.js";
import { Radius, Space, Text } from "../style.js";

const BORDER_PX = 1;
const KEYCAPS_LEAD_PX = 5;
const KEYCAP_CHAR_WIDTH_PX = 7;
const KEYCAP_PADDING_PX = 2 * KEYCAP_SIDE_PADDING_PX;
const LABEL_CHAR_WIDTH_PX = 6.3;
const LABEL_LINE_HEIGHT_PX = 26;
const PADDING_X_PX = 9;
const RULE_HEIGHT_PX = 1;
export const TOOLTIP_DELAY_MS = 1000;
const TOOLTIP_WARM_MS = 500;
const TOOLTIP_ID = "tooltip";

/** @type {readonly (keyof KeyEvent["modifiers"])[]} */
const MODIFIER_NAMES = Object.freeze(["shift", "control", "alt", "platform", "function"]);
const NOTHING_HELD = Object.freeze({
  modifiers: Object.freeze({ shift: false, control: false, alt: false, platform: false, function: false }), key: null,
});

/**
 * Draws the panel's own tooltips, because Herdr's tooltips hold text only. A tooltip shows a control's name and its
 * shortcut as keys.
 */
export class Hints {
  /** @type {Tooltip | null} */
  tooltip = null;
  /** @private @type {Tooltip | null} */
  waiting = null;
  /**
   * The ids of the tooltips drawn in the current render.
   * @type {Set<string>}
   * @private
   */
  drawnIds = new Set();
  /**
   * Until this time, hovering a control shows its tooltip right away.
   * @private
   */
  noDelayUntil = 0;
  /** @private @type {string | null} */
  hovered = null;
  /** @private @type {string | null} */
  pressed = null;

  /**
   * `isCovered()` returns whether a popup is open over the panel. The controls under a popup receive a leave event
   * although the pointer did not leave, so a pressed control stays pressed while covered.
   * @param {() => boolean} [isCovered]
   */
  constructor(isCovered = () => false) { this.isCovered = isCovered; }
  /** @private */
  isCovered;

  begin() { this.drawnIds = new Set(); }

  /** @type {{ modifiers: KeyEvent["modifiers"], key: string | null }} */
  heldKeys = NOTHING_HELD;

  forgetKeys() {
    this.heldKeys = NOTHING_HELD;
  }

  /**
   * Reads the modifiers again from a pointer move. The panel receives no key release while a popup has the keyboard. A
   * pointer move carries the modifiers that are down, so the hints take them from it and count any other key as
   * released.
   * @param {KeyEvent["modifiers"]} modifiers
   * @param {Context} context
   */
  pointerMoved(modifiers, context) {
    const { heldKeys } = this;
    if (heldKeys.key === null && MODIFIER_NAMES.every((name) => heldKeys.modifiers[name] === modifiers[name])) return;
    this.noteKeys(modifiers, null, context);
  }

  /**
   * @param {KeyEvent["modifiers"]} modifiers
   * @param {string | null} key The key that went down, or null when it went up or only a modifier changed.
   * @param {Context} context
   */
  noteKeys(modifiers, key, context) {
    this.heldKeys = { modifiers, key };
    if (this.tooltip?.caps.length) context.notify();
  }

  /**
   * Returns the tooltip to draw. It drops any tooltip whose control was not drawn, because a control removed while the
   * pointer was on it gets no leave event.
   */
  shownTooltip() {
    if (this.tooltip && !this.drawnIds.has(this.tooltip.id)) this.tooltip = null;
    if (this.waiting && !this.drawnIds.has(this.waiting.id)) this.waiting = null;
    return this.tooltip;
  }

  /**
   * Gives the element a tooltip. The element needs an id. Pass `id` to tell tooltips apart when several controls share
   * a label. `body(theme)` draws more above the label, or returns null to add nothing. With a body, an empty label
   * leaves the body alone in the tooltip. An element takes one hover handler and the tooltip needs it, so the tooltip's
   * handler runs `hover` for the element's own use. The tooltip shows TOOLTIP_DELAY_MS after the pointer moves onto
   * the control, if the pointer has not left it, nor left and come back. A screen reader announces `name`, which is
   * the label by default, because only a pointer brings up a tooltip.
   * @param {NativeElement} element
   * @param {string} label
   * @param {{
   *   caps?: string[], side?: Tooltip["side"], id?: string, body?: Tooltip["body"],
   *   hover?: (hovered: boolean, context: Context) => void, name?: string,
   * }} options
   */
  on(element, label, { caps = [], side = Side.BELOW, id = label, body, hover, name = label } = {}) {
    this.drawnIds.add(id);
    return element
      .when(name !== "", (named) => named.accessibility_label(name))
      .on_mouse_down(MouseButton.LEFT, (_event, context) => this.pressControl(id, context))
      .on_mouse_move((event, context) => {
        if (this.pressed === id || this.tooltip?.id === id || this.waiting?.id === id) return;
        const tooltip = { id, label, caps, side, body, bounds: event.bounds };
        if (this.tooltip || Date.now() < this.noDelayUntil) {
          this.waiting = null;
          this.tooltip = tooltip;
          context.notify();
          return;
        }
        this.waiting = tooltip;
        context.timer.after(TOOLTIP_DELAY_MS, (context) => {
          if (this.waiting !== tooltip) return;
          this.waiting = null;
          this.tooltip = tooltip;
          context.notify();
        });
      })
      .on_hover((hovered, context) => {
        hover?.(hovered, context);
        if (hovered) { this.hovered = id; return; }
        if (this.hovered === id) this.hovered = null;
        if (this.pressed === id && !this.isCovered()) this.pressed = null;
        if (this.waiting?.id === id) this.waiting = null;
        if (this.tooltip?.id !== id) return;
        this.tooltip = null;
        this.noDelayUntil = Date.now() + TOOLTIP_WARM_MS;
        context.notify();
      });
  }

  /**
   * @param {string} id
   * @param {Context} context
   * @private
   */
  pressControl(id, context) {
    this.pressed = id;
    this.waiting = null;
    this.noDelayUntil = 0;
    if (this.tooltip) { this.tooltip = null; context.notify(); }
  }

  /**
   * Hides the tooltip on a press. A control calls this from its own press handler, because that handler stops the
   * press, and the tooltip's handler never receives it.
   * @param {Context} context
   */
  press(context) {
    if (this.hovered) this.pressControl(this.hovered, context);
  }

  clear() {
    this.tooltip = null;
    this.waiting = null;
    this.noDelayUntil = 0;
  }

  /**
   * Draws the tooltip inside the panel, because a mod cannot draw outside its block. `frame` is the panel's bounds.
   * The panel calls `draw` only when `shownTooltip` returned a tooltip.
   * @param {Theme} theme
   * @param {Bounds} frame
   */
  draw(theme, frame) {
    const { label, caps, side, bounds, body } = /** @type {Tooltip} */ (this.tooltip);
    const card = body?.(theme) ?? null;
    const hasLabelLine = !card || label !== "";
    const line = h_flex()
      .h(LABEL_LINE_HEIGHT_PX)
      .flex_none()
      .gap(Space.M)
      .items_center()
      .child(div()
        .flex_none()
        .child(label))
      .when(card !== null, (element) => element.child(div()
        .flex_1()))
      .when(caps.length > 0,
        (element) => element.child(keycaps(theme, caps, (cap) => capHeld(cap, this.heldKeys, isMac()))));
    const box = v_flex()
      .px(PADDING_X_PX)
      .flex_none()
      .rounded(Radius.CARD)
      .bg(theme.popover)
      .border_1()
      .border_color(theme.border)
      .shadow_md()
      .text_size(Text.SMALL)
      .text_color(theme.foreground)
      .children(card ? [card.element] : [])
      .children(hasLabelLine ? [...(card ? [div()
        .h(RULE_HEIGHT_PX)
        .flex_none()
        .bg(theme.border)] : []), line] : []);
    const capsWidth = caps.reduce(
      (sum, cap) => sum + Space.XS +
        Math.max(KEYCAP_MIN_WIDTH_PX, KEYCAP_PADDING_PX + textWidth(cap, KEYCAP_CHAR_WIDTH_PX)),
      caps.length ? KEYCAPS_LEAD_PX : 0);
    const lineWidth = textWidth(label, LABEL_CHAR_WIDTH_PX) + capsWidth;
    const cardHeight = card ? card.height + (hasLabelLine ? RULE_HEIGHT_PX : 0) : 0;
    const size = {
      width: Math.max(lineWidth, card?.width ?? 0) + 2 * (PADDING_X_PX + BORDER_PX),
      height: cardHeight + (hasLabelLine ? LABEL_LINE_HEIGHT_PX : 0) + 2 * BORDER_PX,
    };
    /** The zoom. Bounds come in window pixels, and styles take pixels before zoom. */
    const scale = zoom();
    const panelBounds = unzoomed(frame, scale);
    const spot = tooltipSpot(unzoomed(bounds, scale), panelBounds, side, size);
    const placed = placeAcross(box, spot, panelBounds.width)
      .id(TOOLTIP_ID);
    return spot.top === undefined ? placed.bottom(spot.bottom) : placed.top(spot.top);
  }
}

/**
 * Places a tooltip across the panel. A centered tooltip sits in a row that is centered on the control and reaches the
 * nearer edge of the panel on both sides. The tooltip's width is only estimated, and the row keeps a wrong estimate
 * from shifting the tooltip off center.
 * @param {NativeElement} box
 * @param {TooltipSpot} spot
 * @param {number} panelWidth
 */
function placeAcross(box, { left, right, center }, panelWidth) {
  if (center !== undefined) {
    const reach = Math.min(center, panelWidth - center);
    return h_flex()
      .absolute()
      .left(center - reach)
      .w(2 * reach)
      .justify_center()
      .child(box);
  }
  if (left !== undefined) {
    return box.absolute()
      .left(left);
  }
  return box.absolute()
    .right(right);
}
