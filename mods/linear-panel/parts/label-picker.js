// The label picker of an issue, a popup: a search field, the labels the issue's team offers (a tick on those it
// has), and for each group a page of its labels opened beside it. Each tick or untick goes to the panel at once and
// the picker stays open, so several labels can change in one visit
import { div, svg } from "gpui-kit";
import { v_flex, InputState } from "gpui-base";
import { herdrIcon } from "../config.js";
import { ask, dismiss, readAppliedLabelIds, writeAppliedLabelIds } from "../channel.js";
import { RequestKind } from "../enums.js";
import { openLabels } from "../popups.js";
import { chevron, labelMark, pillRow, takeKeyboard } from "../ui.js";
import { FREQUENT_TITLE, blocks, childrenOf, groupOf, matching, placeholderFor, appliedRows } from "../lib/labels.js";
import { caption, frame, item, rule, searchRow } from "./menu.js";
import { SubmenuHost } from "./submenu-host.js";
import { Height, Radius, Text } from "../style.js";
import { PAGE_KEYS } from "../lib/keys.js";

const NO_BOUNDS = { x: 0, y: 0, width: 0, height: 0 };

export class LabelPicker {
  /**
   * @param {Opened<LabelsProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    this.query = "";
    this.pages = new SubmenuHost();
    this.input = InputState.new({ placeholder: placeholderFor(props.issue, props.labels, props.group) });
    this.input.on("change", (_event, context) => { this.query = this.input.value(); context.notify(); });
    this.input.on("submit", () => {
      if (!this.query.trim()) return;
      const [first] = matching(this.scope(), this.query);
      if (first) this.toggle(first);
    });
    // The picker starts from the issue's labels; its group pages continue from the picker's changes
    if (!props.group || props.standalone) {
      writeAppliedLabelIds(props.issue.id, props.issue.labels.nodes.map((label) => label.id));
    }
    takeKeyboard(props.group && !props.standalone ? this.handle : this.input, context);
  }

  appliedIds() {
    return readAppliedLabelIds(this.props.issue.id) ?? this.props.issue.labels.nodes.map((label) => label.id);
  }

  scope() {
    const { labels, group } = this.props;
    return group ? childrenOf(labels, group) : labels;
  }

  /**
   * A group's labels are exclusive: adding one removes the group's other label
   * @param {AnyLabel} label
   */
  toggle(label) {
    const { issue, labels, standalone, overlay } = this.props;
    const applied = this.appliedIds();
    const isApplied = applied.includes(label.id);
    const siblings = label.parent ? labels.filter((other) => other.parent?.id === label.parent?.id)
      .map((other) => other.id) : [];
    const removed = isApplied ? [label.id] : applied.filter((id) => siblings.includes(id));
    const added = isApplied ? [] : [label.id];
    writeAppliedLabelIds(issue.id, [...applied.filter((id) => !removed.includes(id)), ...added]);
    ask({
      ids: [issue.id],
      kind: RequestKind.UPDATE,
      input: {
        ...(added.length ? { addedLabelIds: added } : {}),
        ...(removed.length ? { removedLabelIds: removed } : {}),
      },
    });
    if (standalone) dismiss(overlay);
  }

  /**
   * @param {string | null} group
   * @param {Bounds} bounds
   * @param {Context} context
   */
  rest(group, bounds, context) {
    if (!group) {
      this.pages.rest(null, bounds, null, context);
      return;
    }
    const { issue, labels, frequent, frame, overlay } = this.props;
    /** @param {Bounds} [beside] */
    const openGroupPage = (beside) =>
      openLabels(issue, labels, frequent, beside ? { beside, frame, gap: 0 } : { frame }, { group, parent: overlay });
    this.pages.rest(group, bounds, openGroupPage, context);
  }

  /**
   * @param {Theme} theme
   * @param {AnyLabel} label
   * @param {AnyLabel[]} labels
   * @param {boolean} showsGroup
   */
  row(theme, label, labels, showsGroup) {
    const mark = labelMark(label);
    const isTicked = this.appliedIds().includes(label.id);
    const groupName = showsGroup ? groupOf(label, labels) : "";
    if (label.isGroup) {
      return pillRow(theme, `label-${label.id}`, Height.MENU_ROW)
        .rounded(Radius.ROW)
        .bg(this.pages.highlightedEntryId() === label.id ? theme.selected : theme.popover)
        .on_mouse_move((event, context) => this.rest(label.id, /** @type {Bounds} */ (event.bounds), context))
        .child(mark)
        .child(div()
          .flex_1()
          .min_w(0)
          .truncate()
          .child(label.name))
        .child(chevron(theme));
    }
    const content = [
      mark,
      div()
        .min_w(0)
        .truncate()
        .child(label.name),
      div()
        .flex_none()
        .text_color(theme.dim)
        .text_size(Text.SMALL)
        .child(groupName),
    ];
    return item(theme, label.id, content, () => this.toggle(label), isTicked)
      .on_mouse_move((_event, context) => this.rest(null, NO_BOUNDS, context));
  }

  /**
   * The box takes the label off; the rest of a group's row opens its page
   * @param {Theme} theme
   * @param {{ label: AnyLabel, child?: AnyLabel }} entry
   */
  appliedRow(theme, { label, child }) {
    const box = div()
      .id(`untick-${label.id}`)
      .size(16)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(Radius.MARK)
      .bg(theme.accent)
      .cursor_pointer()
      .on_click((_event, context) => { context.stop_propagation(); this.toggle(child ?? label); })
      .child(svg(herdrIcon("check"))
        .size(10)
        .text_color(theme.accent_foreground));
    const row = pillRow(theme, `applied-${label.id}`, Height.MENU_ROW)
      .rounded(Radius.ROW)
      .child(box)
      .child(labelMark(label))
      .child(div()
        .min_w(0)
        .truncate()
        .child(label.name));
    if (!child) {
      return row.on_click(() => this.toggle(label))
        .on_mouse_move((_event, context) => this.rest(null, NO_BOUNDS, context));
    }
    return row.on_mouse_move((event, context) => this.rest(label.id, /** @type {Bounds} */ (event.bounds), context))
      .child(div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_color(theme.dim)
        .child(child.name))
      .child(chevron(theme));
  }

  /** @param {Theme} theme */
  render(theme) {
    const { labels, group, standalone } = this.props;
    const list = v_flex()
      .id("label-list")
      .h(this.props.list)
      .flex_none()
      .overflow_y_scroll();
    if (group) {
      const found = this.query.trim() ? matching(this.scope(), this.query) : this.scope();
      const rows = found.map((label) => this.row(theme, label, labels, false));
      if (!standalone) return frame(theme, "label-group", this.handle, "list_box").child(list.children(rows));
      return frame(theme, "label-group", this.handle, "list_box")
        .child(searchRow(theme, this.input))
        .child(rule(theme))
        .child(list.children(rows));
    }
    const found = this.query.trim() ? matching(labels, this.query) : null;
    const applied = appliedRows(labels, this.appliedIds());
    return frame(theme, "label-picker", this.handle, "list_box")
      .on_mouse_move(this.pages.noteMenuBounds)
      .on_size_change((_size, context) => this.pages.followZoom(context))
      .child(searchRow(theme, this.input, PAGE_KEYS.LABELS.caps))
      .child(rule(theme))
      .child(found ? list.children(found.map((label) => this.row(theme, label, labels, true)))
      : list.children([
        ...(applied.length ? [...applied.map((entry) => this.appliedRow(theme, entry)), rule(theme)] : []),
        ...blocks(labels, this.props.frequent)
          .flatMap(({ title, labels: shown }, index) => [
            ...(index > 0 ? [rule(theme)] : []),
            caption(theme, title),
            ...shown.map((label) => this.row(theme, label, labels, title === FREQUENT_TITLE)),
          ])]));
  }
}
