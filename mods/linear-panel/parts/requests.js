import * as api from "../api.js";
import { copy, start } from "../actions.js";
import * as channel from "../channel.js";
import { TOAST_MS } from "../config.js";
import { CommentAction, RequestKind } from "../enums.js";
import { notify } from "herdr";
import { promptText } from "../lib/start.js";
import { moves } from "../lib/teams.js";
import { errorMessage, issuesName } from "../lib/text.js";
import { composeIssue, openPage } from "../tracker.js";

/** @typedef {Exclude<Work, { kind: "clipboard" | "comment" }> & { ids: string[] }} Performed */
/**
 * The parts of the panel the requests use. The type check rejects any other.
 * @typedef {Pick<Panel, "agent" | "hints" | "inListOrder" | "issuePage" | "loader" | "openers" | "redisplay"
 *   | "settings" | "store">} RequestsPanel
 */

/**
 * Whether a request of each kind changes issues in the tracker. The changed issues are then read back.
 * @type {Record<Performed["kind"], boolean>}
 */
const MUTATES = Object.freeze({
  [RequestKind.COPY]: false,
  [RequestKind.OPEN]: false,
  [RequestKind.START]: true,
  [RequestKind.STATUS]: true,
  [RequestKind.UPDATE]: true,
});

/**
 * Carries out what a popup, a key, a drop or the issue page requests. Popups send their requests through channel.js.
 * The class runs the work on the issues, shows the spinner meanwhile, reads the issues back after a change, and sets
 * the line that says what failed.
 */
export class Requests {
  /** @type {string | null} The message of the last change or lookup that failed, until the user clicks it away. */
  failureMessage = null;

  /** @param {RequestsPanel} panel */
  constructor(panel) {
    this.panel = panel;
    /**
     * The time of the last request served. It starts at the latest request, so a request left over from before a
     * restart or reload is not replayed.
     */
    this.lastServedAt = channel.latestRequest()?.at ?? 0;
  }

  /**
   * Shows the failure in the panel, and logs it in full to Herdr's console, for bug reports.
   * @param {string} what
   * @param {unknown} error
   */
  fail(what, error) {
    this.failureMessage = `${what}: ${errorMessage(error)}`;
    console.error(what, error);
  }

  /**
   * Serves the requests the popups left since the last drawing. The panel calls this while drawing, when nothing may
   * write to the clipboard, so a clipboard write waits for a timer.
   * @param {Context} context
   */
  serveRequests(context) {
    for (const request of channel.requestsAfter(this.lastServedAt)) {
      this.lastServedAt = request.at;
      this.serve(request, context);
    }
  }

  /**
   * @param {PanelRequest} request
   * @param {Context} context
   * @private
   */
  serve(request, context) {
    switch (request.kind) {
      case RequestKind.DISPLAY: return this.panel.redisplay(request.change, context);
      case RequestKind.COMPOSE:
        void composeIssue(request.team);
        return undefined;
      case RequestKind.CLIPBOARD: {
        const { text, label } = request;
        return context.timer.after(0, (context) => {
          context.write_to_clipboard(text);
          notify({ title: label, timeout: TOAST_MS });
        });
      }
      case RequestKind.COMMENT: return this.changeComment(request, context);
      default: return this.perform(request, context);
    }
  }

  /**
   * @param {Performed} request
   * @param {Context} context
   * @param {() => void} [undo] Runs when the tracker refuses the change.
   */
  perform(request, context, undo) {
    const { loader, store, issuePage } = this.panel;
    const issuesById = store.issuesById();
    const pageIssue = issuePage?.issue;
    const targets = request.ids.flatMap((id) => issuesById.get(id) ?? (pageIssue?.id === id ? pageIssue : []));
    if (!targets.length) return;
    const isChange = MUTATES[request.kind];
    /** With a page open, the list is out of sight, so the change is read back without the spinner. */
    const isQuiet = Boolean(issuePage);
    if (isChange) loader.beginChange(isQuiet);
    this.failureMessage = null;
    context.spawn(async (context) => {
      try {
        await this.carryOut(request, targets, context);
      } catch (error) {
        loader.noteFailedChange();
        this.fail(issuesName(targets), error);
        undo?.();
      } finally {
        if (isChange) {
          loader.endChange();
          if (isQuiet) {
            loader.reloadQuietly(context);
          } else {
            loader.reload(context);
          }
        }
        context.notify();
      }
    });
  }

  /**
   * Runs page work that is not an update, such as a comment. Unlike a property change on the page, it shows the
   * spinner, because the comment's field keeps its text until the work ends.
   * @param {() => Promise<unknown>} task
   * @param {Issue} issue
   * @param {Context} context
   * @param {(context: Context) => void} onSuccess
   */
  track(task, issue, context, onSuccess) {
    const { loader } = this.panel;
    loader.beginChange();
    this.failureMessage = null;
    context.spawn(async (context) => {
      try {
        await task();
        onSuccess(context);
      } catch (error) {
        loader.noteFailedChange();
        this.fail(issue.identifier, error);
      } finally {
        loader.endChange();
        loader.stopSpinner(context);
        context.notify();
      }
    });
  }

  /**
   * Lets a background fetch finish on its own. A failure shows in the panel, and the store fetches again the next time
   * it needs the data.
   * @param {Promise<unknown> | undefined} pending
   * @param {string} what
   * @param {Context} context
   */
  settle(pending, what, context) {
    if (!pending) return;
    context.spawn(async (context) => {
      try {
        await pending;
      } catch (error) {
        this.fail(`Could not load ${what}`, error);
      }
      context.notify();
    });
  }

  /**
   * @param {Extract<Work, { kind: "comment" }>} request
   * @param {Context} context
   * @private
   */
  changeComment({ change, comment, body }, context) {
    const { issuePage: page, openers, hints } = this.panel;
    if (!page) return;
    if (change === CommentAction.CONFIRM_DELETE) return openers.confirmDelete(page, comment);
    if (change === CommentAction.START_EDIT) {
      return context.timer.after(0, (context) => {
        try {
          hints.clear();
          page.comments.startEdit(comment, context);
        } catch (error) {
          this.fail(page.issue.identifier, error);
          context.notify();
        }
      });
    }
    this.track(() => api.changeComment(change, comment, body), page.issue, context,
      (context) => page.comments.load(context));
  }

  /**
   * @param {Performed} request
   * @param {Issue[]} targets
   * @param {Context} context
   * @private
   */
  async carryOut(request, targets, context) {
    const { panel } = this;
    switch (request.kind) {
      case RequestKind.START: {
        /** `perform` carries out a request only when it found an issue of the request, so a start has its issue. */
        const issue = /** @type {Issue} */ (targets[0]);
        const states = panel.store.teams.get(issue.team.id)?.states ?? [];
        const { pre_linear_issue_prompt: before = panel.settings.start_prompt, post_linear_issue_prompt: after }
          = panel.settings;
        await start(issue, states, panel.agent(), {
          preIssuePrompt: promptText(before),
          instructions: request.instructions,
          postIssuePrompt: promptText(after),
        });
        return;
      }
      case RequestKind.COPY:
        await copy(panel.inListOrder(targets), request.what, context);
        return;
      case RequestKind.OPEN:
        if (targets[0]) await openPage(targets[0].url);
        return;
      case RequestKind.STATUS:
        for (const [stateId, ids] of moves(targets, panel.store.teams, request.name)) {
          await api.update(ids, { stateId });
        }
        return;
      case RequestKind.UPDATE:
        await api.update(targets.map((target) => target.id), request.input);
        return;
      default: {
        /** @type {never} */
        const unhandled = request;
        throw new Error(`No handler for the request ${JSON.stringify(unhandled)}`);
      }
    }
  }
}
