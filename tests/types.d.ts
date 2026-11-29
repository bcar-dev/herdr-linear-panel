// What the tests' stand-ins for Herdr add to Herdr's types, for the tests' type check only (tests/jsconfig.json).
// The mod's own check never reads this file

/** What a stand-in element recorded of the calls that describe it (host/elements.js) */
interface Recorded {
  kind: string;
  args: unknown[];
  id: string | null;
  children: (NativeElement | string | number)[];
  handlers: Record<string, ((...args: unknown[]) => unknown)[]>;
  style: Record<string, unknown>;
  hover: Record<string, unknown> | null;
  focus: Record<string, unknown> | null;
  /** The props of the copy that drew it (host/mount.js) */
  copy?: unknown;
}

declare module "gpui-kit" {
  interface NativeElement {
    /** What the stand-in recorded; Herdr's own elements have no such field */
    $: Recorded;
  }
}

/** The fields a test reads and sets on the stand-in's text fields (host/gpui-base.js) */
interface StandInField {
  text: string;
  focused: number;
  placeholder?: string;
  /** Set for the field's focus and blur to reach the mod, as Herdr tells them */
  context: Context | null;
  selected: { start: number; end: number };
  type(text: string, context: Context): void;
  submit(context: Context): void;
}

declare module "gpui-base" {
  interface InputState extends StandInField {}
  interface TextareaState extends StandInField {}
  interface ScrollHandle {
    /** Where a test scrolled the area to */
    scrolled: number;
    /** The child last asked to be shown */
    revealed: number | null;
    released: boolean;
  }
}

/** A timer the fake context holds until a test runs it */
interface FakeTimer {
  ms: number;
  run: (context: FakeContext) => void;
  repeats?: boolean;
}

/** The fake context (host/mount.js): Herdr's, with what a test counts and the timers it runs */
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

/** Every part a copy of the mod can show: a test reads the one its props picked */
type AnyPart = import("../mods/linear-panel/parts/panel.js").Panel
  & import("../mods/linear-panel/parts/label-picker.js").LabelPicker
  & import("../mods/linear-panel/parts/commands.js").Commands
  & import("../mods/linear-panel/parts/team-picker.js").TeamPicker
  & import("../mods/linear-panel/parts/issue-menu.js").IssueMenu
  & import("../mods/linear-panel/parts/start-prompt.js").StartPrompt;

/** A copy of the mod a test drives (host/mount.js) */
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

/** What a test may set on the fake tracker (fixtures.js) */
interface TrackerOptions {
  issues?: Issue[];
  teams?: (Team & Pick<MyTeam, "key" | "name">)[];
  myTeams?: Pick<MyTeam, "id" | "key" | "name">[];
  key?: string;
  error?: string | null;
  more?: boolean;
  projectMembers?: Record<string, Member[]>;
}

/** What a test may set when it starts the panel (fixtures.js): the tracker's options, and the fake app's */
interface StartOptions extends TrackerOptions {
  load?: boolean;
  app?: Record<string, unknown>;
  git?: (args: string[], options: { cwd?: string; timeout?: number }) => unknown;
  settings?: Partial<PanelProps>;
  stored?: Record<string, string>;
}

/** An API filter as the panel sends it (lib/listing.js) */
interface ApiFilter {
  and?: ApiFilter[];
  or?: ApiFilter[];
  [field: string]: unknown;
}

/** The variables of a request, with the ones the tests read typed */
interface AskedVariables {
  ids?: string[];
  id?: string;
  cycle?: ApiFilter;
  all?: ApiFilter | null;
  [name: string]: unknown;
}

/** A request the fake tracker answered */
interface AskedRequest {
  kind: string;
  variables: AskedVariables;
  url: string;
  authorization: string;
}

/** The fake tracker (fixtures.js): what it holds, what it was asked, and the app's `fetch` and `exec` it answers */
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
  fetch?: (url: string, options: { body: string; headers: Record<string, string> })
    => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
  exec?: (command: string) => unknown;
  kinds?: () => string[];
}

/** How the tests' fake repository answers git (parts/button-start.test.js) */
interface GitAnswers {
  /** What `git worktree list --porcelain` prints */
  list?: string;
  branchExists?: boolean;
  validBranch?: boolean;
  /** What `git worktree add` answers */
  add?: { code?: number; stdout?: string; stderr?: string };
}

/** Every field a request to the panel may carry, for a test that reads the one it expects */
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
