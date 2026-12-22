const CUSTOM_VIEWS_MAX = 3;
/**
 * A view's id is a UUID, or the short id that ends the view's link after its name:
 * `https://linear.app/acme/view/team-bugs-1a2b3c4d5e6f`. The id alone matches too.
 */
const VIEW_ID = /(?:^|\/view\/)(?:[^/?#]*?-)??([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-z]+)(?:[/?#]|$)/i;
const COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Reads one entry: a view's link or id, or an object that also gives the view's color.
 * @param {unknown} entry
 */
function readEntry(entry) {
  const { view, color } = typeof entry === "object" && entry !== null
    ? /** @type {{ view?: unknown, color?: unknown }} */ (entry) : { view: entry };
  const id = typeof view === "string" ? VIEW_ID.exec(view.trim())?.[1] : undefined;
  const isColor = typeof color === "string" && COLOR.test(color);
  const problem = !id ? `The custom_views setting takes links to Linear views, not: ${view}`
    : color !== undefined && !isColor ? `The custom_views setting takes colors written "#rrggbb", not: ${color}`
    : null;
  return { id, color: isColor ? /** @type {Color} */ (color) : null, problem };
}

/**
 * Reads the `custom_views` setting, a list of views. People write it by hand, so a wrong entry or color gives a problem
 * to show, and the rest still counts.
 * @param {unknown} setting
 * @return {{ views: CustomViewSetting[], problem: string | null }}
 */
export function readCustomViews(setting = []) {
  if (!Array.isArray(setting)) {
    return { views: [], problem: "The custom_views setting must be a list of links to Linear views." };
  }
  const entries = setting.map(readEntry);
  const views = entries.flatMap(({ id, color }, nth) =>
    (id && entries.findIndex((entry) => entry.id === id) === nth ? [{ id, color }] : []));
  const problem = entries.find((entry) => entry.problem)?.problem
    ?? (views.length > CUSTOM_VIEWS_MAX
      ? `The custom_views setting takes ${CUSTOM_VIEWS_MAX} views at most, so only the first ${CUSTOM_VIEWS_MAX} show.`
      : null);
  return { views: views.slice(0, CUSTOM_VIEWS_MAX), problem };
}
