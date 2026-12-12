import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { addOpenPopup, markPopupIssue, popupIssueId, popups, projectMembersOf, writeProjectMembers }
  from "../../mods/linear-panel/channel.js";
import { logo, priorityEntry } from "../../mods/linear-panel/config.js";
import { isShown } from "../../mods/linear-panel/dock.js";
import { zoom } from "../../mods/linear-panel/focus.js";
import { keySetup, openPage } from "../../mods/linear-panel/tracker.js";
import { partial, sampleIssues, startPanel } from "../fixtures.js";
import { host, reset } from "../host/herdr.js";
import { mount } from "../host/mount.js";

const [fixLogin, auditLog] = sampleIssues();
/**
 * Returns a layout whose side panel shows `active`, beside the other blocks given.
 * @param {string} active
 * @param {LayoutNode[]} [others]
 */
function layoutShowing(active, others = []) {
  const panel = { id: "panel", hidden: false, children: [{ id: "panel-body", active }] };
  return { id: "root", children: [...others, panel] };
}

beforeEach(() => reset());

describe("the side panel's place in the layout", () => {
  it("is shown when the side panel is open on it, past any block before the side panel", () => {
    reset({ layout: layoutShowing("linear", [{ id: "editor" }]) });
    assert.equal(isShown(), true);
  });

  it("is hidden when the side panel shows another panel, or when the layout has no side panel", () => {
    for (const layout of [layoutShowing("files"), { id: "root", children: [{ id: "editor" }] }]) {
      reset({ layout });
      assert.equal(isShown(), false);
    }
  });
});

describe("the zoom", () => {
  it("is the person's zoom, or 1 when their settings give none or no number", () => {
    assert.deepEqual([{ zoom: 1.25 }, {}, { zoom: "large" }].map((settings) => {
      reset({ settings });
      return zoom();
    }), [1.25, 1, 1]);
  });
});

describe("the tracker's look", () => {
  it("shows the light logo on a dark theme and the dark logo on a light one", () => {
    assert.deepEqual([logo(true), logo(false)],
      ["mods/linear-panel/brand/logo-light.svg", "mods/linear-panel/brand/logo-dark.svg"]);
  });

  it("shows a priority the mod does not know as No priority", () => {
    assert.deepEqual([priorityEntry(2).label, priorityEntry(9).label, priorityEntry(null).label],
      ["High", "No priority", "No priority"]);
  });
});

describe("a copy of the mod", () => {
  it("refuses a popup it has no part for", () => {
    assert.throws(() => mount({ part: "nonsense", overlay: "overlay-1" }), /^Error: Unknown part: nonsense$/);
  });

  it("leaves the popups alone and keeps the keyboard when the panel itself closes", async () => {
    const panel = await startPanel();
    addOpenPopup("overlay-4");
    markPopupIssue(fixLogin, "overlay-4");
    const before = { ...host.shared };
    panel.view.close();
    assert.deepEqual(host.shared, before);
  });

  it("clears the popups that the last run of Herdr left open when the panel starts", async () => {
    addOpenPopup("overlay-4");
    markPopupIssue(fixLogin, "overlay-4");
    mount();
    assert.deepEqual([popups(), popupIssueId()], [[], null]);
  });
});

describe("the members of a project", () => {
  const inProject = (issue, id) => ({ ...issue, project: partial({ id }) });

  it("lists the members of the project the issues share, once the panel has read them", () => {
    const ada = partial({ id: "ada", name: "Ada" });
    assert.deepEqual(projectMembersOf([inProject(fixLogin, "launch")]), []);
    writeProjectMembers({ launch: [ada] });
    assert.deepEqual(projectMembersOf([inProject(fixLogin, "launch"), inProject(auditLog, "launch")]), [ada]);
    assert.deepEqual(projectMembersOf([inProject(fixLogin, "refit")]), []);
  });

  it("lists nobody for issues of different projects, or of no project", () => {
    writeProjectMembers({ launch: [partial({ id: "ada" })] });
    assert.deepEqual(projectMembersOf([inProject(fixLogin, "launch"), inProject(auditLog, "refit")]), []);
    assert.deepEqual(projectMembersOf([{ ...fixLogin, project: null }]), []);
  });
});

describe("the tracker's pages on an unknown system", () => {
  it("takes a system that does not say what it is for macOS", () => {
    reset({ platform: undefined });
    assert.match(keySetup().how, /the macOS Keychain/);
  });

  it("opens an address that is not https in the browser as it is", async () => {
    await openPage("http://localhost:4747/issue/BACK-1");
    assert.deepEqual(host.ran.map((ran) => [ran.command, ran.args[0]]),
      [["open", "http://localhost:4747/issue/BACK-1"]]);
  });

  it("notifies when the address is not one", async () => {
    assert.equal(await openPage("BACK-1"), false);
    assert.deepEqual([host.ran, host.notes.map((note) => note.title)], [[], ["Could not open BACK-1"]]);
  });
});
