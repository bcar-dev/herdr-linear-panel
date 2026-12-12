import { div } from "gpui-kit";
import { Motion } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { isDark } from "../lib/color.js";
import { Palette } from "../style.js";

/**
 * The phases of the reload button's look. At rest, the button shows a ring with the arrows. While the panel loads or
 * saves a change, the ring and the arrows take the accent color, and a halo around the ring fades in and out. The
 * arrows do not turn, because turning arrows look laggy. Then a check shows for a moment, or a warning when the load
 * failed, before the arrows come back. The loader holds the phase, and this file only draws it.
 */
export const ReloadPhase = Object.freeze({ IDLE: "idle", BUSY: "busy", DONE: "done", FAILED: "failed" });

/** The colors of the end of a load. They are fixed colors, with one shade for a dark theme and one for a light one. */
const RESULT_COLORS = Object.freeze({
  [ReloadPhase.DONE]: { dark: Palette.RELOAD_DONE_GREEN, light: Palette.RELOAD_DONE_GREEN_ON_LIGHT },
  [ReloadPhase.FAILED]: { dark: Palette.RELOAD_FAILED_AMBER, light: Palette.RELOAD_FAILED_AMBER_ON_LIGHT },
});
/** The alphas of the halo's rings, which sit one pixel apart around the button and fade from the inner ring outward. */
const HALO_ALPHAS = Object.freeze(["66", "40", "26", "14"]);
/** The halo's opacity goes from 0.15 to 1 and back every 1.2 seconds. */
const BREATH = Object.freeze({ from: 0.15, to: 1, period: 1200 });
const BORDER_PX = 1;
/** A color with alpha is "#rrggbbaa". The halo keeps this many characters of the accent and adds its own alpha. */
const RGB_LENGTH = "#rrggbb".length;
const HALO_ID = "reload-halo";

/**
 * Returns the color a phase gives the ring and the glyph, or null at rest.
 * @param {Theme} theme
 * @param {string} phase
 */
export function phaseColor(theme, phase) {
  if (phase === ReloadPhase.BUSY) return theme.accent;
  const pair = RESULT_COLORS[/** @type {keyof typeof RESULT_COLORS} */ (phase)];
  if (!pair) return null;
  return /** @type {Color} */ (isDark(theme.background) ? pair.dark : pair.light);
}

/**
 * Returns the glyph a phase shows in place of the arrows. At rest and while busy, it returns `name`, the arrows' own
 * glyph.
 * @param {string} phase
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
  const solid = color.slice(0, RGB_LENGTH);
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
        .border_color(/** @type {Color} */ (`${solid}${alpha}`));
    }));
}
