import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input } from "gpui-base";
import { icon, pageCopies } from "../config.js";
import { RequestKind } from "../enums.js";
import { MouseButton } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { NAME } from "../tracker.js";
import { chordCaps, activeColor, pillRow } from "../controls.js";
import { Keycap } from "../lib/keys.js";
import { required } from "../lib/required.js";
import { Space, Text } from "../style.js";
import { ElementId, IdPrefix, PageText } from "./page-names.js";
import { PAGE_BUTTON_GLYPH_PX, PAGE_BUTTON_PX, pressFocuses } from "./page-look.js";

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
function drawIdentifier(page, theme, issue) {
  return div()
    .id(ElementId.IDENTIFIER)
    .flex_none()
    .px(4)
    .text_color(theme.muted)
    .text_size(Text.HEADLINE)
    .font_light()
    .child(issue.identifier);
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
function drawHeaderButtons(page, theme, issue) {
  return h_flex()
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .children([
      ...pageCopies()
        .map(({ what, icon: name, label, keys }) => page.panel.iconButton(theme, {
          id: `${IdPrefix.COPY}${what}`,
          name,
          label,
          glyphPx: PAGE_BUTTON_GLYPH_PX,
          size: PAGE_BUTTON_PX,
          caps: chordCaps(required(keys, `the shortcut of "${what}"`)),
          action: (context) => page.panel.requests.perform({ kind: RequestKind.COPY, ids: [issue.id], what },
            context),
        })),
      page.panel.iconButton(theme, {
        id: ElementId.OPEN,
        name: Icon.EXTERNAL_LINK,
        label: `Open in ${NAME}`,
        glyphPx: PAGE_BUTTON_GLYPH_PX,
        size: PAGE_BUTTON_PX,
        action: (context) => page.panel.requests.perform({ kind: RequestKind.OPEN, ids: [issue.id] }, context),
      }),
    ]);
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 * @param {(context: Context) => void} close
 */
export function drawHeader(page, theme, issue, close) {
  const back = page.panel.control(pillRow(theme, ElementId.BACK, 32, { hoverable: false })
    .w(40)
    .justify_center()
    .border_1()
    .border_color(theme.muted)
    .bg(page.surfaceColor(theme)), close)
    .child(svg(icon(Icon.CHEVRONS_RIGHT))
      .size(16)
      .text_color(activeColor(theme, page.panel.hoveredControl === ElementId.BACK)));
  return v_flex()
    .flex_none()
    .border_b(1)
    .border_color(theme.border)
    .child(h_flex()
      .h(46)
      .flex_none()
      .px(8)
      .gap(Space.L)
      .items_center()
      .child(page.panel.hints.on(back, PageText.BACK, {
        caps: [Keycap.ESCAPE],
        id: ElementId.BACK,
        hover: (hovered, context) => page.panel.hoverControl(ElementId.BACK, hovered, context),
      }))
      .child(drawIdentifier(page, theme, issue))
      .child(div()
        .flex_1())
      .child(drawHeaderButtons(page, theme, issue)))
    .child(div()
      .flex_none()
      .px(16)
      .pb(10)
      .on_mouse_down(MouseButton.LEFT, pressFocuses(page.title))
      .child(Input.new(page.title)
        .w_full()
        .h(30)
        .text_size(Text.TITLE)
        .font_semibold()
        .text_color(theme.foreground)));
}
