const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
export const DAY_MS = 24 * HOUR;
const YEAR = 365.25 * DAY_MS;
const MONTH = YEAR / 12;
const SECONDS = Object.freeze({ unit: "s", length: SECOND });
/**
 * The units of a duration, longest first. There are no weeks, so 15 days read "15d". A month is a twelfth of a year,
 * so "12mo" never shows.
 * @type {readonly { unit: string, length: number }[]}
 */
const UNITS = Object.freeze([
  { unit: "y", length: YEAR }, { unit: "mo", length: MONTH }, { unit: "d", length: DAY_MS },
  { unit: "h", length: HOUR }, { unit: "min", length: MINUTE }, SECONDS,
]);

/**
 * Returns how long an issue has been in each status, in the order the issue first entered them. A status entered twice
 * adds up both spans. `spans` are oldest first. The span with no end lasts until `now` and marks its status as
 * `current`.
 * @param {StatusSpan[]} spans
 * @param {number} now
 * @return {StatusTime[]}
 */
export function timeInStatuses(spans, now) {
  /** @type {Map<string, StatusTime>} */
  const times = new Map();
  for (const { state, startedAt, endedAt } of spans) {
    if (!state) continue;
    const ms = Math.max(0, (endedAt ? Date.parse(endedAt) : now) - Date.parse(startedAt));
    times.set(state.id, { state, ms: (times.get(state.id)?.ms ?? 0) + ms, current: !endedAt });
  }
  return [...times.values()];
}

/**
 * Formats a duration in the longest unit that fits, rounded down. For example, 7.6 hours read "7h".
 * @param {number} ms
 */
export function timeLabel(ms) {
  const age = Math.max(0, ms);
  const { unit, length } = UNITS.find((entry) => age >= entry.length) ?? SECONDS;
  return `${Math.floor(age / length)}${unit}`;
}
