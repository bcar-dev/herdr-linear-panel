import { div } from "gpui-kit";
import { InputState } from "gpui-base";
import { ask, dismiss, submit } from "../channel.js";
import { RequestKind } from "../enums.js";
import { ElementRole, FieldEvent } from "../herdr-names.js";
import { shortcutCaps } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { teamMark } from "../marks.js";
import { caption, frame, item, rule, searchRow } from "./menu.js";
import { Height, Text } from "../style.js";
import { PAGE_KEYS } from "../lib/keys.js";

export const CHROME_PX = 38;
const ISSUE_CHROME_PX = 52;
const TEAM_KEY_COLUMN_WIDTH_PX = 52;
const TEAM_MARK_SIZE_PX = 18;
const PICKER_ID = "team-picker";
const Placeholder = Object.freeze({ COMPOSE: "New issue in…", MOVE: "Move to team…" });
const WORD_SEPARATOR = " ";

/**
 * Returns the picker's height, which is one row per team under the caption or the search line.
 * @param {{ teams: MyTeam[], issue?: Issue }} props
 */
export function heightFor({ teams, issue }) {
  return teams.length * Height.MENU_ROW + (issue ? ISSUE_CHROME_PX : CHROME_PX);
}

/**
 * @param {Theme} theme
 * @param {MyTeam} team
 */
function teamKey(theme, team) {
  return div()
    .flex_none()
    .text_size(Text.CAPTION)
    .text_color(theme.dim)
    .child(team.key);
}

/**
 * Draws a row of the picker on an issue's page: the team's mark, its name, then its key.
 * @param {Theme} theme
 * @param {MyTeam} team
 */
function moveLabel(theme, team) {
  return [
    teamMark(team, TEAM_MARK_SIZE_PX),
    div()
      .truncate()
      .child(team.name),
    teamKey(theme, team),
  ];
}

/**
 * Draws a row of the picker for a new issue: the team's key in a column, then its name.
 * @param {Theme} theme
 * @param {MyTeam} team
 */
function composeLabel(theme, team) {
  return [
    teamKey(theme, team)
      .w(TEAM_KEY_COLUMN_WIDTH_PX),
    div()
      .truncate()
      .child(team.name),
  ];
}

/**
 * The team picker, a popup of the signed-in user's teams. For a new issue, picking a team opens the tracker's composer
 * in that team. On an issue's page, picking a team moves the issue to it. The picker then has a search field and a
 * tick on the issue's team.
 */
export class TeamPicker {
  /**
   * @param {Opened<TeamPickerProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.handle = context.focus_handle();
    this.query = "";
    this.input = InputState.new({ placeholder: Placeholder.MOVE });
    this.input.on(FieldEvent.CHANGE, (_event, context) => { this.query = this.input.value(); context.notify(); });
    takeKeyboard(props.issue ? this.input : this.handle, context);
  }

  /** @param {MyTeam} team */
  choose(team) {
    const { issue, overlay } = this.props;
    if (!issue) {
      ask({ kind: RequestKind.COMPOSE, ids: [], team });
      dismiss(overlay);
    } else if (team.id === issue.team.id) {
      dismiss(overlay);
    } else {
      submit(this.props, [issue], { kind: RequestKind.UPDATE, input: { teamId: team.id } });
    }
  }

  /** @param {Theme} theme */
  render(theme) {
    const { issue, teams } = this.props;
    const searchText = this.query.trim()
      .toLowerCase();
    const shown = teams.filter((team) => [team.name, team.key].join(WORD_SEPARATOR)
      .toLowerCase()
      .includes(searchText));
    /** @param {MyTeam} team */
    const label = (team) => (issue ? moveLabel(theme, team) : composeLabel(theme, team));
    return frame(theme, PICKER_ID, this.handle, ElementRole.LIST_BOX)
      .children(issue ? [searchRow(theme, this.input, shortcutCaps(PAGE_KEYS.TEAM)), rule(theme)]
      : [caption(theme, Placeholder.COMPOSE)])
      .children(shown.map((team) =>
        item(theme, team.key, label(team), () => this.choose(team), issue ? team.id === issue.team.id : false)));
  }
}
