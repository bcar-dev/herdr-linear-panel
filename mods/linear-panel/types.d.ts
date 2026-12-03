// The shapes the mod's files pass around, for the checker only (jsconfig.json): Herdr never loads this file
// Everything here is global: nothing is imported or exported, so any file can name these types in its JSDoc comments

// Herdr's types that the mod's files name, under their own names. They are named here, not imported by the files:
// Herdr takes an import of "gpui-kit" for a real one even in a comment, and writes gpui-kit.d.ts beside that file
type Context = import("gpui-kit").Context;
type NativeElement = import("gpui-kit").NativeElement;
type FocusHandle = import("gpui-kit").FocusHandle;
type ClickEvent = import("gpui-kit").ClickEvent;
type KeyEvent = import("gpui-kit").KeyEvent;
type MouseButtonEvent = import("gpui-kit").MouseButtonEvent;
/** What a screen reader announces an element as */
type Role = import("gpui-kit").Role;

/** A color as Herdr's style methods take it: "#rrggbb" or "#rrggbbaa" */
type Color = import("gpui-kit").Color;

/**
 * The theme's colors the mod draws with: Herdr's, by name, and two by purpose (style.js). Herdr types its answer as
 * any name, so the names are listed here: a misspelled one fails the type check instead of drawing nothing
 */
type Theme = Record<
  | "accent" | "accent_foreground" | "background" | "border" | "chrome" | "danger" | "dim" | "foreground" | "hover"
  | "input" | "muted" | "popover" | "raised" | "selected" | "solid" | "solid_foreground" | "success",
  Color
>;

type OnClick = (event: ClickEvent, context: Context) => void;

/** A node of the layout `layout()` of "herdr" answers, with the fields dock.js reads */
interface LayoutNode { id?: string; children?: LayoutNode[]; hidden?: boolean; active?: string }

// shortcut: Herdr's types leave `x` and `y` out of an element's bounds (the checker rejects, and so drops, the clause
// `ElementBounds extends import("gpui-kit").Point`), so this block adds them back; remove it once gpui-kit.d.ts has
// them
declare module "gpui-shell" {
  export interface ElementBounds { x: number; y: number }
}

interface Point { x: number; y: number }
interface Bounds { x: number; y: number; width: number; height: number }

/**
 * Where a popup opens (lib/placement.js), one way only: at a press (`point`) inside the panel's `frame`, or at the
 * pointer without one; `below` or `above` a control, at its left; or `beside` a menu entry, on the right of it, or with
 * `narrow` on the right whatever the room, the popup then made as narrow as the room needs. `gap` is the space between
 * the popup and the control, `lead` how far down the popup the middle of its first row is (window pixels)
 */
type Where = { frame?: Bounds; gap?: number } & (
  | { point?: Point; beside?: never; below?: never; above?: never; narrow?: never; lead?: never }
  | { below: Bounds; point?: never; beside?: never; above?: never; narrow?: never; lead?: never }
  | { above: Bounds; point?: never; beside?: never; below?: never; narrow?: never; lead?: never }
  | { beside: Bounds; narrow?: boolean; lead?: number; point?: never; below?: never; above?: never }
);

/** What a tooltip says above its label (parts/hints.js): the element, and its size, which places the tooltip */
interface TooltipBody { element: NativeElement; width: number; height: number }

/** The tooltip showing (parts/hints.js). `body` draws what it says above its label, or answers null for nothing */
interface Tooltip {
  id: string;
  label: string;
  caps: string[];
  side: Side;
  bounds: Bounds;
  body?: (theme: Theme) => TooltipBody | null;
}

/** Where a tooltip hangs in the panel (lib/placement.js): offsets from its edges, or `center` from its left edge */
type TooltipSpot = (
  | { left: number; right?: undefined; center?: undefined }
  | { right: number; left?: undefined; center?: undefined }
  | { center: number; left?: undefined; right?: undefined }
) & ({ top: number; bottom?: undefined } | { bottom: number; top?: undefined });

interface WorkflowState { id: string; name: string; type: StateType; color: Color; position: number }

/** A cycle of a team, as its picker lists it */
interface Cycle { id: string; number: number; name: string | null; startsAt: string; endsAt: string }

/**
 * An issue's cycle, with what its tooltip says: its description (where a team writes its capacity), the share done
 * (`progress`, from 0 to 1) and its scope in points by day, the last being today's
 */
type IssueCycle = Cycle & { description: string | null; progress: number; scopeHistory: number[] };

type CycleTense = import("./lib/cycles.js").CycleTense;
type MergeStatus = import("./lib/merges.js").MergeStatus;

/** A merge request (GitLab) or pull request (GitHub) linked to an issue (lib/merges.js). `userLogin` is its author */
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

/** What a merge request's card adds once asked: its changes, and the reviewers who submitted a review */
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

/** A label: `parent` is the group it belongs to. An issue never takes a group (`isGroup`) itself, only its labels */
interface IssueLabel { id: string; name: string; color: Color; parent: { id: string } | null }
/** A label of a team or the workspace, as the label picker lists it */
type AnyLabel = IssueLabel & { isGroup: boolean; team: { id: string } | null };

type CommentAction = import("./enums.js").CommentAction;
type CommentChange = import("./enums.js").CommentChange;

/** A comment of an issue's page: a reply names the comment it answers in `parent` */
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

/** A team of the loaded issues: what it offers them. `cycles` are its cycles to come, current and previous */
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

/** A team the signed-in user belongs to, as the composer of a new issue needs it */
interface MyTeam { id: string; key: string; name: string; color: Color | null; icon: string | null }

/** One stay of an issue in a status, still running without `endedAt`. `state` is null for a status deleted since */
interface StatusSpan { startedAt: string; endedAt: string | null; state: WorkflowState | null }

/** The time an issue has spent in a status, over all its stays, and whether it is in it now (lib/history.js) */
interface StatusTime { state: WorkflowState; ms: number; current: boolean }

/** What some entries of the Copy menu read about an issue, beyond the issue itself */
interface IssueDetails { description?: string | null; comments?: PageComment[] }

/** The same change on several issues, as the API's update takes it */
interface IssueUpdate {
  stateId?: string; priority?: number; estimate?: number | null; assigneeId?: string | null; cycleId?: string | null;
  teamId?: string; title?: string; addedLabelIds?: string[]; removedLabelIds?: string[];
}

/**
 * The two views as API issue filters (lib/listing.js). A filter is the API's own object, or null for none. A type
 * alias, not an interface: the request takes its variables as a record, which an interface cannot pass for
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

/** A team as the API answers it: its states, members and cycles each come in a page */
type TeamAnswer = Omit<Team, "states" | "members" | "cycles"> & {
  states: { nodes: WorkflowState[] };
  members: { nodes: Member[] };
  cycles: { nodes: Cycle[] };
};

interface PageInfo { hasNextPage: boolean; endCursor: string }

/** A page of an API list. Every query asks for `pageInfo`; the tests' stand-in leaves it out of one-page answers */
interface Connection<Node> { nodes: Node[]; pageInfo?: PageInfo }

type CommentMutation = "commentCreate" | "commentDelete" | "commentResolve" | "commentUnresolve" | "commentUpdate";

/**
 * The fields of a query's answer: each query fills only its own, all typed as present, but for the four comment
 * mutations that `changeComment` reads by name (api.js), which are optional
 */
type ApiData = {
  viewer: Viewer;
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

/** The body of an API answer */
interface ApiAnswer { data?: ApiData; errors?: { message: string; extensions?: { code?: string } }[] }

type ViewKey = import("./enums.js").ViewKey;

interface StatusGroup { state: WorkflowState; issues: Issue[] }

interface Display {
  by: Ordering;
  reversed: boolean;
  recency: boolean;
  completed: Completed;
}

/** What every row of one drawing shares (parts/issue-list.js) */
interface Look { theme: Theme; identifierWidth: number; estimateWidth: number; popupIssueId: string | null }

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

// The members of two enums, to name a case of a union by its member
type KeyActions = typeof import("./enums.js").KeyAction;
type RequestKinds = typeof import("./enums.js").RequestKind;

/** A copy shortcut (lib/keys.js): the entry, the spellings of its key, the modifiers held with it, the keys shown */
interface CopyKey { what: CopyWhat; keys: string[]; held: { shift?: boolean; alt?: boolean }; caps: string[] }

/** A value of a closed set and its label, as a dropdown offers it (config.js) */
interface NamedOption<T extends string> { id: T; label: string }

/** What a key press in the panel asks for (lib/keys.js): `do`, and what that one needs */
type KeyAsk =
  | { do: KeyActions["COMMANDS"]; page?: Property }
  | { do: KeyActions["COPY"]; what: CopyWhat }
  | { do: KeyActions["VIEW"]; nth: number }
  | { do: KeyActions["CHOOSE"]; page: Property }
  | { do: KeyActions["TICK"]; extend: boolean }
  | { do: KeyActions["MOVE"]; by: 1 | -1 }
  | { do: KeyActions["COMPOSE" | "OPEN" | "RELOAD" | "DISPLAY" | "UNASSIGN" | "UNTICK"] };

/** A row of the command window. `note` follows its label, dimmed */
interface Choice {
  label: string;
  note?: string;
  icon: NativeElement;
  /** The shortcut obeyed, as lib/keys.js spells it */
  key?: string | null;
  /** How the shortcut shows, when that is not the key in capitals */
  caps?: string[];
  /** Whether all ("all") or part ("some") of the issues already have this value */
  mark?: Mark | null;
  /** The block of the list it belongs to: a rule is drawn between blocks */
  group?: number;
  /** The block's name, drawn above it instead of a rule */
  title?: string;
  run: () => void;
}

/** Work on issues, which the panel does when a popup, a key or a drop asks for it */
type Work =
  // The same change on every issue
  | { kind: RequestKinds["UPDATE"]; input: IssueUpdate }
  // A change to a comment of the open page. "start-edit" opens its field, "confirm-delete" the dialog that asks first
  | { kind: RequestKinds["COMMENT"]; change: CommentChange | CommentAction; comment: string;
    body?: string }
  // Text for the clipboard, and the toast that says so
  | { kind: RequestKinds["CLIPBOARD"]; text: string; label: string }
  // Each issue to its own team's status of that name
  | { kind: RequestKinds["STATUS"]; name: string }
  // One entry of the Copy menu
  | { kind: RequestKinds["COPY"]; what: CopyWhat }
  // A checkout and an agent on the issue
  | { kind: RequestKinds["START"]; instructions: string }
  // The issue's page in the tracker
  | { kind: RequestKinds["OPEN"] };

/** What a popup asks for: work on issues, display options that changed, or the tracker's composer for a team */
type Ask = Work | { kind: RequestKinds["DISPLAY"]; change: Partial<Display> }
  | { kind: RequestKinds["COMPOSE"]; team: MyTeam };

/**
 * What the person wrote of the agent's first message (lib/start.js): the settings' prompts before and after the issue,
 * and the instructions typed in Start's field
 */
interface PromptParts { preIssuePrompt?: string; instructions?: string; postIssuePrompt?: string }

/** A request to the panel: the ids of its issues, and `at` once it is sent, which tells it from the one before */
type PanelRequest = Ask & { ids: string[]; at?: number };

/** The issue a popup is open on, the overlay of that popup, and the id of the page's control that opened it */
interface OpenOn { issue: string; owner: string; anchor?: string }

// The popups' props below are type aliases, not interfaces: Herdr takes them as a record, which an interface cannot
// pass for
type IssueMenuProps = {
  part: "issue-menu"; issues: Issue[]; teams: Team[]; myId: string; agentName?: string | null; frame?: Bounds;
  origin?: Point; row?: Bounds;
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
  /** How many rows the list of a popup shows at once, when the room is short: it scrolls past them */
  visible?: number;
};
type DisplayProps = { part: "display"; display: Display };
/** The signed-in user's teams: to pick the one a new issue goes in, or with `issue` the one that issue moves to */
type TeamPickerProps = { part: "teams"; teams: MyTeam[]; issue?: Issue };
/**
 * The label picker of an issue: every label its team offers, and the ids listed first (those most used on the
 * signed-in user's issues). With `group`, the page of that group's labels, opened beside the picker. `list` is the
 * height of its list, in style pixels
 */
type LabelsProps = {
  part: "labels"; issue: Issue; labels: AnyLabel[]; frequent: string[]; group?: string; parent?: string;
  /** A group's page opened from a label of the issue (no `parent`): it has a search field, and closes on a choice */
  standalone?: boolean;
  frame?: Bounds;
  list: number;
};

type CommentMenuProps = { part: "comment-menu"; issue: Issue; comment: PageComment; isMine: boolean };
type ConfirmDeleteProps = { part: "confirm-delete"; issue: Issue; comment: PageComment };

type PopupProps = CommentMenuProps | ConfirmDeleteProps | IssueMenuProps | CopyMenuProps | StartProps | CommandsProps
  | DisplayProps | TeamPickerProps
  | LabelsProps;

/** The props a popup's part is built from: those it was opened with, and the id Herdr gave its overlay */
type Opened<Props> = Props & { overlay: string };

/** The props of any copy of the mod: a popup's, the button's, or none for the panel */
type PartProps = Opened<PopupProps> | { part?: "button"; overlay?: string } | PanelProps;

/**
 * The person's settings, given to the panel's block in their layout. `agent` is the key, in Herdr's table of
 * programs, of the agent Start runs. `pre_linear_issue_prompt` opens that agent's first message and
 * `post_linear_issue_prompt` ends it, after the issue: each a text, or its lines. `api` is the address of a stand-in
 * for the tracker's API. `bare` drops the panel's own box, as Herdr's Files and Changes do in its `main` layout
 */
interface PanelProps {
  part?: undefined; overlay?: undefined; agent?: string; pre_linear_issue_prompt?: string | string[];
  post_linear_issue_prompt?: string | string[]; api?: string; bare?: boolean;
  /** @deprecated Use `pre_linear_issue_prompt`, which wins when both are set */
  start_prompt?: string | string[];
}

/** An agent people can start, as Herdr lists them: its key and name in the table of programs, and how to run it */
interface Agent { key: string; name: string; run: string[]; installed: boolean }

/** The panel, as the list it draws reads it (parts/issue-list.js) */
type Panel = import("./parts/panel.js").Panel;

/** One part of the mod. `replaced` is set by a popup that only made way for another one */
interface Part {
  render(theme: Theme, context: Context): NativeElement;
  replaced?: boolean;
  release?(): void;
}

type PartClass = new (props: PartProps, context: Context) => Part;
