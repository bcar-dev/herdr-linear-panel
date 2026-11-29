// The page a menu opens beside itself when the pointer rests on one of its entries, and closes when it moves to another
import { closeOverlay } from "herdr";
import { popups } from "../channel.js";
import { zoom } from "../ui.js";

const PAGE_DELAY_MS = 140;

export class SubmenuHost {
  /** @type {{ entryId: string, overlay: string } | null} */
  page = null;
  /**
   * Undefined before the pointer rests on an entry, and again once it leaves the menu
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
   * Opens the page of the entry the pointer rests on. An entry that opens no page (`openPage` null) only closes the
   * open one. `openPage(bounds)` opens the page and returns its overlay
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
   * Clears the highlight when the pointer leaves the menu, except on an entry that opens a page: the pointer is then on
   * its way to that page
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
   * @param {string | null} id
   * @param {((bounds?: Bounds) => string) | null} openPage
   * @param {Context} context
   */
  turnTo(id, openPage, context) {
    // Herdr may have closed the page itself (Escape closes the popup on top): then it opens again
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
   * Opens the page again against its menu. On a zoom change, Herdr keeps a popup where it opened and scales it from its
   * top left corner: the page drifts from the menu, so it opens again against it. It waits a tick, because no popup
   * opens while another is laid out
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
