import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { click, field, find, focuses, send, text } from "../host/elements.js";
import { host, reset } from "../host/herdr.js";
import { mount } from "../host/mount.js";
import { BACK, sampleIssues } from "../fixtures.js";
import { CHIP_PX, FIRST_CHOICE_LEAD_PX } from "./panel-helpers.js";
import { leadFor } from "../../mods/linear-panel/parts/command-sizes.js";

const [fixLogin] = sampleIssues();

/**
 * Starts the command window on BACK-1, as the panel opens it, at `page`.
 * @param {string} page
 */
function openCommands(page) {
  return mount({ part: "commands", targets: [fixLogin], teams: [BACK], page, myId: "me", overlay: "commands" });
}

beforeEach(() => reset());

describe("the command window", () => {
  it("lights the row the pointer moves onto, and redraws once, not again while the pointer moves along it", () => {
    const commands = openCommands("status");
    const root = commands.draw();
    const before = commands.context.notified;
    send(root, find(root, "command-3"), "on_mouse_move", {}, commands.context);
    send(root, find(root, "command-3"), "on_mouse_move", {}, commands.context);
    assert.equal(commands.context.notified - before, 1);
    assert.equal(find(commands.draw(), "command-3").$.style.bg, "theme.selected");
  });

  it("opens the priority page and the estimate page from their rows among the actions", () => {
    for (const [row, property] of [["command-3", "priority"], ["command-4", "estimate"]]) {
      const commands = openCommands("actions");
      const root = commands.draw();
      click(root, find(root, row), commands.context);
      assert.match(field(commands.draw()).placeholder, new RegExp(` ${property} to…$`));
    }
  });

  it("still opens, with the keyboard, where Herdr refuses to bind Escape for it", () => {
    reset({ bound: Object.freeze([]) });
    const commands = openCommands("actions");
    assert.match(text(commands.draw()), /Actions/);
    assert.deepEqual(host.bound, []);
    assert.ok(focuses(commands.draw()) > 0);
  });

  it("lowers its first choice by the chip's height when the chip names the issues above the choices", () => {
    assert.equal(leadFor({ hideIssueChip: false }), FIRST_CHOICE_LEAD_PX + CHIP_PX);
  });
});
