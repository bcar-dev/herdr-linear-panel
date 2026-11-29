// What each entry of the Copy menu puts on the clipboard
import { CopyWhat } from "../enums.js";
import { MergeStatus, merges, reference } from "./merges.js";
import { firstMessage } from "./start.js";

/** @type {CopyWhat[]} */
const DOCUMENTS = [CopyWhat.MARKDOWN, CopyWhat.EVERYTHING, CopyWhat.PROMPT];
const ISO_DATE_LENGTH = 10;
const RULE = "\n\n---\n\n";

const COMMENTS_HEADING = "## Comments";
const PARAGRAPH_BREAK = "\n\n";

/** @param {string} text */
function escapeMarkdown(text) {
  return text.replace(/[\\`*_[\]]/g, "\\$&");
}

/** @type {Partial<Record<CopyWhat, (issue: Issue) => string>>} */
const FIELDS = {
  [CopyWhat.ID]: (issue) => issue.identifier,
  [CopyWhat.URL]: (issue) => issue.url,
  [CopyWhat.TITLE]: (issue) => issue.title,
  [CopyWhat.LINK]: (issue) => `[${escapeMarkdown(issue.title)}](${issue.url})`,
  [CopyWhat.BRANCH]: (issue) => issue.branchName,
};

/** @param {Issue[]} issues */
function diffLinks(issues) {
  return [...new Set(issues.flatMap(merges)
    .filter((merge) => merge.status !== MergeStatus.CLOSED)
    .map((merge) => `- :${merge.sourceType}: [${reference(merge, false)}](${merge.url})`))]
    .join("\n");
}

/** @param {PageComment} comment */
function commentText(comment) {
  const author = escapeMarkdown(comment.user?.name ?? "Someone");
  const day = comment.createdAt.slice(0, ISO_DATE_LENGTH);
  return `**${author}** (${day}):${PARAGRAPH_BREAK}${comment.body.trim()}`;
}

/** @param {(string | undefined)[]} parts */
function paragraphs(parts) {
  return parts.filter(Boolean).join(PARAGRAPH_BREAK);
}

/**
 * @param {CopyWhat} what
 * @param {Issue} issue
 * @param {IssueDetails} details
 * @param {string} tracker
 */
function issueText(what, issue, { description, comments = [] } = {}, tracker) {
  const field = FIELDS[what];
  if (field) return field(issue);
  const body = (description ?? "").trim();
  const markdown = paragraphs([`# ${issue.title}`, body]);
  if (what === CopyWhat.MARKDOWN) return markdown;
  if (what === CopyWhat.EVERYTHING) {
    return paragraphs([markdown, ...(comments.length ? [COMMENTS_HEADING] : []),
      ...comments.map(commentText)]);
  }
  // The prompt is the agent's first message under Start, so the issue's text arrives fenced, after the same warning
  return firstMessage({ ...issue, description: body }, tracker);
}

/**
 * Returns what the Copy entry `what` puts on the clipboard for the issues. `details[nth]` holds the description and
 * comments of `issues[nth]`, which only the Markdown, Everything and Prompt entries use. Several issues give a line
 * each, the title after its identifier, or a document each, with a rule between documents
 * @param {CopyWhat} what
 * @param {Issue[]} issues
 * @param {IssueDetails[]} details
 * @param {string} tracker
 */
export function copyText(what, issues, details = [], tracker = "") {
  if (what === CopyWhat.DIFFS) return diffLinks(issues);
  const [only] = issues;
  if (only && issues.length === 1) return issueText(what, only, details[0], tracker);
  if (what === CopyWhat.TITLE) {
    return issues.map((issue) => `${issue.identifier}: ${issue.title}`)
      .join("\n");
  }
  return issues.map((issue, nth) => issueText(what, issue, details[nth], tracker))
    .join(DOCUMENTS.includes(what) ? RULE : "\n");
}
