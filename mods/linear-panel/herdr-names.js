/** Herdr names the mouse buttons in its pointer events. Herdr defines every value in this file. */
export const MouseButton = Object.freeze({ LEFT: "left", RIGHT: "right" });

/** A screen reader announces an element by its role. */
export const ElementRole = Object.freeze({
  ALERT_DIALOG: "alert_dialog", BUTTON: "button", CHECK_BOX: "check_box", DIALOG: "dialog", HEADING: "heading",
  LIST_BOX: "list_box", LIST_BOX_OPTION: "list_box_option", MENU: "menu", MENU_ITEM: "menu_item", TAB: "tab",
});

/** A text field reports these events to the handlers that `on` adds. */
export const FieldEvent = Object.freeze({ BLUR: "blur", CHANGE: "change", FOCUS: "focus", SUBMIT: "submit" });

/** The panel and its button run these commands of Herdr. */
export const HerdrCommand = Object.freeze({
  LAYOUT_HIDE: "layout.hide", LAYOUT_SELECT: "layout.select", LAYOUT_SHOW: "layout.show", PANE_FOCUS: "pane.focus",
  SPACE_NEW: "space.new",
});

/** A key bound to "linear-panel.toggle" in keys.json sends the button this command. */
export const ModCommand = Object.freeze({ TOGGLE: "toggle" });

/** Herdr draws an overlay of the kind "dialog" in the middle of the window, and one of the kind "popup" at `at`. */
export const OverlayKind = Object.freeze({ DIALOG: "dialog", POPUP: "popup" });

/** With the frame "none", Herdr draws no box around an overlay, and the mod draws its own. */
export const OverlayFrame = Object.freeze({ NONE: "none" });

/** An overlay opened at this place opens at the pointer. */
export const AT_POINTER = "pointer";

/** The style properties that an element's `transition` or `loop` animates. */
export const Motion = Object.freeze({ HEIGHT: "height", LEFT: "left", OPACITY: "opacity" });

export const Easing = Object.freeze({ EASE_OUT: "ease-out" });

/** A popup's anchor is the point where the popup's content is pinned to its trigger. */
export const PopupAnchor = Object.freeze({ TOP_CENTER: "top_center" });
