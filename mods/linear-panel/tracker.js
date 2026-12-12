import { URL } from "url";
import { exec, notify, window } from "herdr";
import { TOAST_MS } from "./config.js";
import { Platform } from "./enums.js";
import { Palette } from "./style.js";

export const API = "https://api.linear.app/graphql";
const APP_SCHEME = "linear";
/** The protocol of an address that the tracker's app also opens under its own scheme. */
const WEB_PROTOCOL = "https:";
/**
 * The programs that the mod runs: those that open an address on each system, the one that reads the Windows registry,
 * and the shells that read the API key.
 */
const Program = Object.freeze({
  CMD: "cmd", OPEN: "open", REG: "reg", RUNDLL32: "rundll32", SH: "sh", XDG_OPEN: "xdg-open",
});
/** The arguments that come before the address or the name in each program's command line. */
const ProgramArgs = Object.freeze({
  CMD_ECHO: ["/c", "echo"],
  OPEN_APP: ["-a"],
  REG_QUERY: ["query"],
  REG_DEFAULT_VALUE: ["/ve"],
  RUNDLL32_OPEN: ["url.dll,FileProtocolHandler"],
  SH_SCRIPT: ["-c"],
});
/** For a variable that is not set, cmd prints the name back with this sign around it. */
const CMD_VARIABLE_SIGN = "%";
const DEFAULT_PLATFORM = Platform.MAC;
/**
 * The tracker's own app draws some of its default colors in other shades, which stay readable on a dark background.
 * @type {Lookup<Color>}
 */
const DRAWN_AS = Object.freeze({ "#0f783c": "#27a644" });
export const HOST = "linear.app";
const KEY_ITEM = "herdr-linear";
export const KEY_PAGE_PATH = "settings/account/security";
const KEY_VARIABLE = "LINEAR_API_KEY";
/** The name of the issue tracker that the panel reads its issues from. */
export const NAME = "Linear";
/**
 * The addresses that the mod passes to the system, which are web pages and the tracker's own addresses. The pattern
 * never matches a file, a share or a program.
 */
const OPENABLE_ADDRESS = new RegExp(`^(https?|${APP_SCHEME})://`, "i");
const PLATFORMS = Object.values(Platform);
const SITE = `https://${HOST}/`;
export const KEY_PAGE = `${SITE}${KEY_PAGE_PATH}`;
/** The id of the panel's block in the layout, and its name in the tab bar's list of side panels. */
export const SLOT = "linear";
/** The mod treats a system that it has no commands for as this one, which is the closest to it. */
const UNKNOWN_PLATFORM_AS = Platform.LINUX;

/** @param {Color | null | undefined} color */
export function drawnColor(color) {
  return color ? DRAWN_AS[color.toLowerCase()] ?? color : Palette.NEUTRAL_GREY;
}

function platform() {
  const reported = window()?.platform ?? DEFAULT_PLATFORM;
  return PLATFORMS.includes(reported) ? reported : UNKNOWN_PLATFORM_AS;
}
export function isMac() {
  return platform() === Platform.MAC;
}

/**
 * Runs a program and returns whether it succeeded. A program that is not installed counts as a failure.
 * @param {string} command
 * @param {string[]} args
 */
function succeeded(command, args) {
  return exec(command, args).then((result) => result.code === 0, () => false);
}

/**
 * Returns whether a program accepted the address. On Windows the result is always true.
 * @param {string} address
 */
function browse(address) {
  if (!OPENABLE_ADDRESS.test(address)) return Promise.resolve(false);
  if (platform() === Platform.WINDOWS) return succeeded(Program.RUNDLL32, [...ProgramArgs.RUNDLL32_OPEN, address]);
  return succeeded(platform() === Platform.LINUX ? Program.XDG_OPEN : Program.OPEN, [address]);
}

/** @param {string} address */
async function browseOrNotify(address) {
  const opened = await browse(address);
  if (!opened) notify({ title: `Could not open ${address}`, timeout: TOAST_MS });
  return opened;
}

/**
 * Returns the same address under the tracker's own scheme, which its desktop app opens.
 * @param {string} address
 */
function appAddress(address) {
  try {
    const { protocol, host, pathname, search, hash } = new URL(address);
    return protocol === WEB_PROTOCOL ? `${APP_SCHEME}://${host}${pathname}${search}${hash}` : address;
  } catch {
    return address;
  }
}

/**
 * Opens a page of the tracker in its desktop app, else in the browser. On macOS and Linux, opening an address that no
 * app is registered for fails, and the mod then opens the page in the browser. Windows asks the user what to do
 * instead, so there the mod first checks the registry for the app.
 * @param {string} url
 */
export async function openPage(url) {
  const app = appAddress(url);
  if (platform() === Platform.WINDOWS) {
    const registryKey = `HKCR\\${APP_SCHEME}`;
    const query = [...ProgramArgs.REG_QUERY, registryKey, ...ProgramArgs.REG_DEFAULT_VALUE];
    const hasApp = await succeeded(Program.REG, query);
    return browseOrNotify(hasApp ? app : url);
  }
  return (await browse(app)) || browseOrNotify(url);
}

/**
 * Opens an address. A page of the tracker opens in its app first, and any other address opens in the browser. A page
 * that the mod knows to be the tracker's, such as an issue or a cycle, goes straight to `openPage`.
 * @param {string} url
 */
export function openLink(url) {
  return url.startsWith(SITE) ? openPage(url) : browseOrNotify(url);
}

export async function openApp() {
  if (platform() !== Platform.MAC) return openPage(SITE);
  if (!(await succeeded(Program.OPEN, [...ProgramArgs.OPEN_APP, NAME]))) await browseOrNotify(SITE);
}

/** @param {MyTeam} team */
export function composeIssue(team) {
  return openPage(`${SITE}team/${encodeURIComponent(team.key)}/new?assignee=me`);
}

/**
 * @param {Issue} issue
 * @param {Cycle} cycle
 */
export function openCycle(issue, cycle) {
  return openPage(`${SITE}team/${encodeURIComponent(issue.team.key)}/cycle/${cycle.number}`);
}

/**
 * The command that reads the key from the system's secret store. Windows has no such store, so there the mod reads
 * only the environment variable.
 * @type {Lookup<string>}
 */
const STORED_KEY_COMMAND = Object.freeze({
  [Platform.MAC]: `security find-generic-password -s ${KEY_ITEM} -w`,
  [Platform.LINUX]: `secret-tool lookup service ${KEY_ITEM}`,
});

/** Returns the API key, or "" when there is none. */
export async function apiKey() {
  if (platform() === Platform.WINDOWS) {
    const variable = `${CMD_VARIABLE_SIGN}${KEY_VARIABLE}${CMD_VARIABLE_SIGN}`;
    const answer = (await exec(Program.CMD, [...ProgramArgs.CMD_ECHO, variable])).stdout.trim();
    return answer.startsWith(CMD_VARIABLE_SIGN) ? "" : answer;
  }
  const script = `printf %s "\${${KEY_VARIABLE}:-$(${STORED_KEY_COMMAND[platform()]} 2>/dev/null)}"`;
  return (await exec(Program.SH, [...ProgramArgs.SH_SCRIPT, script])).stdout.trim();
}

export function keySetup() {
  if (platform() === Platform.WINDOWS) {
    return {
      how: `Set it as ${KEY_VARIABLE} from a terminal, with your key in place of KEY, then restart Herdr:`,
      command: `setx ${KEY_VARIABLE} KEY`,
    };
  }
  const [store, command] = platform() === Platform.MAC
    ? ["the macOS Keychain", `security add-generic-password -U -a "$USER" -s ${KEY_ITEM} -w`]
    : ["your keyring", `secret-tool store --label="${NAME} API key" service ${KEY_ITEM}`];
  return {
    how: `Export it as ${KEY_VARIABLE}, or store it in ${store} from a terminal (it prompts for the key):`,
    command,
  };
}
