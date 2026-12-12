/**
 * Returns the ids in `order` between `from` and `to`, both included, whichever of the two comes first. It returns only
 * `to` when either is missing from `order`.
 * @param {string[]} order
 * @param {string} from
 * @param {string} to
 */
function span(order, from, to) {
  const fromAt = order.indexOf(from);
  const toAt = order.indexOf(to);
  return fromAt < 0 || toAt < 0 ? [to] : order.slice(Math.min(fromAt, toAt), Math.max(fromAt, toAt) + 1);
}

export class Selection {
  /** @private @type {Set<string>} */
  ids = new Set();
  /** @private @type {string | null} */
  anchor = null;

  count() { return this.ids.size; }
  /** @param {string} id */
  has(id) { return this.ids.has(id); }
  list() { return [...this.ids]; }

  /**
   * Ticks or unticks the issue. With `extend`, it ticks the range from the last box clicked instead. `order` lists the
   * ids as the list shows them, across all groups. A range needs a tick to start from, so while nothing is ticked, the
   * last box clicked is ignored.
   * @param {string} id
   * @param {boolean} extend
   * @param {string[]} order
   */
  click(id, extend, order) {
    if (extend && this.anchor && this.ids.size > 0) {
      for (const other of span(order, this.anchor, id)) {
        this.ids.add(other);
      }
    } else if (this.ids.has(id)) {
      this.ids.delete(id);
    } else {
      this.ids.add(id);
    }
    this.anchor = id;
  }

  clear() { this.ids.clear(); }

  /** @param {string[]} ids */
  untick(ids) {
    for (const id of ids) {
      this.ids.delete(id);
    }
  }

  /** @param {{ has(id: string): boolean }} loaded */
  keepOnly(loaded) {
    for (const id of this.ids) {
      if (!loaded.has(id)) this.ids.delete(id);
    }
  }
}
