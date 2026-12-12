const DRAG_THRESHOLD_PX = 5;

/**
 * One drag of an issue to another group. A drag lasts from a press on a row to the next release. The panel passes the
 * pointer's events to it.
 */
export class Drag {
  /** @type {string | null} */
  pressed = null;
  /**
   * The group the issue would move to. It is null while the pointer is over the pressed issue's own group.
   * @type {string | null}
   */
  targetGroup = null;
  /**
   * The point where the carried issue is drawn, in panel coordinates. It stays null until the pointer moves
   * DRAG_THRESHOLD_PX pixels from the press.
   * @type {Point | null}
   */
  ghost = null;
  /**
   * The point of the press, in window coordinates.
   * @type {Point | null}
   * @private
   */
  pressedAt = null;
  /**
   * `press` sets it, and `settle` reads and clears it.
   * @private
   */
  pressedOnRow = false;

  isCarrying() { return this.ghost !== null; }

  /**
   * Records a press on the row of the issue `id`. It first cancels any drag whose release the panel never saw.
   * @param {string} id
   * @param {Point} at
   */
  press(id, at) {
    this.cancel();
    this.pressed = id;
    this.pressedAt = at;
    this.pressedOnRow = true;
  }

  /**
   * Cancels a drag that no row's press began. The panel calls it on every press, after a row's `press`. A press off the
   * rows cancels a drag that was released outside the panel. The panel never saw that release, so without this call the
   * drag would drop the issue on a later, unrelated release.
   */
  settle() {
    if (!this.pressedOnRow) this.cancel();
    this.pressedOnRow = false;
  }

  cancel() {
    const hadPress = this.pressed !== null;
    this.pressed = null;
    this.targetGroup = null;
    this.ghost = null;
    return hadPress;
  }

  /**
   * Returns whether the target group changed.
   * @param {string} group
   * @param {boolean} isOwnGroup
   */
  aim(group, isOwnGroup) {
    const targetGroup = isOwnGroup ? null : group;
    if (this.pressed === null || targetGroup === this.targetGroup) return false;
    this.targetGroup = targetGroup;
    return true;
  }

  /**
   * Returns whether the carried issue moved.
   * @param {Point} windowPoint
   * @param {Point} panelPoint
   */
  follow(windowPoint, panelPoint) {
    if (this.pressed === null) return false;
    const from = this.pressedAt;
    if (this.ghost === null && from
      && Math.hypot(windowPoint.x - from.x, windowPoint.y - from.y) < DRAG_THRESHOLD_PX) {
      return false;
    }
    this.ghost = panelPoint;
    return true;
  }

  /** @param {string} id */
  clicked(id) { return this.pressed === id && this.ghost === null; }

  drop() {
    const pressed = this.pressed;
    this.cancel();
    return pressed;
  }
}
