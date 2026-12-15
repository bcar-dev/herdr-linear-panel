/**
 * The fake app behind this stand-in for Herdr's "herdr" module. A test sets what the app would answer and reads back
 * what the mod asked of it.
 */
export const host = {};

/**
 * Starts a fresh app on macOS, with the panel showing in the side panel and nothing stored. `changes` overrides any of
 * these fields.
 */
export function reset(changes = {}) {
  Object.assign(host, {
    /** The mod's loops that wait for a command. Each test starts afresh, so the list holds only that test's copies. */
    waiting: [],
    props: undefined,
    agentsError: null,
    platform: "macos",
    layout: { id: "root",
      children: [{ id: "panel", hidden: false, children: [{ id: "panel-body", active: "linear" }] }] },
    shared: {},
    settings: { zoom: 1 },
    /** The agents a person can start, the most picked first. */
    agents: [
      { key: "claude", name: "Claude Code", run: ["claude"], installed: true },
      { key: "codex", name: "Codex", run: ["codex", "--no-daemon"], installed: true },
    ],
    stored: {},
    files: {},
    spaces: [],
    panes: [],
    focused: null,
    /** The programs the mod ran, in order. */
    ran: [],
    /** The commands the mod ran, in order. */
    commands: [],
    /** The notifications the mod posted, in order. */
    notes: [],
    /** The overlays the mod opened, in order. */
    overlays: [],
    /** The ids of the overlays the mod closed, in order. */
    closed: [],
    /** What the mod wrote to the console as errors. */
    logged: [],
    checking: false,
    /** The key bindings that the mod passed to `bind_keys`. */
    bound: [],
    exec: () => ({ code: 0, stdout: "", stderr: "" }),
    fetch: () => { throw new Error("no fetch set for this test"); },
  }, changes);
  return host;
}
reset();

/** The colors Herdr's `theme()` names. Each stands for itself as "theme." followed by its name. */
const THEME_COLORS = [
  "background", "surface", "canvas", "chrome", "popover", "raised", "hover", "selected", "border", "input",
  "foreground", "muted", "dim", "accent", "accent_foreground", "solid", "solid_foreground", "selection", "working",
  "blocked", "done", "idle", "unknown", ...Array.from({ length: 16 }, (_, index) => `ansi${index}`),
];

export function theme() {
  return Object.fromEntries(THEME_COLORS.map((name) => [name, `theme.${name}`]));
}
export function window() {
  return { platform: host.platform };
}
export function props() {
  return host.props;
}
export function layout() {
  return host.layout;
}
export function settings() {
  return host.settings;
}
export function checking() {
  return host.checking;
}
export async function knownAgents() {
  if (host.agentsError) throw new Error(host.agentsError);
  return host.agents;
}
export function shared(key) {
  return host.shared[key];
}
export function setShared(key, value) { host.shared[key] = value; return null; }
export function spaces() {
  return host.spaces;
}
export function panes() {
  return host.panes;
}
export function focused() {
  return host.focused;
}
export function home() {
  return "/home/me";
}
export function appHome() {
  return "/home/me/.config/herdr-app";
}
export async function readTextFile(path) {
  return host.files[path] ?? null;
}

export async function exec(command, args = [], options = {}) {
  host.ran.push({ command, args, options });
  return { code: 0, stdout: "", stderr: "", ...(await host.exec(command, args, options)) };
}

export function run(name, args) {
  host.commands.push({ name, args });
  return null;
}

export function notify(note) {
  host.notes.push(note);
  return `note-${host.notes.length}`;
}

export function openOverlay(spec) {
  const id = `overlay-${host.overlays.length + 1}`;
  host.overlays.push({ id, ...spec });
  return id;
}

export function closeOverlay(id) {
  host.closed.push(id);
  return null;
}

/**
 * Returns the next command sent to the mod, as a key bound to "<mod>.<command>" sends it. A test sends one with
 * `sendCommand`.
 */
export function nextCommand() {
  return new Promise((resolve) => { host.waiting.push(resolve); });
}
export function sendCommand(name) {
  for (const resolve of host.waiting.splice(0)) {
    resolve(name);
  }
}
