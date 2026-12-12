import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { find, hover, icons, press, send, text } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { WEB, at, startPanel } from "../fixtures.js";
import { enter, identifiers, row } from "./panel-helpers.js";

/** Starts a panel whose tracker sends the WEB team only, so the BACK issues have a team the panel never gets. */
function startWithoutBackTeam() {
  return startPanel({ teams: [WEB] });
}

describe("an issue whose team the tracker does not send", () => {
  it("still shows in the list, with its status, estimate and cycle", async () => {
    const panel = await startWithoutBackTeam();
    const root = panel.draw();
    assert.deepEqual(identifiers(root), ["BACK-1", "BACK-2", "BACK-3"]);
    assert.deepEqual(icons(find(root, "status-back-1")), ["status-started-4"]);
    assert.equal(text(find(root, "estimate-back-1")), "3");
    assert.deepEqual([text(find(root, "cycle-back-1")), icons(find(root, "cycle-back-1"))], ["12", ["view-cycle"]]);
  });

  it("shows its cycle's tooltip, in the tense the cycle's own dates give", async () => {
    const panel = await startWithoutBackTeam();
    enter(panel);
    const root = panel.draw();
    const mark = find(root, "cycle-back-1");
    hover(mark, true, panel.context);
    send(root, mark, "on_mouse_move", { ...at(1240, 200), bounds: { x: 1225, y: 190, width: 34, height: 20 } },
      panel.context);
    panel.context.elapse();
    assert.match(text(find(panel.draw(), "tooltip")),
      /^Cycle 12 Capacity: 20 pts 70% of 10 Current \d+ weekdays? left$/);
  });

  it("opens no status choices, since it has no team to offer them", async () => {
    const panel = await startWithoutBackTeam();
    enter(panel);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "s", panel.context);
    assert.deepEqual(host.overlays, []);
  });
});
