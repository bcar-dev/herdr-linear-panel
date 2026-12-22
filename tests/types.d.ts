/**
 * What a stand-in element of host/elements.js recorded of the calls that describe it. Only the tests' type check, set
 * up in tests/jsconfig.json, reads this file. The mod's own check never reads it.
 */
interface Recorded {
  kind: string;
  args: unknown[];
  id: string | null;
  children: (NativeElement | string | number)[];
  handlers: Record<string, ((...args: unknown[]) => unknown)[]>;
  style: Record<string, unknown>;
  hover: Record<string, unknown> | null;
  focus: Record<string, unknown> | null;
  /** The props of the copy of the mod that drew the element, which host/mount.js sets. */
  copy?: unknown;
}

declare module "gpui-kit" {
  interface NativeElement {
    /** What the stand-in recorded. Herdr's own elements have no such field. */
    $: Recorded;
  }
}

/** The fields a test reads and sets on the text fields of the stand-in in host/gpui-base.js. */
interface StandInField {
  text: string;
  focused: number;
  placeholder?: string;
  /** When a test sets it, the field's focus and blur call the mod's listeners, as they do in Herdr. */
  context: Context | null;
  selected: { start: number; end: number };
  type(text: string, context: Context): void;
  submit(context: Context): void;
}

declare module "gpui-base" {
  interface InputState extends StandInField {}
  interface TextareaState extends StandInField {}
  interface ScrollHandle {
    /** The position a test scrolled the area to. */
    scrolled: number;
    /** The index of the last child passed to `scroll_to_item`. */
    revealed: number | null;
    released: boolean;
  }
}

/** A timer the fake context holds until a test runs it. */
interface FakeTimer {
  ms: number;
  run: (context: FakeContext) => void;
  repeats?: boolean;
}

/** The fake context of host/mount.js. It has Herdr's context, plus what a test counts and the timers it runs. */
interface FakeContext extends Context {
  notified: number;
  stopped: boolean;
  clipboard: string | null;
  timers: FakeTimer[];
  running: number;
  closed: boolean;
  idle(): Promise<void>;
  elapse(ms?: number): void;
  tick(): void;
}

/** Every part a copy of the mod can show. A test reads the one that its props picked. */
type AnyPart = import("../mods/linear-panel/parts/panel.js").Panel
  & import("../mods/linear-panel/parts/label-picker.js").LabelPicker
  & import("../mods/linear-panel/parts/commands.js").Commands
  & import("../mods/linear-panel/parts/team-picker.js").TeamPicker
  & import("../mods/linear-panel/parts/issue-menu.js").IssueMenu
  & import("../mods/linear-panel/parts/start-prompt.js").StartPrompt;

/** A copy of the mod that a test drives, as host/mount.js starts it. */
interface Mounted {
  view: {
    part: AnyPart;
    close(): void;
    init(props: unknown, context: Context): void;
    render(context: Context): NativeElement;
  };
  context: FakeContext;
  draw(): NativeElement;
}

/** What a test may set on the fake tracker of fixtures.js. */
interface TrackerOptions {
  issues?: Issue[];
  teams?: (Team & Pick<MyTeam, "key" | "name">)[];
  myTeams?: Pick<MyTeam, "id" | "key" | "name">[];
  key?: string;
  error?: string | null;
  more?: boolean;
  projectMembers?: Record<string, Member[]>;
  labels?: AnyLabel[];
  customViews?: Record<string, FakeCustomView>;
}

/** A custom view of the fake tracker. It lists issues unless `modelName` says otherwise. */
interface FakeCustomView { name: string; modelName?: string; issues: Issue[]; limited?: boolean }

/**
 * What a test may set when it starts the panel with `startPanel` in fixtures.js. It has the tracker's options and the
 * fake app's.
 */
interface StartOptions extends TrackerOptions {
  load?: boolean;
  app?: Record<string, unknown>;
  git?: (args: string[], options: { cwd?: string; timeout?: number }) => unknown;
  settings?: Partial<PanelProps>;
  stored?: Record<string, string>;
}

/** An API filter as the panel sends it. lib/listing.js builds it. */
interface ApiFilter {
  and?: ApiFilter[];
  or?: ApiFilter[];
  [field: string]: unknown;
}

/** The variables of a request. The ones that the tests read have types. */
interface AskedVariables {
  ids?: string[];
  id?: string;
  cycle?: ApiFilter;
  all?: ApiFilter | null;
  [name: string]: unknown;
}

/** A request the fake tracker answered. */
interface AskedRequest {
  kind: string;
  variables: AskedVariables;
  url: string;
  authorization: string;
}

/**
 * The fake tracker of fixtures.js. It has what it holds, what it was asked, and the `fetch` and `exec` that answer the
 * fake app.
 */
interface FakeServer {
  issues: Issue[];
  asked: AskedRequest[];
  key: string;
  error: string | null;
  more: boolean;
  history: StatusSpan[];
  details: ApiData["pullRequests"]["nodes"];
  comments: PageComment[];
  labels: AnyLabel[];
  allLabels?: Record<string, IssueLabel[]>;
  labelsPerPage?: number;
  refuse?: boolean;
  projectMembers: Record<string, Member[]>;
  customViews: Record<string, FakeCustomView>;
  fetch?: (url: string, options: { body: string; headers: Record<string, string> })
    => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
  exec?: (command: string) => unknown;
  kinds?: () => string[];
}

/** How the fake repository of parts/button-start.test.js answers git. */
interface GitAnswers {
  /** What `git worktree list --porcelain` prints. */
  list?: string;
  branchExists?: boolean;
  validBranch?: boolean;
  /** What `git worktree add` returns. */
  add?: { code?: number; stdout?: string; stderr?: string };
}

/** Every field that a request to the panel may carry. A test reads the field it expects. */
interface RequestFields {
  kind?: string;
  ids?: string[];
  input?: IssueUpdate;
  change?: string | Partial<Display>;
  comment?: string;
  body?: string;
  name?: string;
  what?: string;
  text?: string;
  label?: string;
  instructions?: string;
  team?: MyTeam;
}
