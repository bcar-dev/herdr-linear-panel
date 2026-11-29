// Colors as the API and the theme give them: "#rrggbb", with an optional alpha. A function given anything else returns
// it unchanged, unless its comment says otherwise

const ALPHA_OFFSET = 7;
const CHANNEL_MAX = 255;
const DARK_LUMA_BELOW = 128;
const HEX_CHANNEL_CHARS = 2;
const HEX_RADIX = 16;
const LUMA_BLUE = 0.114;
const LUMA_GREEN = 0.587;
const LUMA_RED = 0.299;

/**
 * @param {Color} color
 * @param {number} alpha 0 to 1, replacing the color's own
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
 * Keeps the alpha
 * @param {Color} color
 * @param {number} amount 0.32 raises each channel by 32 %, up to 255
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
 * Tells whether a color is dark, by luma, which weighs green most and blue least, as the eye does. Anything but a color
 * counts as dark
 * @param {Color} color
 */
export function isDark(color) {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color);
  if (!parts) return true;
  const [red = 0, green = 0, blue = 0] = parts.slice(1).map((channel) => parseInt(channel, HEX_RADIX));
  return LUMA_RED * red + LUMA_GREEN * green + LUMA_BLUE * blue < DARK_LUMA_BELOW;
}

/**
 * Keeps the alpha of `from`, and returns `from` when either is not a color
 * @param {Color} from
 * @param {Color} to
 * @param {number} amount of `to`: 0 gives `from`, 1 gives `to`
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
  const mixed = start.map((channel, nth) => Math.round(channel + ((end[nth] ?? channel) - channel) * amount)
    .toString(HEX_RADIX)
    .padStart(HEX_CHANNEL_CHARS, "0"));
  return /** @type {Color} */ (`#${mixed.join("")}${from.slice(ALPHA_OFFSET)}`);
}
