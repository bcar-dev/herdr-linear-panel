import { div } from "gpui-kit";
import { ReloadPhase } from "../enums.js";
import { Motion } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { isDark, withAlpha } from "../lib/color.js";
import { BORDER_PX, Palette } from "../style.js";

/** The colors of the end of a load. They are fixed colors, with one shade for a dark theme and one for a light one. */
const RESULT_COLORS = Object.freeze({
  [ReloadPhase.DONE]: { dark: Palette.RELOAD_DONE_GREEN, light: Palette.RELOAD_DONE_GREEN_ON_LIGHT },
  [ReloadPhase.FAILED]: { dark: Palette.RELOAD_FAILED_AMBER, light: Palette.RELOAD_FAILED_AMBER_ON_LIGHT },
});
/** The alphas of the halo's rings, which sit one pixel apart around the button and fade from the inner ring outward. */
const HALO_ALPHAS = Object.freeze([0.4, 0.25, 0.15, 0.08]);
/** The halo's opacity goes from 0.15 to 1 and back every 1.2 seconds. */
const BREATH = Object.freeze({ from: 0.15, to: 1, period: 1200 });
export const HALO_ID = "reload-halo";

/**
 * Returns the color a phase gives the ring and the glyph, or null at rest.
 * @param {Theme} theme
 * @param {ReloadPhase} phase
 * @return {Color | null}
 */
export function phaseColor(theme, phase) {
  if (phase === ReloadPhase.BUSY) return theme.accent;
  if (phase === ReloadPhase.IDLE) return null;
  const pair = RESULT_COLORS[phase];
  return isDark(theme.background) ? pair.dark : pair.light;
}

/**
 * Returns the glyph a phase shows in place of the arrows. At rest and while busy, it returns `name`, the arrows' own
 * glyph.
 * @param {ReloadPhase} phase
 * @param {string} name
 */
export function phaseGlyph(phase, name) {
  if (phase === ReloadPhase.DONE) return Icon.CHECK;
  if (phase === ReloadPhase.FAILED) return Icon.TRIANGLE_ALERT;
  return name;
}

/**
 * Draws the halo around a round button of `size` while the panel works. The button must use relative positioning. A
 * child's offsets start inside the button's border, so each ring's offset adds the border's width to put the ring
 * outside the border.
 * @param {Color} color
 * @param {number} size
 */
export function reloadHalo(color, size) {
  return div()
    .id(HALO_ID)
    .absolute()
    .top(0)
    .left(0)
    .size_full()
    .loop(Motion.OPACITY, BREATH)
    .children(HALO_ALPHAS.map((alpha, nth) => {
      const past = nth + 1;
      return div()
        .absolute()
        .top(-(past + BORDER_PX))
        .left(-(past + BORDER_PX))
        .size(size + 2 * past)
        .rounded_full()
        .border_1()
        .border_color(withAlpha(color, alpha));
    }));
}
