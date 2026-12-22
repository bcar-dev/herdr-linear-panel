import { div, svg } from "gpui-kit";
import { v_flex, InputState } from "gpui-base";
import { herdrIcon } from "../config.js";
import { ask, dismiss, readAppliedLabelIds, writeAppliedLabelIds } from "../channel.js";
import { RequestKind } from "../enums.js";
import { ElementRole, FieldEvent } from "../herdr-names.js";
import { HerdrIcon } from "../icon-names.js";
import { openLabels } from "../popups.js";
import { chevron, pillRow, shortcutCaps } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { labelMark } from "../marks.js";
import { FREQUENT_TITLE, blocks, childrenOf, groupOf, matching, placeholderFor, appliedRows } from "../lib/labels.js";
import { caption, frame, item, rule, searchRow } from "./menu.js";
import { SubmenuHost } from "./submenu-host.js";
import { Height, Radius, Text } from "../style.js";
import { PAGE_KEYS } from "../lib/keys.js";
import { required } from "../lib/required.js";

const NO_BOUNDS = Object.freeze({ x: 0, y: 0, width: 0, height: 0 });
/** The name of a group's row bounds in the error of a group's page opened without them, which nothing does. */
const GROUP_ROW_BOUNDS = "the bounds of the group's row";
const ElementId = Object.freeze({ GROUP_PAGE: "label-group", LIST: "label-list", PICKER: "label-picker" });
/** A row's id is the prefix of its kind followed by the label's id. */
const IdPrefix = Object.freeze({ APPLIED: "applied-", LABEL: "label-", UNTICK: "untick-" });

/**
 * The label picker of an issue, a popup. It holds a search field and the labels the issue's team offers, with a tick
 * on those the issue has. A group's row opens a page of the group's labels beside the picker. Each tick or untick is
 * sent to the panel at once and the picker stays open, so several labels can change in one visit.
 */
export class LabelPicker {
  /**
   * The picker starts from the issue's labels. Its group pages start from the labels as the picker changed them.
   * @param {Opened<LabelsProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    this.query = "";
    this.pages = new SubmenuHost();
    this.input = InputState.new({ placeholder: placeholderFor(props.issue, props.labels, props.group) });
    this.input.on(FieldEvent.CHANGE, (_event, context) => { this.query = this.input.value(); context.notify(); });
    this.input.on(FieldEvent.SUBMIT, () => {
      if (!this.query.trim()) return;
      const [first] = matching(this.scope(), this.query);
      if (first) this.toggle(first);
    });
    if (!props.group || props.standalone) {
      writeAppliedLabelIds(props.issue.id, props.issue.labels.nodes.map((label) => label.id));
    }
    takeKeyboard(props.group && !props.standalone ? this.handle : this.input, context);
  }

  /** Closes the group's page too, which would stay when the issue menu closes this picker. */
  release() {
    this.pages.close();
  }

  appliedIds() {
    return readAppliedLabelIds(this.props.issue.id) ?? this.props.issue.labels.nodes.map((label) => label.id);
  }

  scope() {
    const { labels, group } = this.props;
    return group ? childrenOf(labels, group) : labels;
  }

  /**
   * Ticks or unticks `label`. A group's labels are exclusive, so adding one removes the group's other label.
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
    /**
     * The pointer rested on the group's row, whose bounds Herdr passes with every move of the pointer, so the page
     * always opens beside that row.
     * @param {Bounds} [beside]
     */
    const openGroupPage = (beside) => openLabels(issue, labels, frequent,
      { beside: required(beside, GROUP_ROW_BOUNDS), frame, gap: 0 }, { group, parent: overlay });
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
      return pillRow(theme, `${IdPrefix.LABEL}${label.id}`, Height.MENU_ROW)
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
   * Draws the row of a label the issue has. A click on the box takes the label off. The rest of a group's row opens
   * the group's page.
   * @param {Theme} theme
   * @param {{ label: AnyLabel, child?: AnyLabel }} entry
   */
  appliedRow(theme, { label, child }) {
    const box = div()
      .id(`${IdPrefix.UNTICK}${label.id}`)
      .size(16)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(Radius.MARK)
      .bg(theme.accent)
      .cursor_pointer()
      .on_click((_event, context) => { context.stop_propagation(); this.toggle(child ?? label); })
      .child(svg(herdrIcon(HerdrIcon.CHECK))
        .size(10)
        .text_color(theme.accent_foreground));
    const row = pillRow(theme, `${IdPrefix.APPLIED}${label.id}`, Height.MENU_ROW)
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
      .id(ElementId.LIST)
      .h(this.props.list)
      .flex_none()
      .overflow_y_scroll();
    if (group) {
      const found = this.query.trim() ? matching(this.scope(), this.query) : this.scope();
      const rows = found.map((label) => this.row(theme, label, labels, false));
      const page = frame(theme, ElementId.GROUP_PAGE, this.handle, ElementRole.LIST_BOX);
      if (!standalone) return page.child(list.children(rows));
      return page
        .child(searchRow(theme, this.input))
        .child(rule(theme))
        .child(list.children(rows));
    }
    const found = this.query.trim() ? matching(labels, this.query) : null;
    const applied = appliedRows(labels, this.appliedIds());
    return frame(theme, ElementId.PICKER, this.handle, ElementRole.LIST_BOX)
      .on_mouse_move(this.pages.noteMenuBounds)
      .on_size_change((_size, context) => this.pages.followZoom(context))
      .child(searchRow(theme, this.input, shortcutCaps(PAGE_KEYS.LABELS)))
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
