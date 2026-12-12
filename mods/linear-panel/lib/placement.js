import { Side } from "../enums.js";
import { AT_POINTER } from "../herdr-names.js";
import { Space } from "../style.js";

const FIT_CHARACTER_WIDTH_PX = 7;
const OVERFLOW_TOLERANCE_PX = 8;
export const CONTROL_GAP_PX = Space.S;
export const EDGE_MARGIN_PX = 4;
export const SUBMENU_GAP_PX = 12;
const TEXT_CHARACTER_WIDTH_PX = 6;

/**
 * Estimates the width of a text from its length, since the runtime cannot measure text. `characterPx` is the average
 * width of a character in pixels. By default it is the width of a character in the cards' text.
 * @param {string} text
 * @param {number} [characterPx]
 */
export function textWidth(text, characterPx = TEXT_CHARACTER_WIDTH_PX) {
  return characterPx * text.length;
}

/**
 * @param {Bounds | undefined} frame
 * @param {number} width
 */
function rightLimit(frame, width) {
  return frame ? frame.x + frame.width - width - EDGE_MARGIN_PX : Infinity;
}

/**
 * Returns where a popup opens, in window pixels. Herdr cuts a popup off at the window's edge, so `place` moves a popup
 * back inside the panel when it would pass the panel's right or bottom edge. Beside a menu entry, the popup opens on
 * the entry's right when there is room. Otherwise it opens on the entry's left when the window has room there, as a
 * submenu does. Its first row is level with the entry. Without a point or a frame, it opens at the pointer.
 * @param {Where} where
 * @param {number} width
 * @param {number} height
 */
export function place({ point, frame, beside, below, above, narrow, gap, lead } = {}, width, height) {
  if (above) {
    return { x: Math.max(frame?.x ?? 0, Math.min(above.x, rightLimit(frame, width))),
      y: Math.max(frame?.y ?? 0, above.y - (gap ?? CONTROL_GAP_PX) - height) };
  }
  if (below) {
    const bottom = frame ? frame.y + frame.height : Infinity;
    return { x: Math.max(frame?.x ?? 0, Math.min(below.x, rightLimit(frame, width))),
      y: Math.max(frame?.y ?? 0, Math.min(below.y + below.height + (gap ?? CONTROL_GAP_PX), bottom - height)) };
  }
  if (beside && narrow) {
    const bottom = frame ? frame.y + frame.height : Infinity;
    return { x: Math.min(beside.x + beside.width + SUBMENU_GAP_PX, rightLimit(frame, width)),
      y: Math.max(frame?.y ?? 0, Math.min(beside.y - CONTROL_GAP_PX, bottom - height)) };
  }
  if (beside) {
    const apart = gap ?? SUBMENU_GAP_PX;
    const right = beside.x + beside.width + apart;
    const left = beside.x - apart - width;
    const fits = !frame || right + width <= frame.x + frame.width + OVERFLOW_TOLERANCE_PX;
    const bottom = frame ? frame.y + frame.height : Infinity;
    const top = lead === undefined ? beside.y - CONTROL_GAP_PX : beside.y + beside.height / 2 - lead;
    return { x: fits || left < 0 ? right : left, y: Math.max(frame?.y ?? 0, Math.min(top, bottom - height)) };
  }
  if (!point || !frame) return AT_POINTER;
  return {
    x: Math.max(frame.x, Math.min(point.x, frame.x + frame.width - width)),
    y: Math.max(frame.y, Math.min(point.y, frame.y + frame.height - height)),
  };
}

/**
 * Returns the side a list opens on and how many of its rows show. `room` is the space below and above the control.
 * @param {{ below: number, above: number }} room
 * @param {number} rows
 * @param {number} rowHeight
 * @param {number} chromeHeight The height the popup takes besides its rows.
 * @param {number} minRows
 * @return {{ side: Exclude<Side, "right">, visible: number }}
 */
export function listFit({ below, above }, rows, rowHeight, chromeHeight, minRows) {
  const full = chromeHeight + rows * rowHeight;
  if (full <= below) return { side: Side.BELOW, visible: rows };
  if (full <= above) return { side: Side.ABOVE, visible: rows };
  const side = below >= above ? Side.BELOW : Side.ABOVE;
  const fits = Math.floor((Math.max(below, above) - chromeHeight) / rowHeight);
  return { side, visible: Math.min(rows, Math.max(Math.min(minRows, rows), fits)) };
}

/**
 * Returns the side of the control that a popup of `height` opens on. `control` and `frame` are in window pixels, and
 * `height` is in style pixels.
 * @param {Bounds} control
 * @param {Bounds} frame
 * @param {number} height
 * @param {number} zoom
 * @return {Exclude<Side, "right">}
 */
export function sideOf(control, frame, height, zoom) {
  const below = (frame.y + frame.height - control.y - control.height) / zoom - CONTROL_GAP_PX;
  const above = (control.y - frame.y) / zoom - CONTROL_GAP_PX;
  return height <= below || (height > above && below >= above) ? Side.BELOW : Side.ABOVE;
}

/**
 * @param {string[]} labels
 * @param {number} besideLabelPx
 * @param {number} minPx
 * @param {number} maxPx
 */
export function fitWidth(labels, besideLabelPx, minPx, maxPx) {
  return Math.max(minPx, Math.min(maxPx,
    besideLabelPx + Math.max(0, ...labels.map((label) => textWidth(label, FIT_CHARACTER_WIDTH_PX)))));
}

/**
 * @param {Bounds} bounds
 * @param {number} zoom
 * @return {Bounds}
 */
export function unzoomed({ x, y, width, height }, zoom) {
  return { x: x / zoom, y: y / zoom, width: width / zoom, height: height / zoom };
}

/**
 * Returns where a tooltip sits in the panel, in style pixels. Vertically, `top` is an offset from the panel's top and
 * `bottom` is an offset from its bottom. The tooltip uses `bottom` when `side` is above, or when the panel has no room
 * under the control. Horizontally, `center` is an offset from the panel's left edge. The tooltip sits against `left`
 * or `right` instead when it would pass that edge if centered.
 * @param {Bounds} bounds
 * @param {Bounds} frame
 * @param {Side} side
 * @param {{ width: number, height: number }} size
 * @return {TooltipSpot}
 */
export function tooltipSpot(bounds, frame, side, { width, height }) {
  if (side === Side.RIGHT) {
    const room = frame.width - width - EDGE_MARGIN_PX;
    const middle = bounds.y - frame.y + bounds.height / 2;
    return { left: Math.max(EDGE_MARGIN_PX, Math.min(bounds.x + bounds.width + CONTROL_GAP_PX - frame.x, room)),
      top: Math.max(EDGE_MARGIN_PX, Math.min(middle - height / 2, frame.height - height - EDGE_MARGIN_PX)) };
  }
  const middle = bounds.x + bounds.width / 2 - frame.x;
  const bottom = frame.y + frame.height;
  const across = middle - width / 2 < EDGE_MARGIN_PX ? { left: EDGE_MARGIN_PX }
    : middle + width / 2 > frame.width - EDGE_MARGIN_PX ? { right: EDGE_MARGIN_PX }
    : { center: middle };
  const above = side === Side.ABOVE || bounds.y + bounds.height + CONTROL_GAP_PX + height + EDGE_MARGIN_PX > bottom;
  const along = above
    ? { bottom: bottom - bounds.y + CONTROL_GAP_PX }
    : { top: bounds.y - frame.y + bounds.height + CONTROL_GAP_PX };
  return { ...across, ...along };
}
