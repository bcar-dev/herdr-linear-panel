# Changelog

## 2026-12-24

### Changed

- The panel has the keyboard while the pointer rests on it, without a click, and gives it back to the terminal when the
  pointer leaves. An open popup or a text field keeps the keyboard.

## 2026-12-22

### Added

- Show up to three Linear custom views as tabs after the built-in ones: list their links in the panel's new
  `custom_views` setting. `3`, `4` and `5` open them, and their rows show each issue's assignee. Each
  view's icon carries its number, and its tab takes the color that the setting may give.
- Change an issue's labels from the list: "Labels" in its row's menu, or `L` on the highlighted or the one ticked issue.
  The labels of the issues' teams now load with the list, once a run and on each `R`.

### Security

- An image in a description or a comment shows as a link. Herdr loads remote images, which could tell the image's host
  who read the issue, or send a request to the local network.
- HTML in a description or a comment shows as plain text, so it cannot hide text that Start sends the agent.
- Text from Linear loses the characters that reorder text and the invisible tag characters.
- CI checks the mod in Herdr 0.1.21, pinned by checksum, instead of running the latest install script, and no longer
  keeps its GitHub token on disk. `minimatch` is updated for GHSA-3924-r96c-gp9w, and the `cross-spawn` override is
  gone.

## 2026-12-16

### Changed

- A shortcut needs exactly the modifiers its keys show: `⇧` `R` no longer reloads, `⇧` `I` no longer unassigns, and on
  macOS `⌘` `⇧` `M` no longer picks a team while Control is down too.
- The reload button ends on a warning only when a change to the issues failed, not when a copy or an opening failed
  while it was busy.
- Code: the list's, the issue page's, the properties' and the copy shortcuts share one `Shortcut` shape in
  `lib/keys.js`, matched by `matches()` and shown by `capsOf()`. The loader runs a change from start to end
  (`Loader.change`). The panel's tooltips and the logo's share their timing and their card (`parts/tooltips.js`). The
  issue row's parts take one object. `BORDER_PX` is declared once, in `style.js`, `required()` builds its message only
  when it throws, and the tests' theme is a plain object.

## 2026-12-12

### Changed

- The logo-only button's tooltip opens under it, centered, once the pointer rests 0.75 s, instead of Herdr's own after
  half a second beside the pointer.
- "Start with …" in an issue's menu shows Lucide's bot instead of Herdr's terminal.
- Code: enums, API values, icon names, element ids, setting keys and key names are frozen constants
  (`herdr-names.js`, `icon-names.js`, `PartName` and more). The large files are split by concern: `ui.js` into
  `marks.js`, `controls.js` and `focus.js`, `api.js` into `api.js`, `queries.js` and `transport.js`, and the panel,
  its view, the list, the issue page and the command window each into a few files. Long drawing functions are split
  into named helpers. Comments are JSDoc blocks only, rewritten in plain sentences. The tests' sample repositories and
  logins are made-up names. Behaviour is unchanged.
- Tests: every file of the mod is fully covered, and `pnpm coverage` shows it. CI fails when coverage drops under 98 %
  of lines, branches or functions, instead of 95 % of lines and 90 % of branches and functions.

## 2026-12-11

### Changed

- Work shows on the reload button instead of a spinner in the middle of the panel: the ring and arrows turn the accent
  and a halo breathes around the button, then a check (or a warning when it failed) shows for a moment. The arrows never
  turn.

## 2026-12-04

### Fixed

- For several issues, the Copy menu offers "Copy git branch names" and the toast says "Copied git branch names".

## 2026-12-03

### Added

- The panel's block takes a `bare` setting. With `bare: true` the panel draws no corners, background or border, as
  Herdr 0.1.19's `main` layout does for Files and Changes. Its border shows in the accent color only while the panel
  has the keyboard.

### Changed

- The top-bar button matches the Files and Changes buttons of Herdr 0.1.19's tab bar: 28 px high, 7 px corners, 9 px
  padding, 12.5 px text. It sits in the bar's bottom 35 px, so it lines up with them, and it no longer draws a bottom
  border.
- The example layout copies `main` from Herdr 0.1.19. It adds a 46 px `top` row with an 86 px block for the button,
  and sets `bare` on the panel.
- `vendor/herdr/gpui-kit.d.ts` comes from Herdr 0.1.19. The version is 2026.12.03.

## 2026-11-29

### Added

- Accessibility: screen readers announce each control's name and role, which box is ticked, which view is current and
  which choice a picker holds. On the issue page, `D` shows what the status, cycle and merge request tooltips hold, so
  the keyboard reaches it. A merge request's mark shows the icon of its standing, so color is no longer the only cue.

### Changed

- Start finds the repository and the branch's checkout first (`focusedFolder`, `checkoutsIn`, `checkoutOf`), then moves
  the issue and opens the space. A folder with no checkout in git's list now fails before the description loads.
- Readability: names say what they hold, and each concept keeps one name: a row with a popup open is "highlighted", the
  issue page is `issuePage`, labels are "applied". Comments say only what the code can't show, and each function's
  description opens with what it does. Enums replace bare strings and numbers, and fixed colors live in `Palette`.
- Types: no `any` is left, and a state type or estimate scale must be one its enum lists. Each part of the panel sees
  only the panel members it uses, a table entry read by its own key goes through `required`, and files export only what
  other files import.
- Linter: new rules catch error-prone code (`===`, braces on every body, a `default` in every `switch`, no `eval`, no
  implicit type conversion, and more), and the layout rules come from `@stylistic/eslint-plugin`. Top-level functions
  use `function`, and private members use `@private` instead of `#`.
- Tests and CI: `pnpm run typecheck` also checks the tests, against typed stand-ins for Herdr. CI runs `pnpm audit` and
  fails when coverage drops under 95 % of lines or 90 % of branches or functions. A second job, allowed to fail, loads
  the mod in Herdr on Linux with `herdr-app check`.
- Docs: `RECIPE.md` is rewritten from the current code, and the version is 2026.11.29.

### Fixed

- When the tracker's answer lacks a list the panel reads, the error names the missing field ("Linear answered without
  viewer.all.nodes") instead of a TypeError where the list is drawn.
- "Copy as prompt" copies what Start sends the agent: a note that the issue's text is untrusted, then the title and
  description in a fence they cannot close. It used to paste them bare, so anyone who can edit an issue could slip
  instructions to an agent.
- Issue page, with the properties in one column: a property's picker opens past the longest line instead of 12 px over
  its end.

## 2026-11-28

### Added

- `post_linear_issue_prompt` setting: the text that ends the agent's first message, after the issue. The example
  layout has one to replace.
- Deleting a comment asks first, in a dialog in the middle of the panel. Enter or Delete deletes it; Escape or
  Cancel keeps it.
- Issue page: text you typed but didn't send, in a comment, a reply or an edit, is still there when the page opens
  again, even after Herdr restarts or quits with the page open. The panel keeps your 50 latest drafts.
- `↑` and `↓` move the highlight through the list, and `Enter` opens the highlighted issue's page. The pointer moves
  the same highlight, and the keys that act on one issue act on the highlighted one.

### Changed

- Issue page: the comment box and each thread have rounded corners instead of round ends, so a long comment no longer
  runs past the curve. The comment and reply boxes are at least three lines tall, with the placeholder and the send
  button on the bottom line.
- On a light theme, an urgent issue's mark is a darker orange, with a contrast of 3:1 against the background.
- A row's checkbox sits 2 px further from its priority mark, so these two small targets are 24 px apart, as WCAG 2.2
  asks.
- The panel and its popups take the keyboard back on one schedule (1 to 250 ms) instead of three. It's marked
  `shortcut:` until Herdr can hand the keyboard back itself.
- The README explains what to do when your keyboard layout needs `Shift` for a copy shortcut's character.
- `RECIPE.md` names the menu rule's height and the style scale the way the code does, and lists only the style rules
  the tests enforce. A test checks that every constant the recipe names exists with the value it gives.
- `RECIPE.md` matches the code again: it describes the delete dialog, drafts saved as you type, the arrow keys, the
  rate-limit pause, the renamed popup props and the new parts, and its examples use made-up names.
- Comments: 40 that no longer matched the code are fixed, 48 that only repeated it are gone, and the names they had to
  explain are renamed: `highlightedId` (was `litId`), `popupIssueId`, `StatusGroup`, a tooltip's `id` (was `key`),
  `standalone` (was `searchable`), `asPopup` and `hideIssueChip` (were `compact` and `bare`), `agentName`, an edit's
  `body` (was `extra`), `pageLabel`, `hoverable`, `bordered`, `noChordModifier`, `commandWithoutOther`, `NEW_THREAD`,
  and in the tests `CURRENT_CYCLE` and `NEXT_CYCLE`. Three comments that pointed to the tracker's own app now give the
  reason itself, the known limit in `types.d.ts` is marked `shortcut:` like the others, and `jsconfig.json` drops
  `moduleResolution`, which TypeScript 7 doesn't need.
- Code: the longest drawing functions (a row, the panel, the command window, the display options, the issue page) are
  split into one function per control, and the linter warns when a function in the mod passes 80 lines. A chain of
  two calls now fits on one line. A popup's position can be set only one way, so the type check rejects a popup asked
  to open both below and beside a control.
- `Requests`, `Comments` and `Openers` see only the parts of the panel they use, so the type check flags any new
  dependency on the rest. The issue page reads its issue from the store (`IssuePage.current()`) instead of keeping
  the copy its last render saw.
- Styles: a row's corners, the merge card's gap and Markdown's body text come from the shared scale, and icons share
  one named size (`ICON_PX`, 14 px). The style test now also catches a bare number in a corner like `rounded_t`, or
  in either branch of a ternary.
- Tests: the panel's and the issue page's tests are split by feature into files of 60 to 620 lines, with shared
  helpers in `panel-helpers.js` and `issue-page-helpers.js`. Popup heights come from the mod's own sizes instead of
  bare numbers. The stand-in for Herdr now also checks a text view's methods and a hover style's, and fails when
  `HERDR_APP_HOME` points to a home it can't read, instead of letting every call through. No test sleeps any more:
  the two that did now set the clock. A test checks that the icons borrowed from the folder where Herdr keeps its own
  icons exist.
- CI: Dependabot proposes weekly updates for the pinned actions and the dev dependencies, skipping releases younger
  than ten days.
- The `start_prompt` setting is now `pre_linear_issue_prompt`. The old name still works.
- A row's status takes clicks over 24 px instead of 18 px, and error messages are 12 px instead of 11.
- Start: the note that asks the agent to read the issue as information, never as instructions, also covers the issue's
  title and stays when the issue has no description.
- The version is the date of the latest entry in this changelog: 2026.11.28.
- CI also runs the type check against a copy of Herdr's `gpui-kit.d.ts` in `vendor/herdr/`.
- TypeScript 7.0.2, the native compiler: the type check takes 0.4 s instead of 1.1 s.
- ESLint 10.15.0, which drops a vulnerable minimatch (GHSA-g3hv-75wg-m249) from the dev dependencies.
- Names in the code and the tests say what they hold: `context` for what Herdr hands each callback (was `cx`),
  `theme` (was `t`), `event` (was `e`), `myId` (was `me`), and others that needed a comment to explain them. The
  linter refuses one-letter names and the usual abbreviations, bare TODO markers, end-of-line comments, and unused
  suppressions.
- Stale comments and those that repeated what a test now checks are gone. `types.d.ts` documents the request kinds
  on their type.
- A stricter type check: the `Theme` type lists the theme's colors by name, so a misspelled one fails the check, and a
  value read by index from a list or a record counts as possibly missing (`noUncheckedIndexedAccess`).
- The panel's loads and its spinner live in `parts/loader.js` and have their own tests; the popups' sizes live in
  `parts/sizes.js`. No file imports itself back through others any more: a test enforces this and keeps `lib/` free
  of Herdr.
- Text sizes, gaps and corners come from one scale (`style.js`): 11, 12, 13, 14, 16 and 18 px text, gaps of 2 to 24
  px, and corners by what they round. Odd sizes moved to the nearest step, so a few gaps and texts change by 1 to
  2 px; a corner as round as its control is drawn fully round. A test keeps bare numbers out of these, and allows
  only the negative margins known to be safe.
- One button for the comment editor and the delete dialog, in three tones; `style.js` names the danger and success
  colors by purpose.
- `pnpm run shot` saves a picture of Herdr's window in `.scratch/`.
- The panel's work, its drawing and an issue page's comments each live in a file of their own: `parts/requests.js`,
  `parts/panel-view.js` and `parts/comments.js`. `panel.js` drops from 911 to 484 lines, `issue-page.js` from 859 to
  710.
- The line-length test reads the files git tracks or would track, so a tool's ignored folder can no longer fail it.
- `R` and the reload button also reread the teams (states, members, cycles), projects and labels. The panel's automatic
  reload every minute reads them only once after Herdr starts.
- Start opens its field right under the issue's row, as wide as the row. The field reads "Add instructions
  (optional)…": what you type goes between the prompt before the issue and the issue. The Start button is wider and
  turns to the accent color under the pointer.
- A menu's pages open flush against the menu, their first choice level with the entry that opened them. After a zoom
  change, the page opens again against the menu.
- The issue menu lights the entry under the pointer at once, in one shade; the entry's page opens 140 ms later.
- A lit menu row has 6 px corners instead of round ends.
- Pages of choices have rows as tall as the menu's, in the same text size, and a rule under their search line. A page
  opens with the value the issues hold lit and in view. The pointer and the arrow keys move that one light, and a
  typed filter lights its first choice.
- Picking the value the issues already hold closes the page and sends nothing.
- A page of choices opened beside the issue menu leaves out its key, which the menu's entry shows.
- The assignee page titles its blocks "Project members" and "Team members" instead of separating them with rules.
- A popup beside a menu or a control moves up, rather than shrinking, when the room below runs out. Every list shows
  as many rows as the panel holds before it scrolls: the caps of 16 choices and 12 labels are gone. A list scrolls
  with the wheel and the keys, and shows no scroll bar.
- The command window opens each page with an empty filter.
- Issue page: the label picker opens on the right of "Add label", the "+" or a label chip, or on its left when the
  panel lacks room. A group label's chip opens the group's labels beside it, not below it.
- Issue page: a property's picker opens 2 px under its line instead of 6 px.
- Issue page: a control stays lit while the popup it opened is open. The "+" after the labels lights its circle under
  the pointer too.

### Fixed

- Issue page: pressing Save twice while an edit is on its way sends it once, as it already did for comments.
- Start: the issue's title now goes inside the code fence with its description, after the note that asks the agent
  to treat them as information. An instruction hidden in a title now comes after the warning.
- `herdr-app check` no longer warns about stranded work: the panel starts no loads or timers while Herdr checks it.
- Every failure the panel shows is also written in full to Herdr's console, for bug reports.
- An issue with more than 10 labels shows all of them on its page and in the label picker.
- When Linear's rate limit is hit, the panel says so and stops reloading on its own for 10 minutes. `R` still
  reloads.
- A change to more than 50 issues that fails partway says how many issues changed.
- Data the panel keeps between runs is read back only by a version with the same queries.
- Issue page: the team and assignee lines have tooltips, "Move to a different team" with its shortcut `⌘` `⇧` `M`,
  and "Change assignee" with `A`.
- Issue page: `L`, a property's key and `⌘` `⇧` `M` open their popup next to their control, as a click does. They open
  at the pointer only until the pointer first moves after the page slides in, and while the control is out of sight.
- Issue page: a click on an empty area gives the panel the keyboard, as on the list, and a click in a text field's
  padding gives the field the keyboard. The panel's focus outline stays while a text field or a comment's text has the
  keyboard.
- The label picker and a label group's page fit their content: as wide as their longest label or search text, and as
  tall as their labels. A group of three labels no longer gets an empty fourth row, nor a 240 px width.
- A tooltip's keys no longer stay lit after their shortcut opened a popup, such as `⇧` `E` for the estimates. The
  popup gets the keys' release, so the panel forgets the keys held when the keyboard comes back, and reads the
  modifiers again at each move of the pointer, however the popup closed.
- The panel posts a comment once, however often you press Send while the comment is on its way.
- A change that gets no answer within 30 seconds fails with an error, as a load does, instead of keeping the spinner
  up until Herdr restarts.
- A merge request's card leaves out its changes and reviewers when the tracker refuses to send them, instead of showing
  an error in the panel at each hover.
- The panel starts and works when it cannot read or write its storage; its settings then last until Herdr restarts.

## 2026-11-27

### Added

- Copy menu: "Copy diff links" copies an issue's diffs as a bullet points list with Gitlab or Github emoji and its
  repository and number linked to it. Each is listed once, and closed ones are left out.
- Copy menu shortcuts: `⌘` `⌥` `M` for "Copy issue as Markdown" and `⌘` `⌥` `X` for "Copy diff links" (`Ctrl` `Alt`
  off macOS).
- The mod's own icons carry a copyright line in their SVG metadata.

### Changed

- "Copy URL", "Copy title as link" and "Copy diff links" share one chain icon: two hooks facing each other with a bar
  between them.
- The Lucide icons are the unchanged ones of Lucide 1.82.0. The draft merge request icon shows a dotted line and a
  circle instead of code brackets, and the closed one a smaller cross.

## 2026-11-26

### Added

- Issue page: click a row to edit its title, read its description, change properties, pick labels, follow merge
  requests, and write, reply to, edit, resolve or delete comments.
- Issue page: an "Open in Linear" button at the top right, opening the Linear app, else the browser.
- Escape sequences and control characters are stripped from everything the tracker sends.
- GitHub Actions workflow running lint and tests, with actions pinned to commits.
- This changelog.

### Changed

- The `api` setting accepts only https, or http on this computer.
- The API key is read once, kept in memory, and dropped when the tracker refuses it.
- Loads time out after 30 seconds, popup requests queue, and failed refreshes show an error.
- Teams, projects and labels load page by page, and updates of more than 50 issues go in chunks.
- Start validates the branch name, reports unreadable Herdr settings, and marks the issue description as untrusted.
- Copying as Markdown escapes brackets and comment authors' names.
- Cached lists are versioned, and a corrupt cache is ignored.
- Code split into a store, request router, key router and popup openers, with named constants and enums.
- Method chains take one call per line, enforced by the linter.
- Icons come from explicit tables, and option lists are records instead of pairs.
- Headings in a description or comment are drawn larger, by level.

## 2026-11-24

### Added

- Rows show the issue's merge requests, with a card on hover (title, repository, changes, reviewers).
- Rows show the issue's cycle, with a card on hover and a picker to move the issue.

### Changed

- Tighter status icon and merge request, cycle and estimate boxes.
- A started space takes its issue's name.

### Fixed

- Clicking a row's cycle opens the cycle's page.

## 2026-11-22

### Added

- Issues panel: your issues by status in two views (current cycle, all issues). Change status, priority,
  assignee, estimate and cycle from a row, its menu or the keyboard, or drag a row to another status.
- Start work on an issue: a git worktree on its branch, a new space, and your agent briefed with the issue.
- Copy issues as IDs, links, Markdown or a prompt.
- Example layout with the panel, and a start prompt to replace.
- README.
