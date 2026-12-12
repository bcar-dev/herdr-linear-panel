/**
 * The mod's scale of text sizes. tests/unit/style.test.js fails on a bare number in `text_size`. Markdown's headings
 * keep sizes of their own, set in lib/markdown.js.
 */
export const Text = Object.freeze({ CAPTION: 11, SMALL: 12, BODY: 13, LARGE: 14, TITLE: 16, HEADLINE: 18 });

/** The mod's scale of gaps. tests/unit/style.test.js fails on a bare number in `gap`. */
export const Space = Object.freeze({ XXS: 2, XS: 4, S: 6, M: 8, L: 12, XL: 16, XXL: 24 });

/**
 * The mod's scale of corners, by what they round, in the order of the keys: a small box, a chip, a menu's row, a
 * control, a card, and a box around a popup or the panel. SHEET rounds the layout sheet's outer corners, and a bare
 * panel's right corners are two of them. tests/unit/style.test.js fails on a bare number in `rounded*`. A corner of
 * half its control's height uses `rounded_full()`.
 */
export const Radius = Object.freeze({ MARK: 4, CHIP: 5, ROW: 6, CONTROL: 7, CARD: 8, BOX: 10, SHEET: 11 });

/** The size most icons and marks take beside text. */
export const ICON_PX = 14;
/** The size of the top-bar button's logo, 16 pixels. The logo's picture fills its whole box. */
export const BAR_ICON_PX = 16;

export const Height = Object.freeze({ ICON_BUTTON: 26, ROW: 28, MENU_ROW: 31, FIELD: 32, BUTTON: 36 });

export const Bar = Object.freeze({ BAND: 35, PADDING: 9, TEXT: 12.5 });

/**
 * The colors drawn whatever the theme. tests/unit/style.test.js fails on a hex color outside this file and
 * tracker.js.
 */
export const Palette = Object.freeze({
  /** The initials of a merge request's author or reviewer. */
  AUTHOR_FACE_BLUE: "#1d8cf0",
  /** A closed merge request. */
  CLOSED_RED: "#eb5757",
  /** The current cycle, and a merged merge request. */
  CYCLE_BLUE: "#5e6ad2",
  /** What has no color of its own, such as a state, a team or a draft merge request. */
  NEUTRAL_GREY: "#8a8f98",
  /** An open merge request. */
  OPEN_GREEN: "#4cb782",
  /** The initials of a comment's author whom the tracker does not know. */
  UNKNOWN_USER_GREY: "#6b6f76",
  /** An urgent issue's mark on a dark theme. */
  URGENT_ORANGE: "#f2793a",
  /**
   * The same orange darkened to a 3:1 contrast on a white or light grey background. That is the minimum the Web
   * Content Accessibility Guidelines set for a graphic.
   */
  URGENT_ORANGE_ON_LIGHT: "#cc5f27",
  /** The reload button's check once the panel has loaded, on a dark theme. */
  RELOAD_DONE_GREEN: "#30d158",
  /** The same check on a light theme. */
  RELOAD_DONE_GREEN_ON_LIGHT: "#1f8f43",
  /** The reload button's warning when a load or a change failed, on a dark theme. */
  RELOAD_FAILED_AMBER: "#ffd60a",
  /** The same warning on a light theme. */
  RELOAD_FAILED_AMBER_ON_LIGHT: "#9a7600",
  /** A bare panel's border while the panel does not have the keyboard, so that the layout behind it shows through. */
  TRANSPARENT: "#00000000",
  WHITE: "#ffffff",
});

/**
 * Returns the theme the parts draw with, which holds Herdr's colors and some of the same colors named by purpose. The
 * result has `colors` as its prototype, not a copy of them, because the tests' stand-in theme is a Proxy and a copy
 * of a Proxy comes out empty.
 * @param {Record<string, string>} colors The theme's colors as Herdr gives them.
 * @return {Theme}
 */
export function withPurposes(colors) {
  return Object.assign(Object.create(colors), {
    danger: colors.ansi1,
    success: colors.done,
  });
}
