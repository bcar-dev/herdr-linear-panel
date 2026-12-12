import { div } from "gpui-kit";
import { h_flex, InputState } from "gpui-base";
import { submit } from "../channel.js";
import { RequestKind } from "../enums.js";
import { ElementRole, FieldEvent } from "../herdr-names.js";
import { takeKeyboard } from "../focus.js";
import { caption, frame, searchField } from "./menu.js";
import { Height, Radius, Space, Text } from "../style.js";

const ElementId = Object.freeze({ PROMPT: "start-prompt", SUBMIT: "submit" });
const PLACEHOLDER = "Add instructions (optional)…";
const START_LABEL = "Start";

export class StartPrompt {
  /**
   * @param {Opened<StartProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    this.input = InputState.new({ placeholder: PLACEHOLDER });
    this.input.on(FieldEvent.SUBMIT, () => this.start());
    takeKeyboard(this.input, context);
  }

  start() {
    submit(this.props, [this.props.issue], { kind: RequestKind.START, instructions: this.input.value() });
  }

  /** @param {Theme} theme */
  render(theme) {
    return frame(theme, ElementId.PROMPT, this.handle, ElementRole.DIALOG)
      .child(caption(theme, `Start ${this.props.issue.identifier} with ${this.props.agentName}`))
      .child(h_flex()
        .h(Height.FIELD)
        .flex_none()
        .mx(3)
        .mb(5)
        .pl(8)
        .pr(4)
        .gap(Space.S)
        .items_center()
        .rounded(Radius.CONTROL)
        .border_1()
        .border_color(theme.accent)
        .bg(theme.background)
        .child(searchField(theme, this.input))
        .child(div()
          .id(ElementId.SUBMIT)
          .h(24)
          .px(24)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .rounded(Radius.CHIP)
          .cursor_pointer()
          .bg(theme.solid)
          .text_color(theme.solid_foreground)
          .hover((style) => style.bg(theme.accent)
            .text_color(theme.accent_foreground))
          .text_size(Text.SMALL)
          .on_click(() => this.start())
          .child(START_LABEL)));
  }
}
