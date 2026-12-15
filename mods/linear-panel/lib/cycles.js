import { StatusIcon, startedIcon } from "./teams.js";
import { DOT_SEPARATOR } from "./text.js";

const MONTHS = Object.freeze(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
const SATURDAY = 6;
const SUNDAY = 0;

/**
 * Where a cycle stands in time among its team's cycles. `CURRENT` is the one running. `NEXT` is the first to come and
 * `FUTURE` is any after it. `PREVIOUS` is the last to end and `PAST` is any before it.
 */
export const CycleTense = Object.freeze({
  CURRENT: "current", FUTURE: "future", NEXT: "next", PAST: "past", PREVIOUS: "previous",
});
/** @typedef {typeof CycleTense[keyof typeof CycleTense]} CycleTense */

/** @type {Partial<Record<CycleTense, string>>} */
export const TENSE_LABELS = Object.freeze({
  [CycleTense.CURRENT]: "Current", [CycleTense.NEXT]: "Upcoming", [CycleTense.PREVIOUS]: "Previous",
});

/** @type {Record<CycleTense, string>} */
const TENSE_ICONS = Object.freeze({
  [CycleTense.CURRENT]: "view-cycle", [CycleTense.FUTURE]: "cycle-future", [CycleTense.NEXT]: "cycle",
  [CycleTense.PAST]: "cycle-past", [CycleTense.PREVIOUS]: "cycle-past",
});

/** @param {CycleTense} tense */
export function cycleIcon(tense) {
  return TENSE_ICONS[tense];
}

/** @param {Cycle} cycle */
export function cycleName(cycle) {
  return cycle.name || `Cycle ${cycle.number}`;
}

/**
 * Returns true when the cycle starts after `now`.
 * @param {Pick<Cycle, "startsAt">} cycle
 * @param {number} now
 */
export function isUpcoming(cycle, now) {
  return Date.parse(cycle.startsAt) > now;
}

/**
 * @param {Cycle} cycle
 * @param {Cycle[]} cycles
 * @param {number} now
 * @return {CycleTense}
 */
export function tense(cycle, cycles, now) {
  const starts = Date.parse(cycle.startsAt);
  const ends = Date.parse(cycle.endsAt);
  if (isUpcoming(cycle, now)) {
    return cycles.some((other) => now < Date.parse(other.startsAt) && Date.parse(other.startsAt) < starts)
      ? CycleTense.FUTURE : CycleTense.NEXT;
  }
  if (ends > now) return CycleTense.CURRENT;
  return cycles.some((other) => ends < Date.parse(other.endsAt) && Date.parse(other.endsAt) <= now) ? CycleTense.PAST
    : CycleTense.PREVIOUS;
}

/**
 * Returns the cycles the picker offers, in this order: the current one, those to come by start date, then the previous
 * one. The list leaves out a past cycle. Such a cycle was the previous one when the tracker sent the team's cycles,
 * and another cycle has ended since.
 * @param {Cycle[]} cycles
 * @param {number} now
 */
export function pickable(cycles, now) {
  const listed = [...cycles].sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt));
  /** @param {CycleTense[]} tenses */
  const only = (tenses) => listed.filter((cycle) => tenses.includes(tense(cycle, cycles, now)));
  return [...only([CycleTense.CURRENT, CycleTense.NEXT, CycleTense.FUTURE]), ...only([CycleTense.PREVIOUS])];
}

/**
 * Returns the cycle's dates in local time, for example "Nov 10 - Nov 23". The range ends on the cycle's last day,
 * since `endsAt` is the midnight after that day.
 * @param {Cycle} cycle
 */
export function dateRange(cycle) {
  /** @param {number} time */
  const day = (time) => `${MONTHS[new Date(time)
    .getMonth()]} ${new Date(time)
    .getDate()}`;
  return `${day(Date.parse(cycle.startsAt))} - ${day(Date.parse(cycle.endsAt) - 1)}`;
}

/**
 * @param {Cycle} cycle
 * @param {Cycle[]} cycles
 * @param {number} now
 */
export function cycleNote(cycle, cycles, now) {
  return [dateRange(cycle), TENSE_LABELS[tense(cycle, cycles, now)]].filter(Boolean).join(DOT_SEPARATOR);
}

/**
 * Returns the weekdays left in the cycle, today included. On the cycle's last Friday, it returns 1.
 * @param {Cycle} cycle
 * @param {number} now
 */
export function weekdaysLeft(cycle, now) {
  const ends = Date.parse(cycle.endsAt);
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  let left = 0;
  for (; day.getTime() < ends; day.setDate(day.getDate() + 1)) {
    if (day.getDay() !== SUNDAY && day.getDay() !== SATURDAY) left++;
  }
  return left;
}

/** @param {number} done The share done, from 0 to 1. */
export function progressIcon(done) {
  return done <= 0 ? StatusIcon.UNSTARTED : done >= 1 ? StatusIcon.COMPLETED
    : startedIcon(done);
}
