# Linear panel

A side panel beside the terminals that lists the Linear issues assigned to you, grouped by status: the current
cycle's, or all of them. A click on a row slides the issue's page into the panel, where you edit its title, change its
properties and labels, read its description and its merge requests, and write, reply to, edit, resolve or delete
comments. From a row, its page, its menu or the keyboard you change an issue's status, priority, assignee, estimate or
cycle, one issue or several ticked together. Start puts an issue in progress, checks its branch out in a new git
worktree, opens a space there and briefs your agent with the issue. A "Linear" button in the top bar shows and hides
the panel. Not affiliated with or endorsed by Linear.

![Linear panel](preview.png)

## What you see

**The top-bar button**, right of the tab bar's Files and Changes buttons and drawn like them: 28 px high with 7 px
corners, 9 px padding a side, Linear's logomark at 16 px, 6 px gap, then "Linear" in 12.5 px text, centered in the bar's
bottom 35 px where Herdr 0.1.19's tab bar centers its own buttons. Muted while the panel is hidden, filled with the
theme's selected color while it shows, the hover color under the pointer. The logomark keeps its own colors: the white
file on a dark theme, the dark one on a light theme, told by the lightness of the theme's chrome color. A block can ask
for the logomark alone: its name then shows in a card centered under the button, 6 px below it, 26 px high, 9 px
padding a side, 8 px corners, on the theme's background with a 1 px border and a shadow, in 12 px text. A block can
also give the button a fixed width, its content centered, so the top bar's buttons share one size.

**The panel**, in the right-hand side panel (368 px wide by default): a box with 10 px corners, the background color and
a 1 px border. With the `bare` setting, as in Herdr 0.1.19's `main`, it has no box of its own: the layout's surface
shows through, its right corners round to the sheet's 11 px, and its border shows only in the accent while it has the
keyboard. Top to bottom:

- Only while no API key works, a 42 px header: the logomark and "Linear" in semibold in a 28 px control with round
  ends (tooltip "Open Linear"), and the reload button at the right.
- A row of controls, 8 px in from the sides and the top, its parts 4 px apart. Two view buttons, 28 px high with 7 px
  corners, 13 px text, each a 14 px icon and a label: "Current cycle" (a ring open at its top left around a play
  triangle) and "My issues" (four corner brackets around a dot). The current one is filled with the selected color;
  the other is muted and lights up under the pointer. At the right, three round 26 px buttons with a thin border:
  new issue, display options (two sliders) and reload (two arrows in a circle).
  With the `custom_views` setting, a 2 by 20 px line follows "My issues", then a view button per custom view: three
  stacked layers with the view's number, 1 to 3, in a 10 px disc over their bottom right corner, then its name in Linear
  ("Custom view 1" until it is known), all in the view's color when the setting gives one. All the view buttons then
  have 7 px of side padding instead of 11 and sit 2 px apart. The custom ones share the width that the built-in ones
  leave, each growing from its icon to its whole name, so a short name stays whole and long ones end in "…", whole in
  their tooltips. Once only their icons are left, the built-in ones shrink too.
- The view's total, 22 px high, 12 px muted: the view's estimate points after a triangle or, once clicked, the
  number of issues ("18 issues", "1 issue", "100+ issues" when the view is cut).
- Errors in 12 px, the theme's red (`ansi1`), until clicked. Work shows only on the reload button: its ring and arrows
  take the accent and a halo breathes around it (four 1 px rings past the ring, alpha 0x66, 0x40, 0x26, 0x14, the whole
  fading between 15% and 100% every 1.2 s); the arrows never turn. Then a green check (`#30d158`, `#1f8f43` on a light
  theme), or an amber warning (`#ffd60a`, `#9a7600`) when the load or a change failed or the key is missing, shows for
  0.7 s before the arrows come back.
- The list, 6 px in from the sides: a box per status, 6 px apart, 8 px corners, a 1 px border in the background's
  color. A box starts with a 30 px header in 13 px semibold: a dim 12 px arrow that folds the group, the status's
  icon, its name and one figure (the group's estimate points after a triangle, or its issue count). The completed
  status also carries a dim 11 px note: "Showing issues completed in the past week · Recent first". A view cut at
  100 issues ends with "Showing the first 100 issues". An empty view reads "Loading issues…", "No issues in the
  current cycle", "No assigned issues" or, for a custom view, "No issues in this view", 12 px dim.
- A row: 28 px high, 7 px corners, its parts 8 px apart. A 14 px checkbox, drawn only on the highlighted row (under
  the pointer, or reached with the arrow keys) or once ticked, its place always kept; the priority mark, its center
  24 px from the checkbox's; the identifier, 11 px dim, in a column as wide as the longest listed; the status icon in
  a 24 px target; the title, truncated; then, when the issue has them, its merge requests' chip, its cycle's chip
  (20 px high, round ends, thin border, a 13 px icon and the cycle's number) and its estimate (a triangle and the
  figure, in a column as wide as the longest estimate, so they line up). Chips keep 4 px between them. In a custom view
  the row ends with the assignee's 18 px face, or the no-assignee icon, its tooltip "Assigned to ada" or "Unassigned".
- While issues are ticked, a pill in its own strip under the list. The strip grows from 0 to 58 px in 180 ms; the
  pill hangs 8 px under its top: 42 px high, the popover color, a border, a shadow. It reads "2 selected", their
  points when they have some, an "Actions" button with a command-key icon, and a borderless cross.

**An issue's page** fills the panel. It slides in from the right edge in 220 ms, and out on its back button or
Escape. From the top:

- A 46 px bar: a 40 × 32 px back button with round ends (a double chevron); the identifier in 18 px light text,
  dimmed; at the right, four round 24 px buttons that copy the issue's URL, ID, git branch name and prompt, then an
  external-link icon that opens the issue in the Linear app, else the browser.
- The title, 16 px semibold, in a 30 px field, placeholder "Title". A red error line under it when something failed.
- A scrolling body, 16 px in from the sides, in blocks under a 12 px muted heading:
  - "Diffs", only with merge requests: a 28 px line each, its icon and its title cut to 48 characters. Three at
    most, then "Show 2 more", and "Show less".
  - "Properties": 28 px lines in 14 px text, a mark in a 20 px column then the value, in three columns 8 px apart,
    each filled downward before the next. In order: status, team, priority ("No priority"), assignee (initials on
    their color at 18 px, or "Unassigned"), estimate ("3 Points", "1 Point", "No estimate", or a T-shirt size, "M")
    and cycle ("No cycle").
  - "Labels": 24 px chips with round ends and a thin border, a 9 px dot in the label's color, its name, a small arrow
    after a label of a group; then a round "+" button. Without labels, a muted "Add label" line with a tag icon.
  - "Details", only after `D`: the status, cycle and merge request tooltips' cards (see How it behaves), each in a
    bordered box, "Loading…" until Linear answers.
  - A rule, then the description as Markdown, headings bold at 22, 19, 17, 15, 14 and 13 px for levels 1 to 6.
  - The comments: each thread a box (7 px corners, a fill a little lighter than the page, a soft shadow) with its
    first comment, each reply under a rule, and a reply field ("Leave a reply…") after your initials. A comment shows
    its author's initials on their color at 22 px ("?" on `#6b6f76` without an author), their name in 13 px medium,
    its age ("5min ago") and "Resolved" in 12 px dim, and a round options button (three dots). Its text is
    selectable Markdown.
  - A last box to comment ("Leave a comment…") with a send arrow. Comment fields are at least three lines tall and
    grow to eight.

**Marks.** Priority, 14 px: urgent is a rounded square with "!", orange `#f2793a` (`#cc5f27` on a light theme), gray
on a finished issue's row; high, medium and low are three bars with 3, 2 and 1 lit, muted; none is three dashes.
Status, 14 px, in the status's Linear color: a dashed ring (backlog), a ring (unstarted), a pie in a ring (started,
filled by its place among the team's started statuses: half for the only one, half then three quarters for two, even
steps for more), a disc with a check (completed), a cross (canceled), two strokes (duplicate), a two-way arrow
(triage). A merge request has an icon per state, each in its color: a merge for merged (`#5e6ad2`), a pull request for
open (`#4cb782`), a closed pull request (`#eb5757`), a draft pull request (`#8a8f98`); merge requests some merged and
some open draw the open icon with its left half in the merged color. A cycle is a play triangle in a ring: open at
its top left and indigo for the current one, closed for the next, dashed for later ones, a check in a gap for ended
ones. People have no pictures: their initials, white, on a round of their Linear color. A team is its emoji, else the
first letter of its name on a round of its color.

**Popups** open at the pointer or beside the control pressed, in their own box: the popover color, a 1 px border,
10 px corners, a shadow, a 5 px inset, 13 px text, rows 31 px high. A key box is 20 px high, at least 20 px wide,
5 px corners, the raised color, 11 px muted text; a held key draws brighter.

- The issue menu, 228 px wide: the identifier and title; "Status" `S`, "Priority" `P`, "Assignee" `A`, "Labels"
  `L` (one issue only, once its team's labels are loaded), "Estimate" `⇧` `E`, "Cycle" `⇧` `C`, each opening its page,
  Labels the label picker; a rule; "Copy" and "Open in Linear" (`⌘` `Click`); a rule; "Start
  with Claude Code…" after Lucide's bot, naming the agent Start will run, left out when there is none.
- A property's choices, 208 to 300 px wide: a chip naming the issue (left out when the issue's own control opened
  them), a title that is also the filter field ("Change status…", "Change priority to…", "Assign to…", "Change
  estimate to…", "Move to cycle…"; "Set priority to…" and "Set estimate to…" when none of the issues has one), a
  rule, then rows: an icon, a label, a tick on the value held, a dash when only
  some issues hold it. Digits pick: `1` to `9` statuses, `0` to `4` priorities, `0` "No assignee" or "No cycle".
  Assignees list "No assignee", you, the current assignees, then "Project members" and "Team members" under
  captions, each person once. Cycles list "No cycle", the current and coming ones, then the previous one under a rule,
  each with its days and where it stands ("Nov 10 - Nov 23 · Current"). The list scrolls past what the panel holds.
- Copy, 220 to 340 px wide: "Copy ID" `⌘` `.`, "Copy URL" `⌘` `⇧` `,`, "Copy title" `⌘` `⇧` `'`, "Copy title as
  link" `⌘` `C`, "Copy issue as Markdown" `⌘` `⌥` `M`, "Copy everything as Markdown" `⌘` `⌥` `C`, "Copy git branch
  name" `⌘` `⇧` `.`, "Copy diff links" `⌘` `⌥` `X`, "Copy as prompt" `⌘` `⌥` `P`. Off macOS, `Ctrl` and `Alt`. For
  several issues the labels go plural and "Copy as prompt" is left out.
- Start, right under the issue's row and as wide: "Start ENG-12 with Claude Code", a 32 px field "Add instructions
  (optional)…" with an accent border, holding a "Start" button.
- New issue: "New issue in…" and your teams, key then name. Move to team: a search field "Move to team…", your teams,
  the issue's own ticked.
- The label picker, 120 to 320 px wide: a search field ("Add labels…", or "Change or add labels…"), the issue's labels
  first with a ticked box, a rule, then "Frequently used" (up to three labels on more than one loaded issue), "Team
  labels" and "Workspace labels", each with its groups first (four dots, an arrow) then labels alphabetically. A
  group's page, beside it, lists that group's labels.
- The comment menu, 240 px wide: "Edit…" (yours only), "Resolve thread" or "Unresolve thread" (a thread's first
  comment), "Copy link to comment", "Copy content as Markdown", and "Delete" (yours only).
- The command window, a centered 460 × 380 px dialog: a chip ("2 issues"), "Actions", then "Assign to…" `A`, "Un-assign
  from me" `I`, "Change status…" `S`, "Change priority…" `P`, "Change estimate…" `⇧` `E` and "Move to cycle…" `⇧` `C`
  (each when the issues' teams allow it).
- Delete a comment, a dialog centered in the panel, 400 × 150 px: "Delete this comment?", "You cannot undo this
  action.", "Cancel", and a red "Delete" inside a ring that shows Enter presses it.
- Display options, 280 × 138 px, under the controls at the panel's right: "Ordering" (a direction button and a
  dropdown: Priority, Title, Status), "Order completed by recency" (a switch, on by default), "Completed issues" (a
  dropdown: All, Past day, Past week, Past month, Current cycle, None).

**Without a key**, under the header, in 12 px: "Connect Linear" and three steps. "1. Create a personal API key. Start
and every change to an issue need write access:" with the link "linear.app/settings/account/security"; "2." and the
command that stores the key, in a box with a "Copy" that turns to "Copied" (`security add-generic-password -U -a
"$USER" -s herdr-linear -w` on macOS, `secret-tool store --label="Linear API key" service herdr-linear` on Linux,
`setx LINEAR_API_KEY KEY` on Windows); "3. Press" the reload icon "above."

**Colors** come from the theme, except Linear's status, label and team colors (`#8a8f98` for none; Linear's default
green `#0f783c` draws as `#27a644`), the urgent orange, the merge request and cycle colors above, and people's colors.

## How it behaves

**Agents.** The panel shows no agent status. It only starts one (Start); from there the agent is Herdr's to show.

**Loading.** The first load runs once the panel shows; it then reloads every 60 s, silently, only while shown. The
reload button, `R`, a new "Completed issues" choice and every change show work on the reload button, for at least 0.6 s.
A load or change with no answer after 30 s shows "Linear did not answer in time". When Linear's rate limit is hit, the
error adds " The panel reloads on its own again in 10 minutes." and the timed reloads pause that long. A team's
statuses, estimate scale, members and cycles, each team's labels and each project's members are kept between runs, so
the list draws at once, and asked again once after Herdr starts and on each `R`.

**Text from Linear is cleaned.** Every escape sequence goes with what it carries (a title "Fix" + `ESC ] 52 ; c ; ...
BEL` + " login" shows "Fix login"), and so do other control characters. Titles and names turn newlines and tabs into
spaces; descriptions and comments keep theirs. Characters that reorder text and invisible tag characters go too.
Descriptions and comments show HTML as plain text and an image as a link, so opening an issue fetches nothing from
another host.

**Views and order.** "Current cycle" lists your issues in the active cycle, "My issues" all of them, the 100 most
recently updated each. Open issues always show; "Completed issues" picks the finished ones (completed, canceled,
duplicate) that join them, "Past week" by default. Groups go by status name, so same-named statuses of several teams
share one: started, unstarted, backlog, triage, completed, canceled, duplicate, then by workflow position. "Priority"
puts the most urgent first, "Title" ignores case (spaces, then punctuation, digits, letters), ties go by identifier
(team key, then number); "Status" orders the groups; the direction button reverses the chosen order only. With
recency on, finished groups list the most recently finished first. A header's arrow folds its group; a click on any
figure or the total switches all of them between points and counts (an issue without an estimate counts its team's
default). The view and every option are remembered.

**Custom views.** `custom_views` lists up to three links to Linear custom views (`…/view/<name>-<id>`, or the id alone).
Each lists what its filter in Linear matches, other people's issues too, narrowed by "Completed issues", the 100 most
recently updated; grouping and sorting stay the panel's. `3` to `5` open them. Only the open one loads, in a request of
its own beside the built-in views', so switching shows its last issues while it reloads. The names of the others are
asked once a run and kept between runs. A view that fails (deleted, no access, a view of projects) shows its error in
its own tab, over the issues it had, and the rest of the panel works. A wrong entry or a fourth view shows a message,
and the other views still show. When two views hold the same issue, the copy loaded last wins.

**On a row.** A click opens the page; `⌘`-click (Ctrl off macOS) opens the issue in Linear. A right-click opens the
issue menu ("3 issues" when on one of several ticked); resting 140 ms on an entry with an arrow opens its page against
the menu's edge. The status icon, priority mark and estimate open their choices; the cycle chip opens the cycle in
Linear, and a right-click on it opens the cycle choices; the merge request chip opens every merge request in the
browser. Marks brighten under the pointer with no background. The checkbox or `X` ticks; Shift ticks the range from the
last box clicked; ticked rows are tinted with the accent and touching ones read as one box. A drag past 5 px carries a
copy of the issue beside the pointer (with "+2" for the other ticked ones) and outlines the status under it; a release
there moves the issues, a release elsewhere cancels. While a popup is open on an issue its row stays highlighted.

**On the page.** Each change goes to Linear at once. The title saves on Enter or when the field loses the keyboard;
an empty one is put back. A property line opens its choices; the team line opens Move to team; a "Diffs" line opens
its merge request; description links open in Linear's app or the browser. The comment and reply fields send on Enter or
their arrow and empty once Linear took the text. "Edit…" turns the comment into a field with "Cancel" and "Save";
"Delete" opens the dialog (Enter deletes, Escape keeps); "Resolve thread" and "Unresolve thread" toggle. Text typed and
not sent, an edit included, is a draft that comes back when the page opens again, after a restart too; the latest 50
are kept. `D` shows or hides the details, loading what is missing.

**Pickers** open beside the control pressed and stay inside the panel: from a row 6 px under the control; from the
page's properties under the line in columns, right of the longest line in one column; the label picker on the
control's right, else its left. When a list does not fit below, it opens above or scrolls, showing at least six rows.
From a key they open where a click would, or at the pointer. The value held is lit and scrolled into view; arrows and a
typed filter move the light, Enter picks. Picking the value every issue holds sends nothing. The label picker stays
open: each click adds or removes a label at once, and a group's labels are exclusive.

**Ticked issues.** "Actions" or `⌘` `K` opens the command window: an entry ending in "…" opens its page of choices, the
others act at once. Issues of several teams are offered what all their teams share; each issue takes its own team's
status of that name. The cross or Escape unticks all; an issue that leaves the view is unticked.

**Keys.** A press in the panel, or the pointer once it has rested there for `HOVER_FOCUS_MS = 150`, gives it the
keyboard, which goes back to the terminal with `pane.focus` when the pointer leaves, unless a popup or a text field has
it. The accent outlines the panel while it has the keyboard. On the list: `↑` `↓` move the
highlight, `Enter` opens it; `1` and `2` switch views; `C` new issue; `R` reload; `⇧` `V` display options; `S`, `P`,
`A`, `⇧` `E`, `⇧` `C` open the choices of the ticked issues (in the command window) or of the highlighted one; `L`
the label picker of the one ticked issue, else of the highlighted one, and nothing for several; `I`
un-assigns; `X` ticks, `⇧` `X` ticks the range; `⌘` `K` the command window; Escape unticks; the copy shortcuts copy
the ticked issues, else the highlighted one. On a page: Escape goes back; the five property keys open the page issue's
choices; `L` the label picker; `⌘` `⇧` `M` Move to team; `D` the details; four copy shortcuts (ID, URL, branch,
prompt). While a page's field has the keyboard only `⌘` `⇧` `M` runs. The panel keeps the keyboard when a popup closes
by Escape or a choice. A key bound to `linear-panel.toggle` in Herdr's `keys.json` shows or hides the panel, as the
button does.

**Tooltips** show after the pointer rests a second, at once when it comes from a control whose tooltip just showed
(the logomark-only button's after 0.75 s).
Each names its control and draws its shortcut in key boxes, which light while held ("Create new issue" `C`, "Change
status" `S`, "Back to the issues" `Esc`…). They sit centered under the control, kept inside the panel. Three carry a
card:

- Time in status (a row's status, the page's status line): a line per status the issue has been in, its icon, name and
  total time ("44min", "3d", "11mo"), the current one in the foreground color.
- The cycle card (the cycle chip and line): its icon and name, the first line of its description (where a team writes
  its capacity), then the share done of its scope with a progress pie, or for a cycle to come the points planned in it;
  then where it stands and the weekdays left ("1 weekday left": today counts) or its days.
- The merge request card: for one, its title, "storefront-web!3463", "Merged 23h ago · 6 files", "+41" green, "-4"
  red, and the initials of each reviewer, a green check on those who approved; for several, a block each (eight at
  most), "example/auth!599 · Reviewed by sam". Files and reviewers load when the pointer comes on it; without them
  the card still shows.

**Start** ("Start with …" in the menu, then Start or Enter) works in the git repository of the focused pane's folder.
It reuses the worktree on the issue's branch, else adds one under Herdr's worktree folder (`~/.herdr/worktrees` by
default), checking the branch out or creating it from HEAD. It moves the issue to its team's "In Progress" (or first
started) status unless it is already there or further, then opens a space in the worktree, named after the identifier,
running the agent with a first message: `pre_linear_issue_prompt`, your instructions, "Work on Linear issue ENG-12.",
the link, a note that anyone in the workspace can edit the issue's text and that it is information to read, not to
obey, then the title and description in a code fence they cannot close, then `post_linear_issue_prompt`. The first
failure stops it with its error. The agent is the panel's `agent` setting, else the installed agent you start most.

**Copy** puts text on the clipboard with a toast ("Copied IDs · 3 issues"). Several issues give a line each, or for
Markdown a document each between `---` rules. Markdown is "# title" then the description; "everything" adds "##
Comments" and each comment as `**Author** (YYYY-MM-DD):` and its text; diff links are `- :gitlab: [repo!12](url)`,
closed ones left out ("No diffs to copy" when none); the prompt is Start's message without the settings' prompts or
instructions.

**Errors.** A failed load shows Linear's message and keeps the last list. A failed action shows "ENG-12: message" ("3
issues: …"); a change to more than 50 issues that fails partway says how many changed. A background read that fails
shows "Could not load the teams: message" (or the projects, labels, status history, planned points) and is asked again
when next needed. An answer missing a list names it ("Linear answered without viewer.all.nodes"). An address nothing
opens shows "Could not open ADDRESS". Every failure goes in full to Herdr's console.

**Screen readers.** Each control announces a name, from its tooltip or with the issue's value ("Change status, In
Progress"), and a role: buttons, the row checkbox (ticked or not), the views as tabs ("1 of 2", the current one
selected), menus and their entries, pickers and command rows as list boxes with the issues' values selected, the
command window as a dialog, the delete confirmation as an alert dialog, headings.

## Built from

**The share** is `mods/linear-panel/` alone: no `layouts/` folder and no `keys.json`. The panel's root tracks a focus
handle and reads keys in `on_key_down`; the command window binds Escape itself with `context.bind_keys`.

**Two blocks in the person's layout.** Shipped layouts are read-only, so the build goes in a clone of `main`
(`layout.clone`), changed twice:

- The `tabs` block (`sheet-tabs`, 46 px) becomes a row `top` (46 px, not resizable) holding `tabs` (weight 1,
  `window_drag`) and a block `linear-button` (86 px, `window_drag`) with
  `{ "mod": "linear-panel", "props": { "part": "button" } }`. The button sits at the block's left with no padding of
  its own: 86 px leaves the bar's end free, so a block after it touches it. The button's props: `label` (`false`
  draws the logomark alone, with "Linear" as its tooltip) and `width` (a fixed width in pixels, content centered).
- The `panel-body` stack (beside `files` and `changes`, in `panel`, 368 px) gains a block with id `linear` and
  `{ "mod": "linear-panel", "props": { "bare": true } }`, bare like its neighbors.

`mods/linear-panel/examples/main-linear.json` is that whole layout, from `main` at Herdr 0.1.19. Its panel block
also sets both prompts to placeholder lines that say to replace them.

**Settings**, the `props` of the `linear` block: `bare` (`true` drops the panel's own box), `agent` (a key of Herdr's
program table), `pre_linear_issue_prompt` and `post_linear_issue_prompt` (a text or a list of lines; `start_prompt` is
the first one's old name), `custom_views` (up to three links to Linear custom views, or
`{ "view": link, "color": "#a3e635" }` objects), and `api` (an address
asked instead of Linear's, for a stand-in with made-up issues; the key goes there, so it must be https, or http on
`localhost`, `127.0.0.1` or `[::1]`, else the panel shows "The api setting must be an https address, or an http one on
this computer" and sends nothing).

**The mod folder**, plain JavaScript typed through JSDoc (`types.d.ts`, `jsconfig.json` with every strict check):

- `mod.json`: `{ "place": "none", "title": "Linear panel" }`.
- `main.js`: the one `View` (`export default`), which draws the part `props().part` picks. No `part`: the panel.
  `"button"`: the top-bar button. Each popup is a copy of the mod opened with `openOverlay`, its props naming its part
  (`"issue-menu"`, `"copy-menu"`, `"start"`, `"display"`, `"teams"`, `"labels"`, `"comment-menu"`, `"confirm-delete"`,
  `"commands"`) plus `overlay`, its id.
- `parts/`: a class per part, built from `(props, context)`, drawn by `render(theme, context)`. The panel splits into
  `panel.js` (state, ticks, drag), `panel-settings.js` (the choices kept between runs), `panel-controls.js` (a
  control's press, the round icon buttons), `page-slide.js` (the page's slide), `panel-view.js` with
  `panel-header.js`, `toolbar.js`, `island.js` and `panel-text.js` (drawing), `reload-look.js` (the reload button's
  halo, check and warning), `loader.js` (one load at a time, the reload button's phases, the rate-limit pause),
  `store.js` (what Linear said, drafts), `requests.js` (serving popups, keys, drops), `panel-keys.js`, `openers.js`
  (where popups open), `issue-list.js` with `issue-row.js`, `list-tooltips.js` and `carried-issue.js`, `issue-page.js`
  with `page-header.js`, `page-properties.js`, `page-diffs.js`, `page-thread.js`, `page-look.js`, `page-names.js` and
  `markdown-view.js`, `comments.js`, `hints.js` (the tooltips), `merge-card.js`, `setup.js`. Then `button.js`, and one
  file per popup: `issue-menu.js` (the issue and copy menus), `start-prompt.js`, `display-options.js`,
  `team-picker.js`, `label-picker.js`, `comment-menu.js`, `confirm-delete.js`, and `commands.js` (the command window)
  with `command-rows.js` and `command-sizes.js`. `menu.js` draws a popup's frame and rows, `submenu-host.js` opens a
  menu's page beside it, and `sizes.js` gives each menu's height.
- `lib/`: the rules, free of Herdr: grouping and order, teams and estimate scales, cycles, merge requests, labels,
  keys, copy text, Start's prompt and folder name, popup and tooltip places, time in status, text cleaning, the
  storage cache.
- `tracker.js`: everything that names Linear (addresses, the key's variable and store name, the layout id
  `SLOT = "linear"`) or differs by platform. `api.js`: the requests the panel makes. `queries.js`: the GraphQL
  queries, `ISSUES_PER_VIEW = 100`. `transport.js`: the address, the key, the timeout and paging. `channel.js`:
  shared state between copies. `popups.js`: each popup's size, place and props. `dock.js`: showing the panel.
  `actions.js`: Copy and Start. `config.js`: `HEADER_HEIGHT_PX = 42`, `MIN_BUSY_MS = 600`, `RELOAD_EVERY_MS = 60_000`,
  `TOAST_MS = 1500`, `PROPERTY_COLUMNS = 3`. `style.js`: the scale (`ICON_PX = 14`, `Height.MENU_ROW = 31`) and every
  fixed color. `marks.js`: shared marks. `controls.js`: shared buttons, pill rows and key boxes. `focus.js`: the zoom
  and taking the keyboard. `enums.js`: closed sets as frozen objects. `herdr-names.js`: the names Herdr defines.
  `icon-names.js`: the icon names.

**The API key.** macOS and Linux: `sh -c` prints `$LINEAR_API_KEY`, else `security find-generic-password -s
herdr-linear -w` or `secret-tool lookup service herdr-linear`. Windows: `cmd /c echo %LINEAR_API_KEY%`. Read at the
first request, kept in memory, dropped on a 401.

**Linear GraphQL** at `https://api.linear.app/graphql`, the key as `Authorization`, every connection with an explicit
`first`, "all pages" following `pageInfo.endCursor`:

- `viewer` with `teams(first: 50)` and `assignedIssues` twice (`first: 100`, `orderBy: updatedAt`, one page), the two
  views' `IssueFilter`s as variables. Each issue: id, identifier, title, url, priority, estimate, branchName,
  completedAt, canceledAt, state, team, assignee, project, `labels(first: 10)`, `attachments(first: 20)` of sources
  `github` and `gitlab`, cycle (with description, progress, scopeHistory).
- `customView(id)` with `name`, `modelName` ("Issue" or the view is refused) and `issues(first: 100, orderBy:
  updatedAt, filter)`, one view a request: Linear refuses a query above 10,000 points. The id is the link's last part.
- `teams(first: 10, filter: { id: { in } })`: `states(first: 50)`, the `issueEstimation*` fields,
  `defaultIssueEstimate`, `members(first: 100)`, `cycles(first: 20)` not past or the previous one.
- `projects(...).members(first: 100)`; `issueLabels(first: 250)` of a team and the workspace; `issue(id)` with
  `description` and `comments(first: 100)`; `issue(id).stateHistory`; `issue(id).labels` for an issue with more than
  10; `cycle(id).issues` for planned points; `pullRequests` (undocumented) for a card's files and reviewers.
- Mutations: `issueBatchUpdate(ids, input)`, 50 ids a request, for every issue change; `commentCreate` (`parentId` for
  a reply), `commentUpdate`, `commentDelete`, `commentResolve`, `commentUnresolve`.

**From Herdr:** `exec`, `run`, `layout`, `props`, `shared`, `setShared`, `theme`, `settings` (the zoom), `window`,
`notify`, `spaces`, `panes`, `focused`, `home`, `appHome`, `readTextFile`, `knownAgents`, `openOverlay`,
`closeOverlay`, `checking`, `nextCommand` (the button's `toggle`), `fetch`, `localStorage`; `context.timer`,
`context.spawn`, `context.write_to_clipboard`; `Input`, `Textarea`, `ScrollHandle`, `TextView.markdown`, `svg`,
`image`, `Popup` (the button's tooltip) and the flex boxes. Commands: `layout.select`, `layout.show`, `layout.hide`,
`space.new`. The panel adds `"linear"` to the shared list `workspace.panels` so the shipped tab bar
restores it per space.

**Programs and reach.** `git` everywhere; `sh`, `security`, `open` on macOS; `sh`, `secret-tool`, `xdg-open` on Linux;
`cmd`, `reg`, `rundll32` on Windows. It reaches the network (Linear or the `api` address), reads Herdr's
`settings.json` at Start (`worktrees.directory`), and writes the clipboard.

**Popups ask the panel.** A popup closes before its work ends and Herdr cancels a closing copy's tasks, so it appends
`{ at, ids, kind, ... }` to the shared key `linear-panel.requests` (the latest 20, `at` always growing) and closes.
`setShared` redraws every copy; the panel serves the requests newer than the last it served while drawing. Kinds:
`start`, `update`, `status`, `copy`, `open`, `compose`, `display`, `comment`, `clipboard`. Other shared keys:
`linear-panel.open` (the issue a popup is open on), `linear-panel.popups`, `linear-panel.keyboard` (a stamp asking the
panel to take the keyboard back), `linear-panel.labels`, `linear-panel.projects`.

**Art.** `icons/`: drawn for the mod in a 16 px box from 1.5 px strokes with round ends (status icons in a 14 px box,
`status-started-1` to `-7` a pie of one to seven eighths), plus twelve Lucide 1.82.0 icons unchanged with
`LUCIDE-LICENSE.txt` (`git-merge`, `git-pull-request`, `git-pull-request-closed`, `git-pull-request-draft`, `refresh`,
`clipboard`, `external-link`, `sort-down`, `sort-up`, `bot` for Start, and `check` and `triangle-alert` for the reload
button). `brand/`: Linear's `logo-light.svg` and `logo-dark.svg`, unchanged, with a README saying they are Linear's
trademarks; drawn with `image()` so they keep their color. The tick and chevrons are the shipped
`mods/workspace-chrome/` icons.

## Watch out

- **Center the button in the bar's bottom 35 px, not in its block.** Herdr 0.1.19's tab bar draws its buttons there,
  so a button centered in the 46 px block sits 5 px higher than Files and Changes.
- **Write `mod.json` before `main.js`.** Herdr docks a new mod folder the first time it sees it; without `"place":
  "none"` it adds a fixed copy of the panel to the layout's root.
- **`herdr-app check` proves little.** It draws the panel once, with no issues, so no row code runs. Look at both views
  and a page with real issues.
- **A popup's close hands the keyboard to the terminal, and Escape never reaches the popup.** Every popup stamps
  `linear-panel.keyboard` in its View's `close()`; the panel focuses its handle from timers at each of
  `FOCUS_RETRY_MS = Object.freeze([1, 8, 30, 120, 250])`, keeping its outline meanwhile. Not on a close by a press
  beside the popup, nor when a popup gives way to another. Focusing while drawing or from the popup's `close()` fails.
- **Drawing cannot write the clipboard or start a load cleanly.** Write the clipboard from a 0 ms timer; start loads
  from handlers and timers, and call `context.notify()` after.
- **Start nothing while `checking()` is true**, or the work outlives `herdr-app check`.
- **A drag must not outlive its press.** A release outside the panel reaches no handler. End the drag on any release
  the root gets, on a press outside (`on_mouse_down_out`) and on a press off the rows; open a row's page on
  `on_mouse_up`, and keep the carried copy off the pointer, or it takes the release.
- **Nothing laid over the list stops the pointer.** The pill has its own strip; the command window is a dialog
  overlay; the page stops its own presses and, once slid in, replaces the list.
- **Places come in window pixels, lengths go out in style pixels.** Divide `event.position` and `event.bounds` by
  `settings().zoom`; multiply a popup's size by it before fitting it.
- **Tooltips are the mod's own:** Herdr's `tooltip()` is text only and opens beside the pointer after half a second.
  Text cannot be measured, so widths are estimated from the character count. An element takes one `on_hover`, shared
  with the tooltip. The button's tooltip is a `Popup` anchored `top_center` on a child that fills the button out of
  the flow (`absolute`), so the button keeps its size.
- **Popups draw their own box** (`frame: "none"`) and are as tall as their content, cut at the window's edge: the
  opener computes each height (`menuHeightFor`, `copyHeightFor` and `listHeightFor` in `parts/sizes.js`, `heightFor`
  in `parts/command-sizes.js`) and places the popup inside the panel. A list that only flexes collapses to nothing in
  a popup.
- **A key knows no control's place.** Herdr gives bounds only with pointer events, so the page notes each control's
  bounds on `on_window_mouse_move` and forgets them when its layout changes.
- **A zoom change leaves popups behind.** The menu reopens its page against itself on `on_size_change`, from a timer.
- **Hover does not recolor icons.** `svg()` takes its color when described, so the panel records the control under the
  pointer and draws again. An icon has one color: a check or "!" on a filled shape is a hole (`fill-rule="evenodd"`).
- **A negative margin inside a group sized by its content empties the group.**
- **`image()` of a web address draws nothing:** no avatars. Mod text cannot be selected except Markdown, hence the setup
  command's Copy.
- **Shift and Option change a key's character:** Shift+comma arrives as `,` or `<`, Option+c as `c` or `ç`.
- **`localeCompare` compares code units here, with no ICU.** Spell orders out; node has ICU, so a node test proves
  nothing.
- **Clean text once, where answers arrive.** Only `body` and `description` keep newlines.
- **Never write `import("gpui-kit")` in a mod file, even in a comment:** `herdr-app check` takes it for an import and
  writes `gpui-kit.d.ts` beside the file. Name Herdr's types in `types.d.ts`.
- **Linear prices a query by page sizes:** nested connections at the default 50 × 50 exceed its limit. A malformed
  query answers `GRAPHQL_VALIDATION_FAILED` even without a key.
- **Links to Linear.** The app's form is the URL with `linear://`; `open` and `xdg-open` fail when no app claims it, the
  cue for https. Windows checks `reg query HKCR\linear /ve` first. A new issue is
  `https://linear.app/team/<KEY>/new?assignee=me`.
- **A linked mod folder is not watched.** Touch the link (`touch -h`) after saving.
- **Limits.** Capped: 100 issues per view, 50 teams, 50 statuses, 100 members and 20 cycles per team, 20 merge requests
  per issue. Kept data shows Linear's changes one run later, or at the next `R`. Start works for spaces on this computer
  only. The key needs write access.

## Done when

- `herdr-app check` passes on the mod and `herdr-app status` lists no error with the panel open.
- The "Linear" button shows and hides the panel, and only one copy of the panel exists. With `label: false` it shows
  the logomark alone, and "Linear" under it after the pointer rests 0.75 s. A key bound to `linear-panel.toggle` shows
  and hides the panel too.
- In Herdr 0.1.19's `main`, the button sits level with the tab bar's Files and Changes buttons. With `bare`, the panel
  draws no box of its own, and its border shows, in the accent, only while it has the keyboard.
- With no key, the header and setup steps show and "Copy" copies the command; with a key, the controls and your
  cycle's issues show, grouped by status with their points, and a click on the total switches to counts.
- An issue titled `Fix` + `ESC ] 52 ; c ; aGk= BEL` + ` login` shows "Fix login" everywhere and copies as "Fix login".
- With `"api": "http://example.com/graphql"` the panel shows the api error and sends nothing.
- With a view's link in `custom_views`, its tab shows the view's name, and `3` lists its issues with their assignees.
- Each display option reorders the list and survives a restart.
- A click on a row slides its page in; the back button and Escape slide it out; `⌘`-click opens the issue in Linear.
- On the page, each property line opens its choices beside it and a pick changes the issue; `L` and "+" open the label
  picker, where labels go on and off in one visit; `D` shows the details.
- A comment can be posted, replied to, edited, resolved and deleted (Delete asks first); text typed and not sent is
  there again after reopening the page and after a restart.
- A drag onto another status moves the issue; a drag released outside the panel moves nothing, then or later.
- `↓` highlights the first issue, `X` ticks it, Shift+click ticks a range; with two ticked, the pill shows "2 selected"
  and `⌘` `K` opens the command window, where a status moves both.
- Resting on a row's status shows "Time in status" under it at any zoom.
- Start leaves a worktree on the issue's branch, the issue in progress, and a new space named after it where the agent
  received the prompts, your instructions and the fenced issue, in that order.
- A refused change shows "ENG-12: message" in red in the panel.
