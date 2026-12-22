/**
 * Herdr's types that the mod's files name, under Herdr's own names. Only the type check reads this file, through
 * jsconfig.json, and Herdr never loads it. The file neither imports nor exports, so every type in it is global and
 * any file's JSDoc can name it. The files do not import these types from "gpui-kit" themselves, because Herdr treats
 * such an import as a real one even inside a comment, and then writes gpui-kit.d.ts beside that file.
 */
type Context = import("gpui-kit").Context;
type NativeElement = import("gpui-kit").NativeElement;
type FocusHandle = import("gpui-kit").FocusHandle;
type ClickEvent = import("gpui-kit").ClickEvent;
type KeyEvent = import("gpui-kit").KeyEvent;
type MouseButtonEvent = import("gpui-kit").MouseButtonEvent;
/** The role that a screen reader announces an element as. */
type Role = import("gpui-kit").Role;

/** A color as Herdr's style methods take it, written "#rrggbb" or "#rrggbbaa". */
type Color = import("gpui-kit").Color;

/**
 * The theme's colors that the mod draws with. Most have Herdr's names, and style.js adds `danger` and `success`, named
 * by purpose. Herdr's type for the theme accepts any name, so this type lists the names, and a misspelled name fails
 * the type check instead of drawing nothing.
 */
type Theme = Record<
  | "accent" | "accent_foreground" | "background" | "border" | "chrome" | "danger" | "dim" | "foreground" | "hover"
  | "input" | "muted" | "popover" | "raised" | "selected" | "solid" | "solid_foreground" | "success",
  Color
>;

type OnClick = (event: ClickEvent, context: Context) => void;

/** A frozen table that any string may index. A key that the table lacks reads as undefined. */
type Lookup<T> = Readonly<Record<string, T>>;

/** A node of the layout that `layout()` from "herdr" returns, with the fields that dock.js reads. */
interface LayoutNode { id?: string; children?: LayoutNode[]; hidden?: boolean; active?: string }

/**
 * shortcut: Herdr's types leave `x` and `y` out of an element's bounds. The type check rejects the clause
 * `ElementBounds extends import("gpui-kit").Point` and so drops it. This block adds the two fields back. Remove it
 * once gpui-kit.d.ts has them.
 */
declare module "gpui-shell" {
  export interface ElementBounds { x: number; y: number }
}

interface Point { x: number; y: number }
interface Bounds { x: number; y: number; width: number; height: number }

/**
 * Where a popup opens, as lib/placement.js computes it. The popup opens in one way only. With `point`, it opens at
 * that press inside the panel's `frame`, and without a press it opens at the pointer. With `below` or `above`, it
 * opens under or over that control, at the control's left edge. With `beside`, it opens on the right of that menu
 * entry. With `narrow` as well, it opens on the right whatever the room, and the popup is made as narrow as the room
 * needs. `gap` is the space between the popup and the control. `lead` is how far down the popup the middle of its
 * first row is. Both are in window pixels.
 */
type Where = { frame?: Bounds; gap?: number } & (
  | { point?: Point; beside?: never; below?: never; above?: never; narrow?: never; lead?: never }
  | { below: Bounds; point?: never; beside?: never; above?: never; narrow?: never; lead?: never }
  | { above: Bounds; point?: never; beside?: never; below?: never; narrow?: never; lead?: never }
  | { beside: Bounds; narrow?: boolean; lead?: number; point?: never; below?: never; above?: never }
);

/**
 * What a tooltip shows above its label, as parts/hints.js draws it. It holds the element and its size, and
 * parts/hints.js places the tooltip by that size.
 */
interface TooltipBody { element: NativeElement; width: number; height: number }

/**
 * The tooltip on screen, as parts/hints.js draws it. `body` draws what the tooltip shows above its label, or returns
 * null when there is nothing to show.
 */
interface Tooltip {
  id: string;
  label: string;
  caps: string[];
  side: Side;
  bounds: Bounds;
  body?: (theme: Theme) => TooltipBody | null;
}

/**
 * Where a tooltip sits in the panel, as lib/placement.js computes it. Each value is an offset from the panel's edge of
 * the same name, and `center` is the offset of the tooltip's middle from the panel's left edge.
 */
type TooltipSpot = (
  | { left: number; right?: undefined; center?: undefined }
  | { right: number; left?: undefined; center?: undefined }
  | { center: number; left?: undefined; right?: undefined }
) & ({ top: number; bottom?: undefined } | { bottom: number; top?: undefined });

interface WorkflowState { id: string; name: string; type: StateType; color: Color; position: number }

/** A team's cycle, as the cycle picker lists it. */
interface Cycle { id: string; number: number; name: string | null; startsAt: string; endsAt: string }

/**
 * An issue's cycle, with what its tooltip shows. `description` is where a team writes its capacity. `progress` is the
 * share done, from 0 to 1. `scopeHistory` is the cycle's scope in points for each day, and its last entry is today's.
 */
type IssueCycle = Cycle & { description: string | null; progress: number; scopeHistory: number[] };

type CycleTense = import("./lib/cycles.js").CycleTense;
type MergeStatus = import("./lib/merges.js").MergeStatus;

/**
 * A GitLab merge request or a GitHub pull request linked to an issue, as lib/merges.js reads it. `userLogin` is its
 * author.
 */
interface Merge {
  sourceType: SourceType;
  url: string;
  number: number;
  title: string;
  status: MergeStatus;
  repoLogin: string;
  repoName: string;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  userLogin: string;
}

/**
 * What a merge request's card adds after the panel fetches it: the changes, and the reviewers who submitted a review.
 */
interface MergeDetails {
  url: string;
  files: number;
  added: number;
  removed: number;
  reviewers: { name: string; approved: boolean }[];
}

type MergeStanding = import("./lib/merges.js").MergeStanding;
type MergeTint = import("./lib/merges.js").MergeTint;

interface Issue {
  id: string;
  identifier: string;
  title: string;
  url: string;
  priority: number;
  estimate: number | null;
  branchName: string;
  completedAt: string | null;
  canceledAt: string | null;
  state: WorkflowState;
  cycle: IssueCycle | null;
  team: { id: string; key: string; name: string; color: Color | null; icon: string | null };
  assignee: Member | null;
  project: { id: string; name: string } | null;
  labels: { nodes: IssueLabel[]; pageInfo?: { hasNextPage: boolean } };
  attachments: { nodes: { sourceType: Merge["sourceType"]; metadata: Omit<Merge, "sourceType"> }[] };
}

/**
 * A label. `parent` is the group that the label belongs to. An issue never has a group itself, only the labels in it.
 * `AnyLabel` marks a group with `isGroup`.
 */
interface IssueLabel { id: string; name: string; color: Color; parent: { id: string } | null }
/** A label of a team or of the workspace, as the label picker lists it. */
type AnyLabel = IssueLabel & { isGroup: boolean; team: { id: string } | null };

type CommentAction = import("./enums.js").CommentAction;
type CommentChange = import("./enums.js").CommentChange;

/** A comment on an issue's page. A reply names the comment that it answers in `parent`. */
interface PageComment {
  id: string;
  body: string;
  createdAt: string;
  url: string;
  resolvedAt: string | null;
  parent: { id: string } | null;
  user: Member | null;
  botActor: { name: string } | null;
}

interface Member {
  id: string;
  name: string;
  displayName: string;
  initials: string | null;
  avatarBackgroundColor: Color | null;
}

/** A team of the loaded issues, with what it offers them. `cycles` holds its upcoming, current and previous cycles. */
interface Team {
  id: string;
  issueEstimationType: EstimateScale;
  issueEstimationAllowZero: boolean;
  issueEstimationExtended: boolean;
  defaultIssueEstimate: number;
  states: WorkflowState[];
  members: Member[];
  cycles: Cycle[];
}

/** A team that the signed-in user belongs to, with the fields that the composer of a new issue uses. */
interface MyTeam { id: string; key: string; name: string; color: Color | null; icon: string | null }

/**
 * One stay of an issue in a status. A stay without `endedAt` has not ended. `state` is null when the status has been
 * deleted since.
 */
interface StatusSpan { startedAt: string; endedAt: string | null; state: WorkflowState | null }

/**
 * The time an issue has spent in a status over all its stays, as lib/history.js adds it up. `current` is true while
 * the issue is in that status.
 */
interface StatusTime { state: WorkflowState; ms: number; current: boolean }

/** The details that some entries of the Copy menu fetch about an issue, beyond the issue itself. */
interface IssueDetails { description?: string | null; comments?: PageComment[] }

/** The same change on several issues, as the API's update takes it. */
interface IssueUpdate {
  stateId?: string; priority?: number; estimate?: number | null; assigneeId?: string | null; cycleId?: string | null;
  teamId?: string; title?: string; addedLabelIds?: string[]; removedLabelIds?: string[];
}

/**
 * The two views as API issue filters, built in lib/listing.js. A filter is the API's own object, or null for no
 * filter. This is a type alias, not an interface, because the request takes its variables as a record, and the type
 * check does not accept an interface as a record.
 */
type IssueFilters = { cycle: object; all: object | null };

interface IssueConnection { nodes: Issue[]; pageInfo: { hasNextPage: boolean } }

interface Viewer {
  id: string;
  initials: string | null;
  avatarBackgroundColor: Color | null;
  teams: { nodes: MyTeam[] };
  cycle: IssueConnection;
  all: IssueConnection;
}

/** A custom view that the settings name. Without a color, its tab looks like a built-in one. */
interface CustomViewSetting { id: string; color: Color | null }
/** A custom view as the API returns it. */
interface CustomView { name: string; modelName: string; issues: IssueConnection }
/** The custom view that the panel shows, by the id that the settings name. */
interface OpenedView { id: string; name: string; issues: IssueConnection }

/** A team as the API returns it. Its states, members and cycles each come as a page. */
type TeamAnswer = Omit<Team, "states" | "members" | "cycles"> & {
  states: { nodes: WorkflowState[] };
  members: { nodes: Member[] };
  cycles: { nodes: Cycle[] };
};

interface PageInfo { hasNextPage: boolean; endCursor: string }

/**
 * A page of an API list. Every query asks for `pageInfo`. The tests' stand-in tracker leaves it out of answers that
 * fit in one page.
 */
interface Connection<Node> { nodes: Node[]; pageInfo?: PageInfo }

type CommentMutation = "commentCreate" | "commentDelete" | "commentResolve" | "commentUnresolve" | "commentUpdate";

/**
 * The fields of a query's answer. Each query fills only its own fields, and all of them are typed as present. The
 * exception is the four comment mutations that `changeComment` in api.js reads by name, which are optional.
 */
type ApiData = {
  viewer: Viewer;
  customView: CustomView;
  teams: Connection<TeamAnswer>;
  issue: {
    description: string | null;
    comments: Connection<PageComment>;
    stateHistory: Connection<StatusSpan>;
    labels: Connection<IssueLabel>;
  };
  issueLabels: Connection<AnyLabel>;
  commentCreate: { success: boolean };
  projects: Connection<{ id: string; members: { nodes: Member[] } }>;
  cycle: { issues: Connection<Pick<Issue, "estimate" | "team">> };
  pullRequests: Connection<{
    url: string;
    diffStats: { fileCount: number; additions: number; deletions: number } | null;
    reviewerStates: {
      lastSubmittedDecision: string | null;
      reviewer: { displayName?: string; name?: string } | null;
    }[];
  }>;
  issueBatchUpdate: { success: boolean };
} & Partial<Record<CommentMutation, { success: boolean }>>;

/** The body of an API answer. */
interface ApiAnswer { data?: ApiData; errors?: { message: string; extensions?: { code?: string } }[] }

type ViewKey = import("./enums.js").ViewKey;

interface StatusGroup { state: WorkflowState; issues: Issue[] }

interface Display {
  by: Ordering;
  reversed: boolean;
  recency: boolean;
  completed: Completed;
}

/**
 * What every row of the list shares within one drawing. parts/panel-view.js builds it once per drawing, and
 * parts/issue-row.js reads it.
 */
interface Look {
  theme: Theme; identifierWidth: number; estimateWidth: number; popupIssueId: string | null; showsAssignee: boolean;
}

type Property = import("./enums.js").Property;
type Page = import("./enums.js").Page;
type CopyWhat = import("./enums.js").CopyWhat;
type SourceType = import("./enums.js").SourceType;
type Side = import("./enums.js").Side;
type Ordering = import("./enums.js").Ordering;
type Completed = import("./enums.js").Completed;
type EstimateScale = import("./enums.js").EstimateScale;
type StateType = import("./enums.js").StateType;
type Mark = import("./enums.js").Mark;

/** The members of `KeyAction`, so that a case of a union can name its action by member. */
type KeyActions = typeof import("./enums.js").KeyAction;
/** The members of `RequestKind`, so that a case of a union can name its kind by member. */
type RequestKinds = typeof import("./enums.js").RequestKind;

/**
 * A keyboard shortcut, as lib/keys.js matches it and shows it. `key` is the key's character in lowercase, and
 * `spellings` lists the other characters a keyboard may report for it while Shift or Option is down. `shift`, `alt` and
 * `command` say which modifiers must be down, and the others must be up. With `anyShift`, Shift may be either.
 */
interface Shortcut {
  key: string;
  spellings?: string[];
  shift?: boolean;
  anyShift?: boolean;
  alt?: boolean;
  command?: boolean;
}

/** A value of a closed set with its label, as a dropdown offers it. config.js defines the lists. */
interface NamedOption<T extends string> { id: T; label: string }

/**
 * What a key press in the panel asks for, as lib/keys.js reads it. `do` names the action, and the other fields hold
 * what that action needs.
 */
type KeyAsk =
  | { do: KeyActions["COMMANDS"]; page?: Property }
  | { do: KeyActions["COPY"]; what: CopyWhat }
  | { do: KeyActions["VIEW"]; nth: number }
  | { do: KeyActions["CHOOSE"]; page: Property }
  | { do: KeyActions["TICK"]; extend: boolean }
  | { do: KeyActions["MOVE"]; by: 1 | -1 }
  | { do: KeyActions["COMPOSE" | "LABELS" | "OPEN" | "RELOAD" | "DISPLAY" | "UNASSIGN" | "UNTICK"] };

/** A row of the command window. `note` follows its label, dimmed. */
interface Choice {
  label: string;
  note?: string;
  icon: NativeElement;
  /** The shortcut that runs the row. */
  shortcut?: Shortcut | null;
  /** "all" when every issue already has this value, "some" when only part of them do. */
  mark?: Mark | null;
  /** The block of the list that the row belongs to. The window draws a rule between blocks. */
  group?: number;
  /** The block's name, which the window draws above the block instead of a rule. */
  title?: string;
  run: () => void;
}

/** Work on issues. The panel does this work after a popup, a key press or a drop. */
type Work =
  /** The same change on every issue. */
  | { kind: RequestKinds["UPDATE"]; input: IssueUpdate }
  /**
   * A change to a comment on the open page. "start-edit" opens the comment's field, and "confirm-delete" opens the
   * dialog that asks before the delete.
   */
  | { kind: RequestKinds["COMMENT"]; change: CommentChange | CommentAction; comment: string;
    body?: string }
  /** Text for the clipboard, and the label of the toast that confirms the copy. */
  | { kind: RequestKinds["CLIPBOARD"]; text: string; label: string }
  /** Moves each issue to its own team's status of that name. */
  | { kind: RequestKinds["STATUS"]; name: string }
  /** One entry of the Copy menu. */
  | { kind: RequestKinds["COPY"]; what: CopyWhat }
  /** Starts work on the issue with a checkout of its branch and an agent. */
  | { kind: RequestKinds["START"]; instructions: string }
  /** Opens the issue's page in the tracker. */
  | { kind: RequestKinds["OPEN"] };

/** What a popup requests: work on issues, a change of display options, or the tracker's composer for a team. */
type Ask = Work | { kind: RequestKinds["DISPLAY"]; change: Partial<Display> }
  | { kind: RequestKinds["COMPOSE"]; team: MyTeam };

/**
 * The parts of the agent's first message that the person wrote, for lib/start.js. They are the settings' prompts
 * before and after the issue, and the instructions typed in Start's field.
 */
interface PromptParts { preIssuePrompt?: string; instructions?: string; postIssuePrompt?: string }

/**
 * A request to the panel, with the ids of its issues. `at` is set once the request is sent, and tells it apart from
 * the request before.
 */
type PanelRequest = Ask & { ids: string[]; at?: number };

/** The issue that a popup is open on, that popup's overlay, and the id of the page's control that opened it. */
interface OpenOn { issue: string; owner: string; anchor?: string }

/** What the label picker lists: every label that the issue's team offers, and the ids of those listed first. */
interface OfferedLabels { offered: AnyLabel[]; frequent: string[] }

type IssueMenuProps = {
  part: "issue-menu"; issues: Issue[]; teams: Team[]; myId: string; agentName?: string | null; frame?: Bounds;
  origin?: Point; row?: Bounds;
  /** Missing for several issues, and until the team's labels are loaded. The menu then has no Labels entry. */
  labels?: OfferedLabels;
};
type CopyMenuProps = { part: "copy-menu"; issues: Issue[]; parent: string };
type StartProps = { part: "start"; issue: Issue; agentName: string };
type CommandsProps = {
  part: "commands";
  targets: Issue[];
  teams: Team[];
  page: Page;
  myId: string;
  asPopup?: boolean;
  hideIssueChip?: boolean;
  parent?: string;
  /** How many rows a popup's list shows at once when room is short. The list scrolls to show the others. */
  visible?: number;
};
type DisplayProps = { part: "display"; display: Display };
/**
 * The signed-in user's teams, to pick the team of a new issue. With `issue`, the pick is the team that the issue
 * moves to.
 */
type TeamPickerProps = { part: "teams"; teams: MyTeam[]; issue?: Issue };
/**
 * The label picker of an issue. `labels` holds every label that the issue's team offers, and `frequent` the ids
 * listed first, which are the labels most used on the signed-in user's issues. With `group`, the props are for the
 * page of that group's labels, opened beside the picker. `list` is the height of the picker's list, in style pixels.
 */
type LabelsProps = {
  part: "labels"; issue: Issue; labels: AnyLabel[]; frequent: string[]; group?: string; parent?: string;
  /**
   * Marks a group's page opened from one of the issue's labels. Such a page has no `parent`, has a search field, and
   * closes once a label is chosen.
   */
  standalone?: boolean;
  frame?: Bounds;
  list: number;
};

type CommentMenuProps = { part: "comment-menu"; issue: Issue; comment: PageComment; isMine: boolean };
type ConfirmDeleteProps = { part: "confirm-delete"; issue: Issue; comment: PageComment };

/**
 * The props of any popup. They are type aliases, not interfaces, because Herdr takes props as a record, and the type
 * check does not accept an interface as a record.
 */
type PopupProps = CommentMenuProps | ConfirmDeleteProps | IssueMenuProps | CopyMenuProps | StartProps | CommandsProps
  | DisplayProps | TeamPickerProps
  | LabelsProps;

/** The props that a popup's part is built from: those it was opened with, and the id Herdr gave its overlay. */
type Opened<Props> = Props & { overlay: string };

/** The props of any copy of the mod: a popup's, the button's, or the panel's, which have no `part`. */
type PartProps = Opened<PopupProps> | { part?: "button"; overlay?: string } | PanelProps;

/**
 * The person's settings, given to the panel's block in their layout. `agent` is the key, in Herdr's table of programs,
 * of the agent that Start runs. `pre_linear_issue_prompt` starts that agent's first message, and
 * `post_linear_issue_prompt` ends it, after the issue. Each is a text or a list of its lines. `api` is the address of a
 * stand-in for the tracker's API. `custom_views` lists the tracker's custom views to show, three at most, each by its
 * link or with a color too, and lib/custom-views.js checks it. With `bare`, the panel draws no background and no border
 * of its own, and the layout around it shows through. Its border still turns to the accent color while the panel has
 * the keyboard.
 */
interface PanelProps {
  part?: undefined; overlay?: undefined; agent?: string; pre_linear_issue_prompt?: string | string[];
  post_linear_issue_prompt?: string | string[]; api?: string; bare?: boolean;
  custom_views?: (string | { view: string; color?: string })[];
  /** @deprecated Use `pre_linear_issue_prompt`, which takes precedence when both are set. */
  start_prompt?: string | string[];
}

/**
 * An agent that people can start, as Herdr lists agents: its key and name in the table of programs, and how to run
 * it.
 */
interface Agent { key: string; name: string; run: string[]; installed: boolean }

/** The panel, as a type for the files that draw it and pick its fields, such as parts/issue-list.js. */
type Panel = import("./parts/panel.js").Panel;

/** One part of the mod. A popup sets `replaced` when it closes only to let another popup open in its place. */
interface Part {
  render(theme: Theme, context: Context): NativeElement;
  replaced?: boolean;
  release?(): void;
}

type PartClass = new (props: PartProps, context: Context) => Part;
