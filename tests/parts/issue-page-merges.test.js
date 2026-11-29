import { describe, it } from "node:test";
import { find, hover, text, texts, walk } from "../host/elements.js";
import { BACK, CURRENT_CYCLE, issue, mergeRequest } from "../fixtures.js";
import assert from "node:assert/strict";
import { slideIn, openPage, clickOn } from "./issue-page-helpers.js";


describe("the merge requests of the page", () => {
  const issuesWithMerges = (count) => {
    const merges = Array.from({ length: count }, (_, nth) => mergeRequest("gitlab", "acme/app", nth + 1, "open"));
    return [issue("BACK-1", "Fix login", BACK, "In Progress",
      { cycle: CURRENT_CYCLE, attachments: { nodes: merges } })];
  };
  const open = (count) => openPage(issuesWithMerges(count), { slide: true });
  const listedCount = (panel) => [...walk(find(panel.draw(), "issue-page"))]
    .filter((node) => String(node.$.id)
      .startsWith("page-merge-")).length;

  it("lists three at most, then a line that says how many are left", async () => {
    const panel = await open(8);
    assert.equal(listedCount(panel), 3);
    assert.equal(text(find(panel.draw(), "page-diffs-more")), "Show 5 more");
  });

  it("lists them all on a click on that line, which then offers to show fewer", async () => {
    const panel = await open(8);
    clickOn(panel, "page-diffs-more");
    assert.equal(listedCount(panel), 8);
    assert.equal(text(find(panel.draw(), "page-diffs-more")), "Show less");
    clickOn(panel, "page-diffs-more");
    assert.equal(listedCount(panel), 3);
  });

  it("has no such line for three or fewer", async () => {
    const panel = await open(3);
    assert.equal(listedCount(panel), 3);
    assert.equal(find(panel.draw(), "page-diffs-more"), null);
  });
});

describe("the title of a merge request on the page", () => {
  const longTitle = "feat!: enable SQLAlchemy 2.0 strict mode in every service of the monorepo [BACK-5609]";
  const open = () => {
    const merge = mergeRequest("gitlab", "acme/app", 12, "open", { title: longTitle });
    return openPage([issue("BACK-1", "Fix login", BACK, "In Progress", { cycle: CURRENT_CYCLE,
      attachments: { nodes: [merge] } })], { slide: true });
  };
  const line = (panel) => find(panel.draw(), "page-merge-https://gitlab.com/acme/app/-/merge_requests/12");

  it("is cut to exactly 48 characters, and under the pointer shows more, on one line, cut by the width", async () => {
    const panel = await open();
    assert.deepEqual(texts(line(panel)), ["feat!: enable SQLAlchemy 2.0 strict mode in e..."]);
    assert.equal(line(panel).$.style.h, 28);
    hover(line(panel), true, panel.context);
    assert.deepEqual(texts(line(panel)), [longTitle]);
    assert.equal(line(panel).$.style.h, 28);
    assert.equal(line(panel).$.children[1].$.style.truncate, true);
    hover(line(panel), false, panel.context);
    assert.equal(texts(line(panel))[0].length, 48);
  });
});

describe("a draft merge request on the page", () => {
  it("shows a grey icon, where an open one has a green one", async () => {
    const merges = [mergeRequest("gitlab", "acme/app", 12, "draft"), mergeRequest("gitlab", "acme/app", 13, "open")];
    const panel = await openPage([issue("BACK-1", "Fix login", BACK, "In Progress", { cycle: CURRENT_CYCLE,
      attachments: { nodes: merges } })]);
    const page = slideIn(panel);
    const mergeLine = (number) => find(page, `page-merge-https://gitlab.com/acme/app/-/merge_requests/${number}`);
    const iconColor = (number) => [...walk(mergeLine(number))].find((node) => node.$.kind === "svg").$.style.text_color;
    assert.deepEqual([iconColor(12), iconColor(13)], ["#8a8f98", "#4cb782"]);
  });
});
