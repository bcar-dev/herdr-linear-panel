// The issue tracker this panel talks to: its name, addresses and API key, and what differs per operating system
import { URL } from "url";
import { exec, notify, window } from "herdr";
import { TOAST_MS } from "./config.js";
import { Platform } from "./enums.js";
import { Palette } from "./style.js";

export const API = "https://api.linear.app/graphql";
const APP_SCHEME = "linear";
const DEFAULT_PLATFORM = Platform.MAC;
/**
 * The tracker's own app draws some of its default colors in shades that read on a dark background
 * @type {Record<string, Color>}
 */
const DRAWN_AS = { "#0f783c": "#27a644" };
export const HOST = "linear.app";
const KEY_ITEM = "herdr-linear";
export const KEY_PAGE_PATH = "settings/account/security";
const KEY_VARIABLE = "LINEAR_API_KEY";
export const NAME = "Linear";
/** The addresses the mod hands to the system, web pages and the tracker's own: never a file, a share or a program */
const OPENABLE_ADDRESS = new RegExp(`^(https?|${APP_SCHEME})://`, "i");
const PLATFORMS = Object.values(Platform);
const SITE = `https://${HOST}/`;
export const KEY_PAGE = `${SITE}${KEY_PAGE_PATH}`;
/** The id of the panel's block in the layout, and its name in the tab bar's list of side panels */
export const SLOT = "linear";
/** A system this mod has no commands for is treated as the one closest to it */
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
 * Runs a program and tells whether it succeeded. A program that is not installed counts as a failure
 * @param {string} command
 * @param {string[]} args
 */
function succeeded(command, args) {
  return exec(command, args).then((result) => result.code === 0, () => false);
}

/**
 * Answers whether a program took the address. Windows always answers yes
 * @param {string} address
 */
function browse(address) {
  if (!OPENABLE_ADDRESS.test(address)) return Promise.resolve(false);
  if (platform() === Platform.WINDOWS) return succeeded("rundll32", ["url.dll,FileProtocolHandler", address]);
  return succeeded(platform() === Platform.LINUX ? "xdg-open" : "open", [address]);
}

/** @param {string} address */
async function browseOrNotify(address) {
  const opened = await browse(address);
  if (!opened) notify({ title: `Could not open ${address}`, timeout: TOAST_MS });
  return opened;
}

/**
 * Returns the same address under the tracker's own scheme, which its desktop app takes
 * @param {string} address
 */
function appAddress(address) {
  try {
    const { protocol, host, pathname, search, hash } = new URL(address);
    return protocol === "https:" ? `${APP_SCHEME}://${host}${pathname}${search}${hash}` : address;
  } catch {
    return address;
  }
}

/**
 * Opens a page of the tracker in its desktop app, else in the browser. On macOS and Linux, opening an address no app is
 * registered for fails, and the browser takes over. Windows asks the user what to do instead, so there the mod first
 * checks the registry for the app
 * @param {string} url
 */
export async function openPage(url) {
  const app = appAddress(url);
  if (platform() === Platform.WINDOWS) {
    return browseOrNotify((await succeeded("reg", ["query", `HKCR\\${APP_SCHEME}`, "/ve"])) ? app : url);
  }
  return (await browse(app)) || browseOrNotify(url);
}

/**
 * Opens an address. A page of the tracker opens in its app first, any other address in the browser. A page the mod
 * knows to be the tracker's (an issue, a cycle) goes straight to `openPage`
 * @param {string} url
 */
export function openLink(url) {
  return url.startsWith(SITE) ? openPage(url) : browseOrNotify(url);
}

export async function openApp() {
  if (platform() !== Platform.MAC) return openPage(SITE);
  if (!(await succeeded("open", ["-a", NAME]))) await browseOrNotify(SITE);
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
 * The command that reads the key from the system's secret store. Windows has none, so there the mod reads the variable
 * only
 * @type {Record<string, string>}
 */
const STORED_KEY_COMMAND = {
  [Platform.MAC]: `security find-generic-password -s ${KEY_ITEM} -w`,
  [Platform.LINUX]: `secret-tool lookup service ${KEY_ITEM}`,
};

/** Returns the API key, or "" when there is none */
export async function apiKey() {
  if (platform() === Platform.WINDOWS) {
    // cmd answers the name itself, percent signs included, for a variable that is not set
    const answer = (await exec("cmd", ["/c", "echo", `%${KEY_VARIABLE}%`])).stdout.trim();
    return answer.startsWith("%") ? "" : answer;
  }
  const script = `printf %s "\${${KEY_VARIABLE}:-$(${STORED_KEY_COMMAND[platform()]} 2>/dev/null)}"`;
  return (await exec("sh", ["-c", script])).stdout.trim();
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
