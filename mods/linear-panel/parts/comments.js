import { TextareaState } from "gpui-base";
import * as api from "../api.js";
import { CommentChange } from "../enums.js";
import { FieldEvent } from "../herdr-names.js";
import { focusSoon } from "../focus.js";

const FIELD_MAX_ROWS = 8;
const FIELD_MIN_ROWS = 1;
const Placeholder = Object.freeze({ COMMENT: "Leave a comment…", EDIT: "Edit comment…", REPLY: "Leave a reply…" });
/**
 * A draft's key joins the issue's id with the id of the comment it replies to, or with EDIT_DRAFT and the id of the
 * comment it edits.
 */
const DRAFT_KEY_SEPARATOR = ":";
const EDIT_DRAFT = "edit";
/** Passed to `send` for the field under the comments, which starts a new thread instead of replying. */
export const NEW_THREAD = "";

/** @typedef {import("gpui-base").TextareaState} Field */
/** @typedef {(field: Field, left?: (context: Context) => void) => void} Watch */

/**
 * Holds the comments of an issue page: the description and comments as the tracker returns them, and the fields to
 * write, reply to and edit comments. Text the user typed but did not send stays in the store as a draft, an unsaved
 * edit included. A field's text is sent once, however often the user submits it. The page draws from this class,
 * which draws nothing.
 */
export class Comments {
  /** @type {string | null} */ description = null;
  /** @type {PageComment[]} */ posted = [];
  loaded = false;
  /** @type {Map<string, Field>} The reply fields by the id of each thread's first comment. */ replies = new Map();
  /** @type {{ id: string, field: Field } | null} */ edited = null;
  /** @private @type {Set<string>} The keys of the fields whose text is being sent. */
  sending = new Set();

  /**
   * @param {Pick<Panel, "requests" | "store">} panel
   * @param {Issue} issue
   * @param {Watch} watch Counts the fields that have the keyboard.
   */
  constructor(panel, issue, watch) {
    this.panel = panel;
    this.issue = issue;
    this.watch = watch;
    this.composer = this.field(Placeholder.COMMENT, (context) => this.send(NEW_THREAD, context),
      this.replyKey(NEW_THREAD));
    const cachedPage = panel.store.pages.get(issue.id);
    if (cachedPage) this.applyPage(cachedPage);
  }

  /** @param {Context} context */
  load(context) {
    context.spawn(async (context) => {
      try {
        const page = await api.descriptionAndComments(this.issue.id);
        this.panel.store.pages.set(this.issue.id, page);
        this.applyPage(page);
      } catch (error) {
        this.panel.requests.fail(this.issue.identifier, error);
      }
      context.notify();
    });
  }

  /**
   * @param {string} replyTo The id of the thread's first comment, or NEW_THREAD.
   * @param {Context} context
   */
  send(replyTo, context) {
    const field = replyTo === NEW_THREAD ? this.composer : this.replies.get(replyTo);
    const key = this.replyKey(replyTo);
    const body = field?.value()
      .trim();
    if (!field || !body || !this.claim(key)) return;
    const task = () => api.comment(this.issue.id, body, replyTo || undefined).finally(() => this.sending.delete(key));
    this.panel.requests.track(task, this.issue, context, (context) => {
      field.set_value("");
      this.panel.store.saveDrafts([[key, ""]]);
      this.load(context);
    });
  }

  /**
   * @param {string} id
   * @param {Context} context
   */
  startEdit(id, context) {
    const comment = this.posted.find((found) => found.id === id);
    if (!comment) return;
    if (this.edited) this.saveEdit(context);
    const field = this.field(Placeholder.EDIT, (context) => this.saveEdit(context), this.editKey(id), comment.body);
    this.edited = { id, field };
    context.notify();
    const text = field.value();
    focusSoon(context, () => {
      if (this.edited?.field !== field || field.value() !== text) return;
      field.focus();
      field.set_selected_range({ start: text.length, end: text.length });
    });
  }

  /**
   * Sends the edited comment. The field stays, with the typed text, until the tracker accepts the edit.
   * @param {Context} context
   */
  saveEdit(context) {
    if (!this.edited) return;
    const { id, field } = this.edited;
    const key = this.editKey(id);
    const body = field.value()
      .trim();
    if (!body || body === this.postedBody(id)) return this.stopEdit(context);
    if (!this.claim(key)) return;
    const task = () => api.changeComment(CommentChange.EDIT, id, body).finally(() => this.sending.delete(key));
    this.panel.requests.track(task, this.issue, context, (context) => {
      this.panel.store.saveDrafts([[key, ""]]);
      if (this.edited?.field === field) this.edited = null;
      this.releaseField(field);
      this.load(context);
    });
  }

  /**
   * Cancels the edit and deletes its draft.
   * @param {Context} context
   */
  stopEdit(context) {
    if (this.edited) {
      this.panel.store.saveDrafts([[this.editKey(this.edited.id), ""]]);
      this.releaseField(this.edited.field);
    }
    this.edited = null;
    context.notify();
  }

  release() {
    /** @type {[string, Field][]} */
    const fields = [[this.replyKey(NEW_THREAD), this.composer],
      ...[...this.replies].map(([id, field]) => /** @type {[string, Field]} */ ([this.replyKey(id), field]))];
    /** @type {[string, string][]} */
    const drafts = fields.map(([key, field]) => [key, field.value()]);
    if (this.edited) {
      const { id, field } = this.edited;
      const text = field.value();
      drafts.push([this.editKey(id), text.trim() === this.postedBody(id) ? "" : text]);
    }
    this.panel.store.saveDrafts(drafts);
    for (const [, field] of fields) {
      field.release();
    }
    this.edited?.field.release();
  }

  /**
   * Makes a text field whose text is saved as a draft under `key` on every change, so nothing is lost if Herdr quits
   * with the page open.
   * @param {string} placeholder
   * @param {(context: Context) => void} submit
   * @param {string} key
   * @param {string} [initialText]
   * @private
   */
  field(placeholder, submit, key, initialText = "") {
    const field = TextareaState.new({ placeholder });
    field.set_value(this.panel.store.drafts.get(key) ?? initialText);
    field.set_auto_grow(FIELD_MIN_ROWS, FIELD_MAX_ROWS);
    this.watch(field);
    field.on(FieldEvent.CHANGE, () => {
      const typed = field.value();
      this.panel.store.saveDrafts([[key, typed.trim() === initialText.trim() ? "" : typed]]);
    });
    field.on(FieldEvent.SUBMIT, (_event, context) => submit(context));
    return field;
  }

  /**
   * Marks the field as sending, or returns false when it already is. A second press while the first text is on its way
   * would send the text twice.
   * @param {string} key
   * @private
   */
  claim(key) {
    if (this.sending.has(key)) return false;
    this.sending.add(key);
    return true;
  }

  /** @private @param {string} id */
  postedBody(id) {
    return this.posted.find((comment) => comment.id === id)?.body;
  }

  /** @private @param {{ description: string, comments: PageComment[] }} page */
  applyPage(page) {
    this.description = page.description;
    this.posted = page.comments;
    const present = new Set(page.comments.map(({ id }) => id));
    for (const [id, field] of this.replies) {
      if (present.has(id)) continue;
      field.release();
      this.replies.delete(id);
    }
    for (const { id, parent } of page.comments) {
      if (!parent && !this.replies.has(id)) {
        this.replies.set(id, this.field(Placeholder.REPLY, (context) => this.send(id, context), this.replyKey(id)));
      }
    }
    this.loaded = true;
  }

  /** @private @param {string} replyTo */
  replyKey(replyTo) {
    return [this.issue.id, replyTo].join(DRAFT_KEY_SEPARATOR);
  }

  /** @private @param {string} id */
  editKey(id) {
    return [this.issue.id, EDIT_DRAFT, id].join(DRAFT_KEY_SEPARATOR);
  }

  /**
   * Blurs the field before releasing it, because the page counts the fields that have the keyboard, and releasing a
   * field does not blur it.
   * @param {Field} field
   * @private
   */
  releaseField(field) {
    field.blur();
    field.release();
  }
}
