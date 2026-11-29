// One drag of an issue to another group. A drag lives from a press on a row to the next release; the panel feeds it
// the pointer's events

const DRAG_THRESHOLD_PX = 5;

export class Drag {
  /** @type {string | null} */
  pressed = null;
  /**
   * Null while the pointer is over the pressed issue's own group
   * @type {string | null}
   */
  targetGroup = null;
  /**
   * Where the carried issue is drawn, in panel coordinates. Null until the pointer moves DRAG_THRESHOLD_PX
   * @type {Point | null}
   */
  ghost = null;
  /**
   * In window coordinates
   * @type {Point | null}
   * @private
   */
  pressedAt = null;
  /**
   * Set by `press`, read and cleared by `settle`
   * @private
   */
  pressedOnRow = false;

  isCarrying() { return this.ghost !== null; }

  /**
   * @param {string} id
   * @param {Point} at
   */
  press(id, at) {
    // Drops any drag whose release the panel never saw
    this.cancel();
    this.pressed = id;
    this.pressedAt = at;
    this.pressedOnRow = true;
  }

  /**
   * Cancels a drag that no row's press began. The panel calls this on every press, after a row's `press`. A press off
   * the rows cancels a drag released outside the panel, which never saw that release and would otherwise drop the issue
   * on a later, unrelated one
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
   * Returns whether the target group changed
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
   * Returns whether the carried issue moved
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
