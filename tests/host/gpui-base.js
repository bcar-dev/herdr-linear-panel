import { element } from "./elements.js";

export function v_flex() {
  return element("v_flex");
}
export function h_flex() {
  return element("h_flex");
}

/** A popup. The mod makes one with `new(id, trigger)` and passes what it shows to `.content(element)`. */
export const Popup = { new: (id, trigger) => element("Popup", id, trigger) };

/** The state of a text field. A test types with `type(text, context)` and presses Enter with `submit(context)`. */
export const InputState = {
  /** @param {{ placeholder?: string }} [options] */
  new({ placeholder } = {}) {
    const listeners = {};
    const state = {
      placeholder,
      text: "",
      focused: 0,
      value: () => state.text,
      /** When a test sets it, the field's focus and blur call the mod's listeners, as they do in Herdr. */
      context: null,
      focus() { state.focused++; if (state.context) listeners.focus?.({}, state.context); },
      set_value(text) { state.text = text; },
      blur() { if (state.context) listeners.blur?.({}, state.context); },
      selected: { start: 0, end: 0 },
      set_selected_range(range) { state.selected = range; },
      release() { return true; },
      on(event, listener) { listeners[event] = listener; },
      type(text, context) { state.text = text; listeners.change?.({}, context); },
      submit(context) { listeners.submit?.({}, context); },
    };
    return state;
  },
};

export const Input = { new: (state) => element("Input", state) };

/**
 * A scroll area's position, which a test sets with `scrolled`. `revealed` is the index of the last child passed to
 * `scroll_to_item`.
 */
export const ScrollHandle = {
  new() {
    const handle = { scrolled: 0, revealed: null, released: false, offset: () => ({ x: 0, y: handle.scrolled }),
      release() { handle.released = true; return true; }, scroll_to_item(index) { handle.revealed = index; } };
    return handle;
  },
};

/**
 * The state of a multi-line field, as a test sees it. It is a single-line field's state that also accepts the sizes it
 * is told, and ignores them.
 */
export const TextareaState = {
  new(options) {
    const state = InputState.new(options);
    return Object.assign(state, { selected_range: () => state.selected, set_auto_grow() {}, set_rows() {} });
  },
};
export const Textarea = { new: (state) => element("Textarea", state) };
export const TextView = { markdown: (id, markdown) => element("TextView", id, markdown) };
