// Tooltips of the panel's own, since Herdr's are text only: a control's name and its shortcut as keys
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { Side } from "../enums.js";
import { isMac } from "../tracker.js";
import { KEYCAP_MIN_WIDTH_PX, KEYCAP_SIDE_PADDING_PX, keycaps, zoom } from "../ui.js";
import { capHeld } from "../lib/keys.js";
import { textWidth, tooltipSpot, unzoomed } from "../lib/placement.js";
import { Radius, Space, Text } from "../style.js";

const KEYCAPS_LEAD_PX = 5;
const KEYCAP_CHAR_WIDTH_PX = 7;
const KEYCAP_PADDING_PX = 2 * KEYCAP_SIDE_PADDING_PX;
const LABEL_CHAR_WIDTH_PX = 6.3;
export const TOOLTIP_DELAY_MS = 1000;
const TOOLTIP_FRAME_HEIGHT_PX = 28;
const TOOLTIP_FRAME_WIDTH_PX = 20;
const TOOLTIP_WARM_MS = 500;

/** @type {(keyof KeyEvent["modifiers"])[]} */
const MODIFIER_NAMES = ["shift", "control", "alt", "platform", "function"];
const NOTHING_HELD = Object.freeze({
  modifiers: Object.freeze({ shift: false, control: false, alt: false, platform: false, function: false }), key: null,
});

export class Hints {
  /** @type {Tooltip | null} */
  tooltip = null;
  /** @type {Tooltip | null} */
  #waiting = null;
  /**
   * The tooltips of the render under way
   * @type {Set<string>}
   */
  #drawnIds = new Set();
  // Until this time, hovering a control shows its tooltip right away
  #noDelayUntil = 0;
  /** @type {string | null} */
  #hovered = null;
  /** @type {string | null} */
  #pressed = null;

  /**
   * `covered()` says whether something is open over the panel (a popup): the pointer is then taken from the controls
   * beneath it, which are told it left without its having left them, and a pressed control stays pressed
   * @param {() => boolean} [covered]
   */
  constructor(covered = () => false) { this.#covered = covered; }
  #covered;

  begin() { this.#drawnIds = new Set(); }

  /** @type {{ modifiers: KeyEvent["modifiers"], key: string | null }} */
  held = NOTHING_HELD;

  forgetKeys() {
    this.held = NOTHING_HELD;
  }

  /**
   * The panel never hears the keys let go while a popup has the keyboard. A pointer move tells which modifiers are
   * down, so the hints read them again and count any other key as let go
   * @param {KeyEvent["modifiers"]} modifiers
   * @param {Context} context
   */
  pointerMoved(modifiers, context) {
    const { held } = this;
    if (held.key === null && MODIFIER_NAMES.every((name) => held.modifiers[name] === modifiers[name])) return;
    this.keys(modifiers, null, context);
  }

  /**
   * @param {KeyEvent["modifiers"]} modifiers
   * @param {string | null} key the key that went down, null when it went up or only a modifier changed
   * @param {Context} context
   */
  keys(modifiers, key, context) {
    this.held = { modifiers, key };
    if (this.tooltip?.caps.length) context.notify();
  }

  /** A control that went away while the pointer was on it is never told the pointer left */
  showing() {
    if (this.tooltip && !this.#drawnIds.has(this.tooltip.id)) this.tooltip = null;
    if (this.#waiting && !this.#drawnIds.has(this.#waiting.id)) this.#waiting = null;
    return this.tooltip;
  }

  /**
   * The element needs an id. Pass `id` to tell tooltips apart when several controls share a label. `body(theme)`
   * draws more above the label, or answers null for nothing. Under a body, an empty label leaves the tooltip to the
   * body alone. An element takes one hover handler and the tooltip needs it, so the tooltip's handler runs `hover` for
   * the element's own use
   * @param {NativeElement} element
   * @param {string} label
   * @param {{
   *   caps?: string[], side?: Tooltip["side"], id?: string, body?: Tooltip["body"],
   *   hover?: (hovered: boolean, context: Context) => void,
   * }} options
   */
  on(element, label, { caps = [], side = Side.BELOW, id = label, body, hover } = {}) {
    this.#drawnIds.add(id);
    return element
      .on_mouse_down("left", (_event, context) => this.#press(id, context))
      .on_mouse_move((event, context) => {
        if (this.#pressed === id || this.tooltip?.id === id || this.#waiting?.id === id) return;
        const tooltip = { id, label, caps, side, body, bounds: event.bounds };
        if (this.tooltip || Date.now() < this.#noDelayUntil) {
          this.#waiting = null;
          this.tooltip = tooltip;
          context.notify();
          return;
        }
        this.#waiting = tooltip;
        context.timer.after(TOOLTIP_DELAY_MS, (context) => {
          // Still the same visit of the pointer: it has not left, nor left and come back
          if (this.#waiting !== tooltip) return;
          this.#waiting = null;
          this.tooltip = tooltip;
          context.notify();
        });
      })
      .on_hover((hovered, context) => {
        hover?.(hovered, context);
        if (hovered) { this.#hovered = id; return; }
        if (this.#hovered === id) this.#hovered = null;
        if (this.#pressed === id && !this.#covered()) this.#pressed = null;
        if (this.#waiting?.id === id) this.#waiting = null;
        if (this.tooltip?.id !== id) return;
        this.tooltip = null;
        this.#noDelayUntil = Date.now() + TOOLTIP_WARM_MS;
        context.notify();
      });
  }

  /**
   * @param {string} id
   * @param {Context} context
   */
  #press(id, context) {
    this.#pressed = id;
    this.#waiting = null;
    this.#noDelayUntil = 0;
    if (this.tooltip) { this.tooltip = null; context.notify(); }
  }

  /**
   * A control gives this to its own press handler, since that one stops the press and the tooltip's own never sees it
   * @param {Context} context
   */
  press(context) {
    if (this.#hovered) this.#press(this.#hovered, context);
  }

  clear() {
    this.tooltip = this.#waiting = null;
    this.#noDelayUntil = 0;
  }

  /**
   * Drawn inside the panel: a mod cannot draw outside its block. `frame` is the panel's bounds
   * @param {Theme} theme
   * @param {Bounds} frame
   */
  draw(theme, frame) {
    // There is one: the panel draws it only when `showing` answered it
    const { label, caps, side, bounds, body } = /** @type {Tooltip} */ (this.tooltip);
    const card = body?.(theme) ?? null;
    const lined = !card || label !== "";
    const line = h_flex()
      .h(26)
      .flex_none()
      .gap(Space.M)
      .items_center()
      .child(div()
        .flex_none()
        .child(label))
      .when(card !== null, (element) => element.child(div()
        .flex_1()))
      .when(caps.length > 0,
        (element) => element.child(keycaps(theme, caps, (cap) => capHeld(cap, this.held, isMac()))));
    const box = v_flex()
      .px(9)
      .flex_none()
      .rounded(Radius.CARD)
      .bg(theme.popover)
      .border_1()
      .border_color(theme.border)
      .shadow_md()
      .text_size(Text.SMALL)
      .text_color(theme.foreground)
      .children(card ? [card.element] : [])
      .children(lined ? [...(card ? [div()
        .h(1)
        .flex_none()
        .bg(theme.border)] : []), line] : []);
    const lineWidth = textWidth(label, LABEL_CHAR_WIDTH_PX) + caps.reduce(
      (sum, cap) => sum + Space.XS +
        Math.max(KEYCAP_MIN_WIDTH_PX, KEYCAP_PADDING_PX + textWidth(cap, KEYCAP_CHAR_WIDTH_PX)),
      caps.length ? KEYCAPS_LEAD_PX : 0);
    // With the padding and the border; under a body, with its rule too
    const size = { width: Math.max(lineWidth, card?.width ?? 0) + TOOLTIP_FRAME_WIDTH_PX,
      height: (card ? card.height + (lined ? 1 : 0) : 0) + (lined ? TOOLTIP_FRAME_HEIGHT_PX : 2) };
    // The control and the panel are known in window pixels; the tooltip is placed in the pixels of a style
    const scale = zoom();
    const within = unzoomed(frame, scale);
    const { left, right, center, top, bottom } = tooltipSpot(unzoomed(bounds, scale), within, side, size);
    // Centered, the tooltip sits in the middle of a row that reaches as far on each side of the control's middle as
    // the nearer edge of the panel: its own width, which is only reckoned, does not shift it
    const reach = Math.min(center ?? 0, within.width - (center ?? 0));
    const across = center !== undefined ? h_flex()
      .absolute()
      .left(center - reach)
      .w(2 * reach)
      .justify_center()
      .child(box)
      : left !== undefined ? box.absolute()
        .left(left)
      : box.absolute()
        .right(right);
    const placed = across.id("tooltip");
    return top === undefined ? placed.bottom(bottom) : placed.top(top);
  }
}
