import { Property } from "../enums.js";

export const ADD_LABEL_BUTTON_ID = "page-add-label";
/** The headings of the page's sections. */
export const Heading = Object.freeze({
  DETAILS: "Details", DIFFS: "Diffs", LABELS: "Labels", PROPERTIES: "Properties",
});
export const ADD_LABEL_LINE_ID = "page-add";
/** The page's property lines. The page has one line per Property and one line for the team. */
export const PageLine = Object.freeze({ ...Property, TEAM: "team" });
/** A property line's id is this prefix followed by its PageLine. */
const LINE_ID_PREFIX = "page-";
export const ElementId = Object.freeze({
  ADD_LABELS_TOOLTIP: "page-add-labels",
  BACK: "page-back",
  BODY: "page-body",
  COMPOSER: "comment",
  DESCRIPTION: "description",
  EDIT_CANCEL: "edit-cancel",
  EDIT_SAVE: "edit-save",
  FAILED: "page-failed",
  IDENTIFIER: "page-id",
  MORE_DIFFS: "page-diffs-more",
  OPEN: "page-open",
  PAGE: "issue-page",
});
/** The id of each element in a list is a prefix followed by the id of what the element shows. */
export const IdPrefix = Object.freeze({
  COMMENT: "comment-",
  COMMENT_BODY: "body-",
  COMMENT_MENU: "more-",
  COPY: "page-copy-",
  DETAILS: "page-details-",
  LABEL: "page-label-",
  MERGE: "page-merge-",
  REPLY: "reply-",
});

export const PageText = Object.freeze({
  ADD_LABEL: "Add label",
  AGO: "ago",
  BACK: "Back to the issues",
  CANCEL: "Cancel",
  COMMENT_OPTIONS: "Comment options",
  LOADING: "Loading…",
  NO_CYCLE: "No cycle",
  RESOLVED: "Resolved",
  SAVE: "Save",
  SEND: "Send",
  SHOW_LESS: "Show less",
  TITLE: "Title",
  UNASSIGNED: "Unassigned",
  UNKNOWN_AUTHOR: "Someone",
  UNKNOWN_INITIALS: "?",
});

/** @param {string} line A PageLine. */
export function lineId(line) {
  return `${LINE_ID_PREFIX}${line}`;
}

/** @param {Issue} issue */
export function addLabelsId(issue) {
  return issue.labels.nodes.length ? ADD_LABEL_BUTTON_ID : ADD_LABEL_LINE_ID;
}
