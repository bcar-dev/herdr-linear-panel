import { closeOverlay } from "herdr";
import { popups } from "../channel.js";
import { zoom } from "../focus.js";

const PAGE_DELAY_MS = 140;

/**
 * Opens and closes the page a menu shows beside itself. The page opens when the pointer rests on one of the menu's
 * entries, and closes when the pointer moves to another entry.
 */
export class SubmenuHost {
  /** @type {{ entryId: string, overlay: string } | null} */
  page = null;
  /**
   * The entry the pointer rests on. It is undefined before the pointer rests on an entry, and again once the pointer
   * leaves the menu.
   * @type {string | null | undefined}
   * @private
   */
  restedEntryId;
  /** @private @type {Bounds | undefined} */
  restedEntryBounds;
  /** @type {Bounds | undefined} */
  menuBounds;
  /** @private */
  measuredAtZoom = zoom();
  /** @private */
  placedAtZoom = zoom();
  /** @private @type {((bounds?: Bounds) => string) | null} */
  openPage = null;
  /** @private */
  restedOpensPage = false;

  /** @param {{ bounds: Bounds }} event */
  noteMenuBounds = (event) => { this.menuBounds = event.bounds; this.measuredAtZoom = zoom(); };

  /**
   * Opens the page of the entry the pointer rests on, after PAGE_DELAY_MS. An entry whose `openPage` is null opens no
   * page, and only closes the open one. `openPage(bounds)` opens the page and returns its overlay.
   * @param {string | null} id
   * @param {Bounds} bounds
   * @param {((bounds?: Bounds) => string) | null} openPage
   * @param {Context} context
   */
  rest(id, bounds, openPage, context) {
    this.restedEntryBounds = bounds;
    this.measuredAtZoom = zoom();
    if (this.restedEntryId === id) return;
    this.restedEntryId = id;
    this.restedOpensPage = openPage !== null;
    context.notify();
    context.timer.after(PAGE_DELAY_MS, (context) => {
      if (this.restedEntryId === id) this.turnTo(id, openPage, context);
    });
  }

  /**
   * Clears the highlight when the pointer leaves the menu, except from an entry that opens a page, because the pointer
   * is then on its way to that page.
   * @param {Context} context
   */
  leave(context) {
    if (this.page || this.restedEntryId === undefined || this.restedOpensPage) return;
    this.restedEntryId = undefined;
    context.notify();
  }

  highlightedEntryId() {
    return this.restedEntryId === undefined ? this.page?.entryId ?? null : this.restedEntryId;
  }

  /**
   * Opens the page of the entry `id` in place of the open one. An open page of the same entry stays open. Herdr may
   * have closed that page itself, because Escape closes the popup on top, and the page then opens again.
   * @param {string | null} id
   * @param {((bounds?: Bounds) => string) | null} openPage
   * @param {Context} context
   */
  turnTo(id, openPage, context) {
    if (this.page?.entryId === id && popups()
      .includes(this.page.overlay)) {
      return;
    }
    this.close();
    this.openPage = openPage;
    this.placedAtZoom = zoom();
    this.page = id !== null && openPage ? { entryId: id, overlay: openPage(this.entryAcrossMenu()) } : null;
    context.notify();
  }

  /**
   * Opens the page again next to its menu after a zoom change. Herdr keeps a popup where it opened and scales it from
   * its top left corner, so the page moves away from the menu. The reopening waits for a timer of zero delay, because
   * no popup opens while another is being laid out.
   * @param {Context} context
   */
  followZoom(context) {
    if (this.page && zoom() !== this.placedAtZoom) {
      context.timer.after(0, (context) => this.reopenAgainstMenu(context));
    }
  }

  /** @private @param {Context} context */
  reopenAgainstMenu(context) {
    const currentZoom = zoom();
    const ratio = currentZoom / this.measuredAtZoom;
    const { menuBounds: menu, page } = this;
    if (!page || currentZoom === this.placedAtZoom) return;
    if (menu && ratio !== 1) {
      /** @param {Bounds} bounds */
      const scaled = (bounds) => ({
        x: menu.x + (bounds.x - menu.x) * ratio,
        y: menu.y + (bounds.y - menu.y) * ratio,
        width: bounds.width * ratio,
        height: bounds.height * ratio,
      });
      if (this.restedEntryBounds) this.restedEntryBounds = scaled(this.restedEntryBounds);
      this.menuBounds = scaled(menu);
      this.measuredAtZoom = currentZoom;
    }
    this.close();
    this.turnTo(page.entryId, this.openPage, context);
  }

  /** @private */
  entryAcrossMenu() {
    const entry = this.restedEntryBounds;
    const menu = this.menuBounds;
    return entry && menu ? { ...entry, x: menu.x, width: menu.width } : entry;
  }

  close() {
    if (this.page) closeOverlay(this.page.overlay);
    this.page = null;
  }
}
