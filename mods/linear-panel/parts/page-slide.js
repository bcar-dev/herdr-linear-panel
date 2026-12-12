import { IssuePage, SLIDE_MS } from "./issue-page.js";

const PAGE_APPEAR_DELAY_MS = 30;
const PAGE_RELEASE_DELAY_MS = SLIDE_MS + 60;
const PAGE_SETTLE_DELAY_MS = SLIDE_MS + 40;

/**
 * Slides the issue's page in from the right. The page is drawn first at the panel's edge, then PAGE_APPEAR_DELAY_MS
 * later at its final place, and the page's transition animates the move.
 * @param {Panel} panel
 * @param {Issue} issue
 * @param {Context} context
 */
export function slideIn(panel, issue, context) {
  panel.hints.clear();
  const page = new IssuePage(panel, issue, context);
  panel.issuePage = page;
  panel.loadLabels(issue.team.id, context);
  context.notify();
  context.timer.after(PAGE_APPEAR_DELAY_MS, (context) => {
    if (panel.issuePage !== page) return;
    page.shown = true;
    context.notify();
    context.timer.after(PAGE_SETTLE_DELAY_MS, (context) => {
      if (panel.issuePage !== page || !page.shown) return;
      page.settled = true;
      panel.highlightedId = null;
      panel.hoveredControl = null;
      context.notify();
    });
  });
}

/**
 * @param {Panel} panel
 * @param {Context} context
 */
export function slideOut(panel, context) {
  const page = panel.issuePage;
  if (!page?.shown) return;
  page.shown = false;
  page.settled = false;
  panel.hints.clear();
  context.notify();
  context.timer.after(PAGE_RELEASE_DELAY_MS, (context) => {
    if (panel.issuePage !== page) return;
    page.release();
    panel.issuePage = null;
    context.notify();
  });
}
