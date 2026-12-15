import { v_flex } from "gpui-base";
import { Radius, Text } from "../style.js";

/** The height of a tooltip's line of text, the logo's tooltip included. */
export const TOOLTIP_LINE_HEIGHT_PX = 26;
/** The padding on each side of a tooltip's text. */
export const TOOLTIP_PADDING_X_PX = 9;

/**
 * Draws the card of a tooltip, without its content. The panel's tooltips sit on the theme's popover color. The logo's
 * tooltip sits on the theme's background color, like Herdr's own tooltips in the top bar.
 * @param {Theme} theme
 * @param {Color} [background]
 */
export function tooltipBox(theme, background = theme.popover) {
  return v_flex()
    .px(TOOLTIP_PADDING_X_PX)
    .flex_none()
    .rounded(Radius.CARD)
    .bg(background)
    .border_1()
    .border_color(theme.border)
    .shadow_md()
    .text_size(Text.SMALL)
    .text_color(theme.foreground);
}

/**
 * Decides when a tooltip shows. A tooltip shows once the pointer has rested `delayMs` on its control. Once a tooltip
 * has shown, the next one shows at once while another shows, or within `warmMs` after it closed, so that the pointer
 * can run along a row of controls. A press drops the tooltips until the pointer comes back.
 *
 * Each tooltip is an object with an id. The timer compares tooltips by identity, so the caller makes a new object on
 * each visit, and a wait started on an earlier visit cannot show the tooltip.
 * @template {{ id: string }} T
 */
export class TooltipTimer {
  /** @type {T | null} */
  shown = null;
  /** @private @type {T | null} */
  waiting = null;
  /**
   * Until this time, a tooltip shows at once.
   * @private
   */
  noDelayUntil = 0;

  /**
   * @param {number} delayMs
   * @param {number} [warmMs]
   */
  constructor(delayMs, warmMs = 0) {
    this.delayMs = delayMs;
    this.warmMs = warmMs;
  }

  /**
   * Returns true when the tooltip of `id` shows or waits for its delay.
   * @param {string} id
   */
  has(id) {
    return this.shown?.id === id || this.waiting?.id === id;
  }

  /**
   * Shows `tip` after the delay, or at once while warm. The pointer rested on its control.
   * @param {T} tip
   * @param {Context} context
   */
  rest(tip, context) {
    if (this.shown || Date.now() < this.noDelayUntil) {
      this.waiting = null;
      this.shown = tip;
      context.notify();
      return;
    }
    this.waiting = tip;
    context.timer.after(this.delayMs, (later) => {
      if (this.waiting !== tip) return;
      this.waiting = null;
      this.shown = tip;
      later.notify();
    });
  }

  /**
   * Drops the tooltip of `id`, whose control the pointer left. A tooltip that showed keeps the next one warm.
   * @param {string} id
   * @param {Context} context
   */
  leave(id, context) {
    if (this.waiting?.id === id) this.waiting = null;
    if (this.shown?.id !== id) return;
    this.shown = null;
    this.noDelayUntil = Date.now() + this.warmMs;
    context.notify();
  }

  /**
   * Drops every tooltip and the warmth, as a press does. Without a context, nothing is redrawn, for a caller that
   * redraws anyway.
   * @param {Context} [context]
   */
  cancel(context) {
    this.waiting = null;
    this.noDelayUntil = 0;
    if (!this.shown) return;
    this.shown = null;
    context?.notify();
  }

  /**
   * Drops the tooltips whose control is not drawn, because a control removed while the pointer was on it gets no
   * leave event.
   * @param {(id: string) => boolean} isDrawn
   */
  keep(isDrawn) {
    if (this.shown && !isDrawn(this.shown.id)) this.shown = null;
    if (this.waiting && !isDrawn(this.waiting.id)) this.waiting = null;
  }
}
