// The mod's scale of text sizes, gaps and corners, its fixed colors, and the theme's colors named by what they mean.
// tests/unit/style.test.js fails on a bare number in `text_size`, `gap` or `rounded*`, and on a hex color outside this
// file and tracker.js. Markdown's headings keep sizes of their own (lib/markdown.js). A corner of half its control's
// height uses `rounded_full()`

export const Text = Object.freeze({ CAPTION: 11, SMALL: 12, BODY: 13, LARGE: 14, TITLE: 16, HEADLINE: 18 });

export const Space = Object.freeze({ XXS: 2, XS: 4, S: 6, M: 8, L: 12, XL: 16, XXL: 24 });

/** By what they round: a small box, a chip, a menu's row, a control, a card, a box around a popup or the panel */
export const Radius = Object.freeze({ MARK: 4, CHIP: 5, ROW: 6, CONTROL: 7, CARD: 8, BOX: 10 });

/** The size most icons and marks take beside text */
export const ICON_PX = 14;

export const Height = Object.freeze({ ICON_BUTTON: 26, ROW: 28, MENU_ROW: 31, FIELD: 32, BUTTON: 36 });

/**
 * Herdr's tab bar (its `sheet-tabs` mod): its Files and Changes buttons sit in a band this high along the bar's bottom,
 * with this padding and text size. The panel's button copies them so it reads as one of them
 */
export const Bar = Object.freeze({ BAND: 35, PADDING: 9, TEXT: 12.5 });

/** The colors drawn whatever the theme */
export const Palette = Object.freeze({
  // A merge request author's or reviewer's initials
  AUTHOR_FACE_BLUE: "#1d8cf0",
  // A closed merge request
  CLOSED_RED: "#eb5757",
  // The current cycle, a merged merge request
  CYCLE_BLUE: "#5e6ad2",
  // What has no color of its own: a state, a team, a draft merge request
  NEUTRAL_GREY: "#8a8f98",
  // An open merge request
  OPEN_GREEN: "#4cb782",
  // The initials of a comment's author the tracker does not know
  UNKNOWN_USER_GREY: "#6b6f76",
  // An urgent issue's mark on a dark theme
  URGENT_ORANGE: "#f2793a",
  // The same orange darkened to a 3:1 contrast on a white or light grey background, the minimum WCAG asks of a graphic
  URGENT_ORANGE_ON_LIGHT: "#cc5f27",
  // A bare panel's border while it lacks the keyboard: the layout's surface shows through
  TRANSPARENT: "#00000000",
  WHITE: "#ffffff",
});

/**
 * Returns the theme as the parts draw with it: Herdr's colors, and the same ones by purpose. The result reads through
 * to `colors` because the tests' stand-in theme is a Proxy, and a copy of a Proxy comes out empty
 * @param {Record<string, string>} colors as Herdr gives them
 * @return {Theme}
 */
export function withPurposes(colors) {
  return Object.assign(Object.create(colors), {
    danger: colors.ansi1,
    success: colors.done,
  });
}
