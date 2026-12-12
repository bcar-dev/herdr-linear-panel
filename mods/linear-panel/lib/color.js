/**
 * The index where a color's alpha starts. The API and the theme give colors as "#rrggbb", with an optional alpha in
 * two more digits.
 */
const ALPHA_OFFSET = 7;
const CHANNEL_MAX = 255;
const DARK_LUMA_BELOW = 128;
const HEX_CHANNEL_CHARS = 2;
const HEX_RADIX = 16;
const LUMA_BLUE = 0.114;
const LUMA_GREEN = 0.587;
const LUMA_RED = 0.299;

/**
 * Returns the color with a new alpha. Anything but a color comes back unchanged.
 * @param {Color} color
 * @param {number} alpha The new alpha, from 0 to 1. It replaces the color's own.
 * @return {Color}
 */
export function withAlpha(color, alpha) {
  if (!/^#[0-9a-f]{6}/i.test(color)) return color;
  const channel = Math.round(alpha * CHANNEL_MAX)
    .toString(HEX_RADIX)
    .padStart(HEX_CHANNEL_CHARS, "0");
  return /** @type {Color} */ (`${color.slice(0, ALPHA_OFFSET)}${channel}`);
}

/**
 * Returns the color with each channel raised, and keeps its alpha. Anything but a color comes back unchanged.
 * @param {Color} color
 * @param {number} amount The share to add to each channel, which stops at 255. For example, 0.32 raises each channel
 *   by 32 percent.
 * @return {Color}
 */
export function brighten(color, amount) {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i.exec(color);
  if (!parts) return color;
  const brighter = parts.slice(1, 4).map((channel) =>
    Math.min(CHANNEL_MAX, Math.round(parseInt(channel, HEX_RADIX) * (1 + amount)))
      .toString(HEX_RADIX)
      .padStart(HEX_CHANNEL_CHARS, "0"));
  return /** @type {Color} */ (`#${brighter.join("")}${parts[4] ?? ""}`);
}

/**
 * Returns true when a color is dark by luma. Luma weighs green most and blue least, as the eye does. Anything but a
 * color counts as dark.
 * @param {Color} color
 */
export function isDark(color) {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color);
  if (!parts) return true;
  const [red = 0, green = 0, blue = 0] = parts.slice(1).map((channel) => parseInt(channel, HEX_RADIX));
  return LUMA_RED * red + LUMA_GREEN * green + LUMA_BLUE * blue < DARK_LUMA_BELOW;
}

/**
 * Returns a mix of two colors, with the alpha of `from`. Returns `from` when either is not a color.
 * @param {Color} from
 * @param {Color} to
 * @param {number} amount The share of `to`, from 0 to 1. 0 gives `from` and 1 gives `to`.
 * @return {Color}
 */
export function mix(from, to, amount) {
  const read = (/** @type {string} */ color) =>
    /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color)
      ?.slice(1, 4)
      .map((channel) => parseInt(channel, HEX_RADIX));
  const start = read(from);
  const end = read(to);
  if (!start || !end) return from;
  const mixed = start.map((channel, nth) => Math.round(channel + (/** @type {number} */ (end[nth]) - channel) * amount)
    .toString(HEX_RADIX)
    .padStart(HEX_CHANNEL_CHARS, "0"));
  return /** @type {Color} */ (`#${mixed.join("")}${from.slice(ALPHA_OFFSET)}`);
}
