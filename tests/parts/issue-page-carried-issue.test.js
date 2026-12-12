import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { send } from "../host/elements.js";
import { at, sampleIssues, startPanel } from "../fixtures.js";
import { carried, row } from "./panel-helpers.js";

describe("an issue carried off its row", () => {
  it("is no longer drawn beside the pointer once a reload no longer lists it", async () => {
    const panel = await startPanel();
    const root = panel.draw();
    send(root, row(root, "back-2"), "on_mouse_down:left", at(950, 200), panel.context);
    send(root, root, "on_mouse_move", at(950, 260), panel.context);
    assert.deepEqual(carried(panel.draw()), ["BACK-2"]);
    panel.server.issues = sampleIssues().filter((listed) => listed.id !== "back-2");
    panel.view.part.loader.reload(panel.context);
    await panel.context.idle();
    assert.deepEqual(carried(panel.draw()), []);
  });
});
