import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { click, field, find, focuses, hover, icons, press, send, text, texts, walk } from "../host/elements.js";
import { host, reset } from "../host/herdr.js";
import { mount } from "../host/mount.js";
import { latestRequest, writeProjectMembers } from "../../mods/linear-panel/channel.js";
import { BACK, FRAME, WEB, sampleIssues, settled } from "../fixtures.js";
import { FOCUS_RETRY_MS } from "../../mods/linear-panel/focus.js";
import { CHIP_PX, CHOICES_CHROME_PX, FIRST_CHOICE_LEAD_PX, ROW_PX, RULE_PX } from "./panel-helpers.js";
import { FRAME_CHROME_PX } from "../../mods/linear-panel/parts/menu.js";

const [fixLogin, auditLog, , landingPage] = sampleIssues();
/**
 * Returns the latest request of a popup to the panel, without the time of the request.
 * @return {RequestFields}
 */
function asked() {
  const { at: _at, ...request } = latestRequest() ?? {};
  return request;
}
function clickOn(popup, id) {
  const root = popup.draw();
  click(root, find(root, id), popup.context);
}
function pressKey(popup, key, modifiers) {
  return press(popup.draw(), key, popup.context, modifiers);
}
/** A menu entry's bounds in the window. The entry spans most of the width of the panel's `FRAME`. */
const MENU_ENTRY = { x: 905, y: 300, width: 270, height: 31 };

beforeEach(() => reset());

describe("issue menu", () => {
  const open = (issues = [fixLogin], teams = [BACK]) =>
    mount({ part: "issue-menu", issues, teams, myId: "me", agentName: "Codex", frame: FRAME, overlay: "menu" });
  const rest = (menu, id) => {
    const root = menu.draw();
    send(root, find(root, `entry-${id}`), "on_mouse_move", { bounds: MENU_ENTRY }, menu.context);
  };
  const highlightedIds = (menu) =>
    [...walk(menu.draw())].filter((node) => node.$.style.bg === "theme.selected")
      .map((node) => node.$.id);

  it("names its issue and lists what can be done to it", () => {
    assert.deepEqual(texts(open()
      .draw()), [
      "BACK-1 · Fix login", "Status", "S", "Priority", "P", "Assignee", "A", "Estimate", "⇧", "E", "Cycle", "⇧", "C",
      "Copy", "Open in Linear", "⌘", "Click", "Start with Codex…",
    ]);
  });

  it("offers no Start while there is no agent to start", () => {
    const props = { part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", agentName: null,
      overlay: "menu" };
    const menu = mount(props);
    assert.doesNotMatch(text(menu.draw()), /Start with/);
    assert.equal(find(menu.draw(), "entry-start"), null);
  });

  it("offers no estimate for a team that does not estimate, and only the priority without the team", () => {
    assert.doesNotMatch(text(open([landingPage], [WEB]).draw()), /Estimate/);
    assert.deepEqual(texts(open([fixLogin], [])
      .draw())
      .slice(0, 4), ["BACK-1 · Fix login", "Priority", "P", "Copy"]);
  });

  it("moves its page up, rather than shrink it, when the room under the entry runs out", () => {
    const menu = open();
    const root = menu.draw();
    send(root, find(root, "entry-status"), "on_mouse_move", { bounds: { ...MENU_ENTRY, y: 690 } }, menu.context);
    menu.context.elapse();
    const [page] = host.overlays;
    assert.equal(page.props.visible, BACK.states.length);
    assert.equal(page.at.y + page.height, FRAME.y + FRAME.height);
  });

  it("opens its page again against its edge when the zoom changes, as Herdr scales the menu from its corner", () => {
    const menu = open();
    rest(menu, "status");
    menu.context.elapse();
    host.settings.zoom = 0.5;
    const root = menu.draw();
    send(root, root, "on_size_change", { width: 114, height: 200 }, menu.context);
    menu.context.elapse();
    /**
     * The page that was open, and the page opened again after the zoom change. The menu shrank to half its size from
     * its corner, so its right edge is now in the middle of the entry, with room past it.
     */
    const [first, again] = host.overlays;
    assert.deepEqual(host.closed, [first.id]);
    assert.equal(again.at.x, MENU_ENTRY.x + MENU_ENTRY.width / 2);
    assert.equal(again.at.y + FIRST_CHOICE_LEAD_PX / 2, MENU_ENTRY.y + MENU_ENTRY.height / 4);
  });

  it("takes the keyboard when it opens", () => {
    const menu = open();
    assert.equal(focuses(menu.draw()), 1);
    menu.context.elapse();
    assert.equal(focuses(menu.draw()), 1 + FOCUS_RETRY_MS.length);
  });

  it("shows an entry's choices beside it once the pointer has rested there", () => {
    const menu = open();
    rest(menu, "status");
    assert.deepEqual(host.overlays, []);
    menu.context.elapse();
    /**
     * The entry's page. The panel has no room on the entry's right, so the page opens on its left, against the menu's
     * edge. The stand-in gives the menu the entry's bounds, so that edge is the entry's. The page's first choice is
     * level with the entry.
     */
    const [page] = host.overlays;
    assert.deepEqual([page.props.part, page.props.page, page.props.parent, page.props.hideIssueChip],
      ["commands", "status", "menu", true]);
    assert.equal(page.at.x, MENU_ENTRY.x - page.width);
    assert.equal(page.at.y + FIRST_CHOICE_LEAD_PX, MENU_ENTRY.y + MENU_ENTRY.height / 2);
    assert.equal(find(menu.draw(), "entry-status").$.style.bg, "theme.selected");
    assert.equal(host.shared["linear-panel.open"], undefined);
  });

  it("shows only the page of the entry the pointer ends on", () => {
    const menu = open();
    rest(menu, "status");
    rest(menu, "priority");
    menu.context.elapse();
    assert.deepEqual(host.overlays.map((overlay) => overlay.props.page), ["priority"]);
  });

  it("closes the page showing when the pointer rests on another entry", () => {
    const menu = open();
    rest(menu, "status");
    menu.context.elapse();
    rest(menu, "copy");
    menu.context.elapse();
    assert.deepEqual(host.closed, ["overlay-1"]);
    assert.deepEqual([host.overlays[1].props.part, host.overlays[1].props.parent], ["copy-menu", "menu"]);
    rest(menu, "open");
    menu.context.elapse();
    assert.deepEqual(host.closed, ["overlay-1", "overlay-2"]);
    assert.deepEqual(highlightedIds(menu), ["entry-open"]);
  });

  it("puts out the light of an entry that opens no page when the pointer leaves the menu", () => {
    const menu = open();
    rest(menu, "open");
    hover(menu.draw(), false, menu.context);
    assert.deepEqual(highlightedIds(menu), []);
    rest(menu, "status");
    hover(menu.draw(), false, menu.context);
    assert.deepEqual(highlightedIds(menu), ["entry-status"]);
  });

  it("moves its one light to the entry under the pointer at once, before that entry's page opens", () => {
    const menu = open();
    rest(menu, "status");
    menu.context.elapse();
    rest(menu, "priority");
    assert.deepEqual(highlightedIds(menu), ["entry-priority"]);
    assert.equal(find(menu.draw(), "entry-priority").$.hover, null);
  });

  it("shows an entry's page at once on a click", () => {
    const menu = open();
    rest(menu, "estimate");
    clickOn(menu, "entry-estimate");
    assert.deepEqual(host.overlays.map((overlay) => overlay.props.page), ["estimate"]);
  });

  it("gives way to a property's choices on its key, which then name the issue and light its row", () => {
    const menu = mount({ part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", frame: FRAME,
      origin: { x: 1020, y: 600 }, overlay: "menu" });
    pressKey(menu, "s");
    /**
     * The property's choices, in the menu's place. They open where the menu opened, pulled up so the taller list stays
     * inside the panel.
     */
    const [choices] = host.overlays;
    assert.deepEqual(host.closed, ["menu"]);
    assert.deepEqual([choices.props.page, choices.props.parent, choices.props.hideIssueChip, choices.at],
      ["status", undefined, false, { x: 1020, y: 506 }]);
    assert.deepEqual(host.shared["linear-panel.open"], { issue: "back-1", owner: "overlay-1" });
  });

  it("ignores the key of a property the issue cannot have", () => {
    const menu = open([landingPage], [WEB]);
    pressKey(menu, "e", { shift: true });
    pressKey(menu, "s", { platform: true });
    assert.deepEqual([host.overlays, host.closed], [[], []]);
  });

  it("asks the panel to open the issue in the tracker, and closes with its page", () => {
    const menu = open();
    rest(menu, "status");
    menu.context.elapse();
    clickOn(menu, "entry-open");
    assert.deepEqual(asked(), { ids: ["back-1"], kind: "open" });
    assert.deepEqual(host.closed, ["overlay-1", "menu"]);
    assert.deepEqual(host.ran, []);
  });

  it("opens an entry's page again when Herdr closed it, as Escape on the page does", () => {
    const menu = open();
    rest(menu, "status");
    clickOn(menu, "entry-status");
    host.shared["linear-panel.popups"] = [];
    clickOn(menu, "entry-status");
    assert.deepEqual(host.overlays.map((overlay) => overlay.props.page), ["status", "status"]);
  });

  it("closes its page with itself when a key makes way for another popup", () => {
    const menu = open();
    rest(menu, "copy");
    clickOn(menu, "entry-copy");
    pressKey(menu, "p");
    assert.deepEqual(host.closed, ["overlay-1", "menu"]);
  });

  it("gives way to the field that asks what the agent should do", () => {
    clickOn(open(), "entry-start");
    assert.deepEqual(host.closed, ["menu"]);
    const [startField] = host.overlays;
    assert.deepEqual([startField.props.part, startField.props.issue.identifier, startField.props.agentName,
      startField.height], ["start", "BACK-1", "Codex", 80]);
  });

  it("opens Start right under the issue's row, as wide as the row", () => {
    const row = { x: 904, y: 200, width: 392, height: 30 };
    clickOn(mount({ part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", agentName: "Codex", frame: FRAME,
      row, overlay: "menu" }), "entry-start");
    const [startField] = host.overlays;
    assert.deepEqual([startField.at, startField.width], [{ x: row.x, y: row.y + row.height }, row.width]);
  });

  it("opens Start right over a row at the bottom of the panel, where it has no room under the row", () => {
    const row = { x: 904, y: 700, width: 392, height: 30 };
    clickOn(mount({ part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", agentName: "Codex", frame: FRAME,
      row, overlay: "menu" }), "entry-start");
    const [startField] = host.overlays;
    assert.deepEqual(startField.at, { x: row.x, y: row.y - startField.height });
  });

  it("is about every issue it is given: what they share, and no opening or starting", () => {
    const menu = open([fixLogin, auditLog, landingPage], [BACK, WEB]);
    assert.deepEqual(texts(menu.draw()), ["3 issues", "Status", "S", "Priority", "P", "Assignee", "A", "Copy"]);
    rest(menu, "priority");
    menu.context.elapse();
    assert.deepEqual(host.overlays[0].props.targets.map((issue) => issue.identifier), ["BACK-1", "BACK-2", "WEB-7"]);
    rest(menu, "copy");
    menu.context.elapse();
    assert.deepEqual(host.overlays[1].props.issues.map((issue) => issue.identifier), ["BACK-1", "BACK-2", "WEB-7"]);
    assert.equal(host.overlays[1].height, 8 * ROW_PX + FRAME_CHROME_PX);
  });

  it("gives the keyboard back to the panel when Herdr closes it, as Herdr does on Escape", () => {
    const menu = open();
    menu.draw();
    menu.view.close();
    assert.equal(typeof host.shared["linear-panel.keyboard"], "number");
    assert.deepEqual(host.shared["linear-panel.popups"], []);
    assert.throws(() => pressKey(open(), "escape"), /Escape never reaches/);
  });

  it("gives no keyboard back when it only makes way for another popup", () => {
    const menu = open();
    pressKey(menu, "s");
    menu.view.close();
    assert.equal(host.shared["linear-panel.keyboard"], undefined);
  });
});

describe("copy menu", () => {
  const open = (issues = [fixLogin]) => mount({ part: "copy-menu", issues, parent: "menu", overlay: "copies" });

  it("lists what can be copied, with the shortcuts of this platform", () => {
    assert.match(text(open()
      .draw()), /^Copy ID ⌘ \. Copy URL ⌘ ⇧ , .* Copy as prompt ⌘ ⌥ P$/);
    reset({ platform: "linux" });
    assert.match(text(open()
      .draw()), /Copy as prompt Ctrl Alt P$/);
    assert.deepEqual(icons(open()
      .draw())
      .slice(0, 2), ["copy-id", "copy-url"]);
  });

  it("asks the panel for the copy and closes itself and the menu", () => {
    clickOn(open(), "entry-branch");
    assert.deepEqual(asked(), { ids: ["back-1"], kind: "copy", what: "branch" });
    assert.deepEqual(host.closed, ["copies", "menu"]);
  });

  it("copies on an entry's shortcut", () => {
    pressKey(open(), ",", { platform: true, shift: true });
    assert.deepEqual(asked(), { ids: ["back-1"], kind: "copy", what: "url" });
  });
});

describe("copy menu on several issues", () => {
  const open = () => mount({ part: "copy-menu", issues: [fixLogin, auditLog], parent: "menu", overlay: "copies" });

  it("words its entries for several issues and offers no prompt", () => {
    assert.deepEqual(texts(open()
      .draw())
      .filter((piece) => piece.startsWith("Copy")), [
      "Copy IDs", "Copy URLs", "Copy titles", "Copy titles as links", "Copy issues as Markdown",
      "Copy everything as Markdown", "Copy git branch names", "Copy diff links",
    ]);
  });

  it("asks the panel to copy them all", () => {
    const menu = open();
    const root = menu.draw();
    click(root, find(root, "entry-title"), menu.context);
    assert.deepEqual(asked(), { ids: ["back-1", "back-2"], kind: "copy", what: "title" });
  });

  it("ignores the shortcut of the entry it does not offer", () => {
    pressKey(open(), "p", { platform: true, alt: true });
    assert.deepEqual([asked(), host.closed], [{}, []]);
  });
});

describe("start prompt", () => {
  const open = () => mount({ part: "start", issue: auditLog, agentName: "Codex", overlay: "start" });

  it("puts the keyboard in its field", () => {
    const prompt = open();
    assert.equal(field(prompt.draw()).focused, 1);
    assert.match(text(prompt.draw()), /Start BACK-2 with Codex/);
  });

  it("asks the panel to start with what was typed, on Enter or on its button", () => {
    for (const submit of [(prompt) => field(prompt.draw())
      .submit(prompt.context), (prompt) => clickOn(prompt, "submit")]) {
      reset();
      const prompt = open();
      field(prompt.draw()).type("Keep it small", prompt.context);
      submit(prompt);
      assert.deepEqual(asked(), { ids: ["back-2"], kind: "start", instructions: "Keep it small" });
      assert.deepEqual(host.closed, ["start"]);
    }
  });
});

describe("display options", () => {
  const open = () =>
    mount({ part: "display", display: { by: "priority", reversed: false, recency: true, completed: "week" },
      overlay: "display" });

  it("shows the options as they are", () => {
    const root = open()
      .draw();
    assert.deepEqual(texts(root),
      ["Ordering", "Priority", "Order completed by recency", "Completed issues", "Past week"]);
    assert.ok(icons(root).includes("sort-down"));
    assert.equal(find(root, "recency").$.style.bg, "theme.accent");
  });

  it("asks the panel for each change and stays open", () => {
    const options = open();
    clickOn(options, "direction");
    assert.deepEqual(asked(), { kind: "display", ids: [], change: { reversed: true } });
    assert.ok(icons(options.draw()).includes("sort-up"));
    clickOn(options, "recency");
    assert.deepEqual(asked().change, { recency: false });
    assert.equal(find(options.draw(), "recency").$.style.bg, "theme.input");
    assert.deepEqual(host.closed, []);
  });

  it("shows a dropdown's choices in place of the popup's content, the current one checked, until one is picked", () => {
    const options = open();
    clickOn(options, "option-completed");
    assert.deepEqual(texts(options.draw()), ["All", "Past day", "Past week", "Past month", "Current cycle", "None"]);
    assert.deepEqual(icons(find(options.draw(), "item-week")), ["check"]);
    clickOn(options, "item-month");
    assert.deepEqual(asked().change, { completed: "month" });
    assert.deepEqual(texts(options.draw()).slice(-2), ["Completed issues", "Past month"]);
  });

  it("does not change the panel's own options before the panel is asked", () => {
    const display = { by: "priority", reversed: false, recency: true, completed: "week" };
    const options = mount({ part: "display", display, overlay: "display" });
    clickOn(options, "direction");
    assert.equal(display.reversed, false);
  });
});

describe("team picker", () => {
  it("opens the tracker's composer for the team picked, and closes", async () => {
    const picker = mount({ part: "teams", teams: [{ key: "BACK", name: "Backend" }, { key: "WEB", name: "Website" }],
      overlay: "teams" });
    assert.deepEqual(texts(picker.draw()), ["New issue in…", "BACK", "Backend", "WEB", "Website"]);
    clickOn(picker, "item-WEB");
    await settled();
    assert.deepEqual(asked(), { kind: "compose", ids: [], team: { key: "WEB", name: "Website" } });
    assert.deepEqual([host.closed, host.ran], [["teams"], []]);
  });
});

function commandWindow(props = {}) {
  return mount({ part: "commands", targets: [fixLogin, auditLog], teams: [BACK], page: "actions", myId: "me",
    overlay: "commands", ...props });
}

describe("command window", () => {
  const open = commandWindow;
  const rows = (commands) => [...walk(commands.draw())].filter((node) => /^command-\d+$/.test(node.$.id ?? ""));
  const labels = (commands) => rows(commands).map((row) => text(row.$.children[1]));
  /**
   * Returns the mark beside each row's value. A check, "all", means every issue has the value. A dash, "some", means
   * only some issues have it.
   */
  const marks = (commands) => rows(commands).map((row) => {
    if (icons(row).includes("check")) return "all";
    return texts(row).includes("–") ? "some" : null;
  });
  const highlightedRows = (commands) => rows(commands).map((row) => row.$.style.bg === "theme.selected");
  /** Sends Escape as the window gets it, through the window's own key binding. */
  const escape = (commands) => {
    const root = commands.draw();
    send(root, root, "on_action:linear_panel_escape", {}, commands.context);
  };
  /** Returns each cycle row's first two words, which are "No cycle" or the cycle's name. */
  const cycleNames = (commands) => labels(commands)
    .map((label) => label.split(" ")
      .slice(0, 2)
      .join(" "));

  it("lists the actions on the issues it names", () => {
    const commands = open();
    assert.deepEqual(labels(commands),
      ["Assign to…", "Un-assign from me", "Change status…", "Change priority…", "Change estimate…",
        "Move to cycle…"]);
    assert.match(text(commands.draw()), /^2 issues Actions/);
  });

  it("says Set where no issue has a value yet, and names a single issue", () => {
    const commands = open({ targets: [{ ...auditLog, priority: 0 }] });
    assert.deepEqual(labels(commands).slice(3), ["Set priority…", "Set estimate…", "Move to cycle…"]);
    assert.match(text(commands.draw()), /^BACK-2 · Add audit log Actions/);
  });

  it("offers no estimate when the teams share none", () => {
    assert.deepEqual(labels(open({ targets: [fixLogin, landingPage], teams: [BACK, WEB] })).at(-1), "Change priority…");
  });

  it("opens a page on its key and comes back to the actions on Escape, then closes", () => {
    const commands = open();
    pressKey(commands, "s");
    assert.deepEqual(labels(commands), ["Backlog", "Todo", "In Progress", "In Review", "Done"]);
    assert.deepEqual([...walk(commands.draw())].find((node) => node.$.kind === "Input").$.args[0].placeholder,
      "Change status…");
    escape(commands);
    assert.match(text(commands.draw()), /^2 issues Actions /);
    assert.deepEqual(host.closed, []);
    escape(commands);
    assert.deepEqual(host.closed, ["commands"]);
  });

  it("binds Escape for itself, in a context only it declares, so the key reaches it before Herdr closes the window",
    () => {
      const commands = open();
      assert.deepEqual(host.bound, [{ keystroke: "escape", action: "linear_panel_escape", context: "IssueCommands" }]);
      assert.equal(commands.draw().$.style.key_context, "IssueCommands");
    });

  it("closes on Escape when it was opened straight at a page", () => {
    const commands = open({ page: "status", asPopup: true });
    escape(commands);
    assert.deepEqual(host.closed, ["commands"]);
  });

  it("marks the value all the issues have, and the values only some have", () => {
    const commands = open({ page: "status" });
    assert.deepEqual(marks(commands), [null, "some", "some", null, null]);
    assert.deepEqual(icons(find(commands.draw(), "commands-list")),
      ["status-backlog", "status-unstarted", "status-started-4", "status-started-6", "status-completed"]);
    const priorities = open({ targets: [fixLogin], page: "priority" });
    assert.deepEqual(marks(priorities), [null, "all", null, null, null]);
    assert.deepEqual(icons(find(priorities.draw(), "command-1")), ["priority-1", "check"]);
  });

  it("asks for a status on its digit", () => {
    const commands = open({ page: "status" });
    pressKey(commands, "3");
    assert.deepEqual(asked(), { ids: ["back-1", "back-2"], kind: "status", name: "In Progress" });
    assert.deepEqual(host.closed, ["commands"]);
  });

  it("asks for a priority on its digit and for no assignee on i", () => {
    pressKey(open({ page: "priority" }), "0");
    assert.deepEqual(asked(), { ids: ["back-1", "back-2"], kind: "update", input: { priority: 0 } });
    pressKey(open(), "i");
    assert.deepEqual(asked().input, { assigneeId: null });
  });

  it("offers the team's estimates and none, in the scale's words", () => {
    const commands = open({ page: "estimate" });
    assert.deepEqual(labels(commands),
      ["No estimate", "1 Point", "2 Points", "3 Points", "5 Points", "8 Points"]);
    clickOn(commands, "command-0");
    assert.deepEqual(asked().input, { estimate: null });
    clickOn(open({ page: "estimate" }), "command-4");
    assert.deepEqual(asked().input, { estimate: 5 });
  });

  it("moves along the rows with the arrows and runs the one it is on with Enter", () => {
    const commands = open({ page: "priority" });
    pressKey(commands, "up");
    assert.deepEqual(highlightedRows(commands), [false, false, false, false, true]);
    pressKey(commands, "down");
    pressKey(commands, "down");
    pressKey(commands, "enter");
    assert.deepEqual(asked().input, { priority: 1 });
  });

  it("starts on no row as a popup, on the first row as the window, and the arrows take it from there", () => {
    const popup = open({ page: "priority", asPopup: true, hideIssueChip: true });
    assert.deepEqual(highlightedRows(popup), [false, false, false, false, false]);
    pressKey(popup, "enter");
    assert.deepEqual(asked(), {});
    pressKey(popup, "down");
    assert.deepEqual(highlightedRows(popup), [true, false, false, false, false]);
    const other = open({ page: "priority", asPopup: true, hideIssueChip: true });
    pressKey(other, "up");
    assert.deepEqual(highlightedRows(other), [false, false, false, false, true]);
    assert.deepEqual(highlightedRows(open()), [true, false, false, false, false, false]);
  });

  it("filters the people by what is typed, and assigns the first on Enter", () => {
    const commands = open({ page: "assign" });
    assert.equal(field(commands.draw()).focused > 0, true);
    assert.deepEqual(labels(commands), ["No assignee", "me", "ada"]);
    assert.deepEqual(marks(commands), ["all", null, null]);
    field(commands.draw()).type("lop", commands.context);
    assert.deepEqual(labels(commands), ["ada"]);
    field(commands.draw()).submit(commands.context);
    assert.deepEqual(asked().input, { assigneeId: "ada" });
  });

  it("filters the statuses, priorities and estimates by what is typed, and picks the first on Enter", () => {
    for (const [page, typed, expected] of [["status", "prog", ["In Progress"]], ["priority", "urg", ["Urgent"]],
      ["estimate", "no", ["No estimate"]]]) {
      const commands = open({ page });
      assert.equal(field(commands.draw()).focused > 0, true);
      field(commands.draw()).type(typed, commands.context);
      assert.deepEqual(labels(commands), expected);
    }
  });

  it("still picks a status by its digit, in a page that has a field", () => {
    const commands = open({ page: "status" });
    pressKey(commands, "3");
    assert.equal(asked().name, "In Progress");
  });

  it("takes the letters typed in the assign page as text, not as shortcuts", () => {
    const commands = open({ page: "assign" });
    pressKey(commands, "s");
    assert.deepEqual(labels(commands), ["No assignee", "me", "ada"]);
    field(commands.draw()).type("nobody", commands.context);
    assert.match(text(commands.draw()), /No one matches/);
  });

  it("offers No assignee first, which unassigns, by its 0 key as well as a click", () => {
    const signedInUser = { id: "me", name: "Me Myself", displayName: "me", initials: "MM",
      avatarBackgroundColor: null };
    const commands = open({ targets: [{ ...fixLogin, assignee: signedInUser }, auditLog], page: "assign" });
    pressKey(commands, "0");
    assert.deepEqual(asked().input, { assigneeId: null });
  });

  it("closes without asking anything when the value picked is the one every issue already has", () => {
    /** Neither issue has an assignee, so every issue already has No assignee. */
    const commands = open({ page: "assign", asPopup: true, hideIssueChip: true, parent: "menu" });
    pressKey(commands, "0");
    assert.deepEqual(asked(), {});
    assert.deepEqual(host.closed, ["commands", "menu"]);
  });

  it("sets the previous cycle apart at the bottom, under a rule, and picks No cycle with 0", () => {
    const commands = open({ page: "cycle" });
    const drawn = commands.draw();
    const list = find(drawn, "commands-list").$.children;
    const rules = list.map((child, nth) => (child.$.style.h === 1 ? nth : null)).filter((nth) => nth !== null);
    assert.deepEqual(rules, [4]);
    pressKey(commands, "0");
    assert.deepEqual(asked().input, { cycleId: null });
  });

  it("shows as many rows as it was given room for, and scrolls past them", () => {
    const commands = open({ page: "cycle", asPopup: true, hideIssueChip: true, visible: 3 });
    assert.equal(find(commands.draw(), "commands-list").$.style.h, 3 * ROW_PX + RULE_PX);
    const listStyle = find(commands.draw(), "commands-list").$.style;
    assert.deepEqual([listStyle.overflow_y_scroll, listStyle.overflow_y_scrollbar, listStyle.pr],
      [true, undefined, undefined]);
  });

  it("moves the issues to their team's current cycle or one to come, else the previous one, from its key", () => {
    const commands = open();
    pressKey(commands, "c", { shift: true });
    assert.equal(field(commands.draw()).focused > 0, true);
    assert.deepEqual(cycleNames(commands), ["No cycle", "Cycle 12", "Cycle 13", "Cycle 14", "Cycle 11"]);
    assert.deepEqual(labels(commands).map((label) => label.match(/ · (\w+)$/)?.[1] ?? null),
      [null, "Current", "Upcoming", null, "Previous"]);
    assert.deepEqual(marks(commands), [null, "all", null, null, null]);
    assert.deepEqual(icons(find(commands.draw(), "commands-list")),
      ["cycle-none", "view-cycle", "check", "cycle", "cycle-future", "cycle-past"]);
    clickOn(commands, "command-2");
    assert.deepEqual(asked(), { ids: ["back-1", "back-2"], kind: "update", input: { cycleId: "cycle-13" } });
    clickOn(open({ page: "cycle" }), "command-0");
    assert.deepEqual(asked().input, { cycleId: null });
  });

  it("filters the cycles by what is typed", () => {
    const commands = open({ page: "cycle" });
    field(commands.draw()).type("cycle 13", commands.context);
    assert.deepEqual(cycleNames(commands), ["Cycle 13"]);
    field(commands.draw()).type("previous", commands.context);
    assert.deepEqual(cycleNames(commands), ["Cycle 11"]);
    field(commands.draw()).type("nothing", commands.context);
    assert.match(text(commands.draw()), /No cycle matches/);
  });

  it("is as tall as its rows as a popup, and leaves out the issue's name when hideIssueChip", () => {
    const popup = open({ page: "status", asPopup: true, hideIssueChip: true });
    assert.equal(find(popup.draw(), "commands-list").$.style.h, 5 * ROW_PX);
    assert.doesNotMatch(text(popup.draw()), /2 issues/);
    assert.equal(find(open()
      .draw(), "commands-list").$.style.flex_1, true);
  });

  it("shows the page's key in its heading, but not beside the issue menu, whose entry shows the key", () => {
    assert.ok(texts(open({ page: "priority", asPopup: true, hideIssueChip: true })
      .draw())
      .includes("P"));
    assert.ok(!texts(open({ page: "priority", parent: "menu", asPopup: true, hideIssueChip: true })
      .draw())
      .includes("P"));
  });

  it("lights the value every issue already has, and scrolls to it", () => {
    const commands = open({ targets: [fixLogin], page: "status", asPopup: true, hideIssueChip: true });
    const heldRow = marks(commands).indexOf("all");
    assert.ok(heldRow > 0);
    assert.equal(highlightedRows(commands).indexOf(true), heldRow);
    assert.equal(commands.view.part.scroll.revealed, heldRow);
  });

  it("moves the light to the row under the pointer, which looks the same, with small round corners", () => {
    const commands = open({ targets: [fixLogin], page: "status", asPopup: true, hideIssueChip: true });
    const root = commands.draw();
    send(root, find(root, "command-0"), "on_mouse_move", {}, commands.context);
    assert.deepEqual(highlightedRows(commands)
      .map((isHighlighted, nth) => (isHighlighted ? nth : null))
      .filter((nth) => nth !== null), [0]);
    const row = find(commands.draw(), "command-0");
    assert.deepEqual([row.$.hover, row.$.style.rounded], [null, 6]);
  });

  it("scrolls past the rule to a held value under it, and back to the top as a filter is typed", () => {
    const previous = BACK.cycles.find((cycle) => cycle.number === 11);
    const commands = open({ targets: [{ ...fixLogin, cycle: previous }], page: "cycle", asPopup: true,
      hideIssueChip: true });
    /**
     * The list's scroll handle. The list holds No cycle, 12, 13, 14, the rule, then 11, so the fifth row is the list's
     * sixth child.
     */
    const { scroll } = commands.view.part;
    assert.equal(highlightedRows(commands).indexOf(true), 4);
    assert.equal(scroll.revealed, 5);
    field(commands.draw()).type("Cycle", commands.context);
    assert.deepEqual([highlightedRows(commands).indexOf(true), scroll.revealed], [0, 0]);
  });

  it("opens a page again with an empty filter", () => {
    const commands = open();
    pressKey(commands, "a");
    field(commands.draw()).type("zz", commands.context);
    escape(commands);
    pressKey(commands, "a");
    assert.equal(field(commands.draw()).value(), "");
  });

  it("gives back its scroll handle and its fields as it goes", () => {
    const commands = open({ page: "status", asPopup: true, hideIssueChip: true });
    const { scroll } = commands.view.part;
    commands.view.close();
    assert.equal(scroll.released, true);
  });

  it("closes the menu it was opened beside when a choice is made", () => {
    clickOn(open({ page: "priority", parent: "menu", asPopup: true, hideIssueChip: true }), "command-2");
    assert.deepEqual(host.closed, ["commands", "menu"]);
  });
});

describe("the assignee page in blocks", () => {
  it("sets apart No assignee and the assignee, then the project's members and the team's, each under its title", () => {
    writeProjectMembers({ "project-1": [{ id: "ada", name: "Ada Lopez", displayName: "ada", initials: "AL",
      avatarBackgroundColor: null }] });
    const inProject = { ...fixLogin, project: { id: "project-1", name: "Payroll" },
      assignee: { id: "me", name: "Me Myself", displayName: "me", initials: "MM", avatarBackgroundColor: null } };
    const commands = mount({ part: "commands", targets: [inProject], teams: [BACK], page: "assign", myId: "me",
      asPopup: true, hideIssueChip: true, overlay: "commands" });
    /** The drawn page. Both of the team's members are listed already, so it has no third block and no rule. */
    const drawn = commands.draw();
    assert.deepEqual(texts(drawn).filter((piece) => ["No assignee", "me", "ada"].includes(piece)),
      ["No assignee", "me", "ada"]);
    assert.ok(texts(drawn).includes("Project members"));
    assert.ok(!texts(drawn).includes("Team members"));
    assert.equal([...walk(drawn)].filter((node) => node.$.style.h === 1 && node.$.id !== "commands-rule").length, 0);
  });
});

describe("a popup list that matches nothing", () => {
  it("keeps the room of its message in every page, whatever the number of blocks", () => {
    for (const page of ["status", "priority", "estimate", "assign", "cycle"]) {
      const commands = commandWindow({ page, asPopup: true, hideIssueChip: true });
      field(commands.draw()).type("zzzzzz", commands.context);
      assert.ok(find(commands.draw(), "commands-list").$.style.h >= 28, page);
    }
  });
});

describe("a group's page of labels", () => {
  it("is as tall as its few labels and as wide as the longest, with no empty room", async () => {
    const { openLabels } = await import("../../mods/linear-panel/popups.js");
    /** @type {(name: string) => AnyLabel} */
    const inGroup = (name) => ({ id: name, name, color: "#fff", isGroup: false, parent: { id: "g" }, team: null });
    /** @type {AnyLabel[]} */
    const labels = [{ id: "g", name: "G", color: "#fff", isGroup: true, parent: null, team: null },
      ...["Discovery", "Spec", "Timebox"].map(inGroup)];
    openLabels(fixLogin, labels, [], { beside: MENU_ENTRY, frame: FRAME },
      { group: "g", parent: "picker" });
    /**
     * The group's page. Its width is 80 for the padding, the mark and the tick, plus the longest name at 7 pixels a
     * character.
     */
    const page = host.overlays.at(-1);
    assert.equal(page.props.list, 3 * ROW_PX);
    assert.equal(page.width, 80 + 7 * "Discovery".length);
  });

  it("scrolls, with its rows inside a list of its own", () => {
    /** @type {(_: unknown, nth: number) => AnyLabel} */
    const inGroup = (_, nth) => ({ id: `c${nth}`, name: `Label ${nth}`, color: "#fff", isGroup: false,
      parent: { id: "g" }, team: null });
    /** @type {AnyLabel[]} */
    const labels = [{ id: "g", name: "G", color: "#fff", isGroup: true, parent: null, team: null },
      ...Array.from({ length: 14 }, inGroup)];
    const page = mount({ part: "labels", issue: fixLogin, labels, frequent: [], group: "g", parent: "picker",
      list: 310, overlay: "page" });
    assert.deepEqual([find(page.draw(), "label-list").$.style.overflow_y_scroll,
      find(page.draw(), "label-list").$.style.overflow_y_scrollbar], [true, undefined]);
  });
});

describe("a long list at the pointer", () => {
  it("shows as many choices, or labels, as the panel holds, and scrolls past them", async () => {
    const { openChoices, openLabels } = await import("../../mods/linear-panel/popups.js");
    /** @type {WorkflowState[]} */
    const states = Array.from({ length: 50 }, (_, nth) =>
      ({ id: `s${nth}`, name: `State ${nth}`, type: "unstarted", color: "#ffffff", position: nth }));
    /** @type {AnyLabel[]} */
    const labels = Array.from({ length: 80 }, (_, nth) =>
      ({ id: `l${nth}`, name: `Label ${nth}`, color: "#ffffff", isGroup: false, parent: null, team: null }));
    const where = { point: { x: 950, y: 100 }, frame: FRAME };
    openChoices([fixLogin], [{ ...BACK, states }], "status", "me", where);
    openLabels(fixLogin, labels, [], where);
    const [choices, picker] = host.overlays;
    assert.equal(choices.props.visible, Math.floor((FRAME.height - CHOICES_CHROME_PX - CHIP_PX) / ROW_PX));
    assert.ok(choices.height <= FRAME.height && picker.height <= FRAME.height);
    assert.ok(choices.at.y + choices.height <= FRAME.y + FRAME.height);
  });
});

describe("a long page of choices beside a menu", () => {
  it("shows every choice the panel has room for, and scrolls only past that room", async () => {
    const { openChoices } = await import("../../mods/linear-panel/popups.js");
    /** @type {WorkflowState[]} */
    const states = Array.from({ length: 50 }, (_, nth) =>
      ({ id: `s${nth}`, name: `State ${nth}`, type: "unstarted", color: "#ffffff", position: nth }));
    for (const height of [2000, 700]) {
      openChoices([fixLogin], [{ ...BACK, states }], "status", "me",
        { beside: MENU_ENTRY, frame: { ...FRAME, height } }, { parent: "menu" });
    }
    /**
     * The pages opened in a panel 2000 and 700 pixels high. The shorter panel holds 20 rows under the page's search
     * line, and the list scrolls past them.
     */
    const [roomy, cramped] = host.overlays;
    assert.equal(roomy.props.visible, 50);
    assert.equal(cramped.props.visible, Math.floor((700 - CHOICES_CHROME_PX) / ROW_PX));
  });
});

describe("a popup that opens over its control", () => {
  it("is as narrow as when it opens under it: the room of the panel still limits its width", async () => {
    const { openChoices } = await import("../../mods/linear-panel/popups.js");
    const frame = { x: 900, y: 40, width: 200, height: 700 };
    for (const y of [100, 700]) {
      openChoices([fixLogin], [BACK], "status", "me", { below: { x: 920, y, width: 40, height: 20 }, frame });
    }
    const [under, over] = host.overlays;
    assert.equal(over.width, under.width);
    assert.ok(over.width <= 200 - 8);
  });
});

describe("a team without a color", () => {
  it("is drawn in a neutral grey, not an error", async () => {
    const { drawnColor } = await import("../../mods/linear-panel/tracker.js");
    assert.equal(drawnColor(null), "#8a8f98");
  });
});
