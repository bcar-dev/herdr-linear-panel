import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { timeInStatuses, timeLabel } from "../../mods/linear-panel/lib/history.js";
import { partial } from "../fixtures.js";

/** @type {WorkflowState} */
const TRIAGE = partial({ id: "triage", name: "Triage" });
/** @type {WorkflowState} */
const DOING = partial({ id: "doing", name: "In Progress" });
/** @type {WorkflowState} */
const REVIEW = partial({ id: "review", name: "Code Review" });
function at(time) {
  return `2026-11-19T${time}.000Z`;
}
const NOW = Date.parse("2026-11-22T16:00:00.000Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("timeInStatuses", () => {
  it("tells the time in each status, and which one the issue is in", () => {
    const spans = [
      { state: TRIAGE, startedAt: at("16:06:42"), endedAt: at("16:50:22") },
      { state: DOING, startedAt: at("16:50:22"), endedAt: null },
    ];
    assert.deepEqual(timeInStatuses(spans, NOW), [
      { state: TRIAGE, ms: 2_620_000, current: false },
      { state: DOING, ms: NOW - Date.parse(at("16:50:22")), current: true },
    ]);
  });

  it("counts a status entered twice once, in the place it was first entered", () => {
    const spans = [
      { state: DOING, startedAt: at("10:00:00"), endedAt: at("11:00:00") },
      { state: REVIEW, startedAt: at("11:00:00"), endedAt: at("11:00:05") },
      { state: DOING, startedAt: at("11:00:05"), endedAt: null },
    ];
    const times = timeInStatuses(spans, Date.parse(at("12:00:05")));
    assert.deepEqual(times.map(({ state, ms, current }) => [state.name, ms, current]),
      [["In Progress", 7_200_000, true], ["Code Review", 5000, false]]);
  });

  it("leaves out a status that was deleted since", () => {
    assert.deepEqual(timeInStatuses([{ state: null, startedAt: at("10:00:00"), endedAt: at("11:00:00") }], NOW), []);
  });
});

describe("timeLabel", () => {
  it("tells a time in its longest unit, cut down to whole units, in days up to a month", () => {
    assert.deepEqual(
      [0, 5 * SECOND, 2_620_000, 3 * HOUR, 7.6 * HOUR, 2.97 * DAY, 15 * DAY, 100 * DAY, 364 * DAY, 800 * DAY]
        .map(timeLabel),
      ["0s", "5s", "43min", "3h", "7h", "2d", "15d", "3mo", "11mo", "2y"]);
  });
});

describe("timeLabel, at the edges of its units", () => {
  it("never tells twelve months: a year starts where the twelfth month would", () => {
    assert.deepEqual([30, 31, 364, 365, 366].map((days) => timeLabel(days * DAY)),
      ["30d", "1mo", "11mo", "11mo", "1y"]);
  });
});

describe("timeLabel, on a time that is slightly negative", () => {
  it("tells 0s: a clock a little ahead never makes a negative age", () => {
    assert.equal(timeLabel(-1500), "0s");
  });
});
