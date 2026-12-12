import { URL } from "url";
import { cleanAnswer } from "./lib/sanitize.js";
import { API, NAME, apiKey } from "./tracker.js";

const ANSWER_TIMEOUT_MS = 30_000;

/** @type {readonly string[]} */
const LOOPBACK_HOSTS = Object.freeze(["localhost", "127.0.0.1", "[::1]"]);
/** The key may go to an https address anywhere, and to an http one only on this computer. */
const Protocol = Object.freeze({ HTTP: "http:", HTTPS: "https:" });
const POST = "POST";
const JSON_TYPE = "application/json";

const NODES_FIELD = "nodes";

const RATE_LIMITED = "RATELIMITED";

const UNAUTHORIZED = 401;

let endpoint = API;
let cachedKey = "";
/** @type {((ms: number) => Promise<void>) | null} */
let wait = null;

/**
 * Points the requests at `address`, forgets the key, and keeps the panel's timer. A new panel starts from its own
 * address and reads the key again. Herdr's fetch has no timeout and the mod has no timer of its own, so the panel
 * passes its timer as `pause`. Without it, a request waits as long as its answer takes.
 * @param {string | undefined} address
 * @param {(ms: number) => Promise<void>} [pause]
 */
export function configure(address, pause) {
  endpoint = address ?? API;
  cachedKey = "";
  wait = pause ?? null;
}

/**
 * Returns `address`, or throws when the key may not be sent there. The key goes in a header of every request, so the
 * mod sends it only over https or to a program on this computer.
 * @param {string} address
 */
export function checkedEndpoint(address) {
  /** @type {InstanceType<typeof URL> | null} */
  let url = null;
  try {
    url = new URL(address);
  } catch {
    /** A `url` left null fails the check below, and the error reports it like any other refused address. */
  }
  const isLoopback = url?.protocol === Protocol.HTTP && LOOPBACK_HOSTS.includes(url.hostname);
  if (url?.protocol === Protocol.HTTPS || isLoopback) return address;
  throw new Error(`The api setting must be an https address, or an http one on this computer: ${address}`);
}

export class NoKey extends Error {
  constructor() { super("No API key"); }
}

export class RateLimited extends Error {}

/**
 * Returns the list, or throws when the tracker's answer has no list where the panel reads one. After a change in the
 * tracker's API, the error names the missing field, and nothing fails later where the list is drawn.
 * @template T
 * @param {T[] | null | undefined} list
 * @param {string} path The path to the list in the answer.
 * @return {T[]}
 */
export function listAt(list, path) {
  if (!Array.isArray(list)) throw new Error(`${NAME} answered without ${path}`);
  return list;
}

/**
 * Follows a connection's cursor to its last page. The result's `first` is the answer to the first request.
 * @template Node
 * @param {string} query
 * @param {Record<string, unknown>} variables
 * @param {(data: ApiData) => Connection<Node> | undefined} connectionIn
 * @param {string} path The path to the connection in the answer, which the error names when it is missing.
 */
export async function allNodes(query, variables, connectionIn, path) {
  /** @type {Node[]} */
  const nodes = [];
  /** @type {ApiData | null} */
  let first = null;
  /** @type {string | null} */
  let after = null;
  do {
    const data = await request(query, after ? { ...variables, after } : variables);
    first ??= data;
    const connection = connectionIn(data);
    nodes.push(...listAt(connection?.nodes, `${path}.${NODES_FIELD}`));
    after = connection?.pageInfo?.hasNextPage ? connection.pageInfo.endCursor : null;
  } while (after);
  return { first: /** @type {ApiData} */ (first), nodes };
}

/**
 * @param {(ms: number) => Promise<void>} pause
 * @return {Promise<never>}
 */
async function failAfterTimeout(pause) {
  await pause(ANSWER_TIMEOUT_MS);
  throw new Error(`${NAME} did not answer in time`);
}

/**
 * @param {string} query
 * @param {Record<string, unknown>} variables
 * @return {Promise<ApiData>}
 */
export async function request(query, variables) {
  const address = checkedEndpoint(endpoint);
  cachedKey ||= await apiKey();
  if (!cachedKey) throw new NoKey();
  const sent = fetch(address, {
    method: POST,
    headers: { "Content-Type": JSON_TYPE, Authorization: cachedKey },
    body: JSON.stringify({ query, variables }),
  });
  /** Herdr cannot cancel a request, so after the timeout the mod stops waiting and ignores any later answer. */
  const response = await (wait ? Promise.race([sent, failAfterTimeout(wait)]) : sent);
  if (response.status === UNAUTHORIZED) cachedKey = "";
  /**
   * A gateway in front of the API may answer with an error page. The error then names the HTTP status instead of the
   * failure to parse the page.
   * @type {ApiAnswer | null}
   */
  let body = null;
  try {
    body = /** @type {ApiAnswer} */ (await response.json());
  } catch {
    /** The answer is not JSON, so `body` stays null and the error below names only the HTTP status. */
  }
  const [refusal] = body?.errors ?? [];
  if (refusal?.extensions?.code === RATE_LIMITED) throw new RateLimited(refusal.message);
  if (refusal) throw new Error(refusal.message);
  if (!body?.data) throw new Error(`${NAME} answered ${response.status} with no data`);
  return cleanAnswer(body.data);
}
