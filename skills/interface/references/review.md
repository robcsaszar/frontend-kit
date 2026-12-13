# Reviewing an interface

Load this file when asked to review, audit, critique, score or check an interface or a change to one. It gives one procedure per review type, a shared severity scale, a fixed report format for each, and how to save a snapshot so the next review can say what changed.

Contents: choosing the review; steps shared by every review; severity scale; settling clashes between rules; quick code review; technical audit; usability review; scored review; walk-throughs as provisional user types; demanding-bar critique; automated scan; snapshots; done when.

## Choosing the review

| The request | Run |
|---|---|
| Check this diff, PR or component before merge | Quick code review |
| Audit accessibility, performance, responsiveness or theming | Technical audit |
| Is this easy to use, why do people get stuck | Usability review |
| Score this, how good is it, track it over time | Scored review |
| How would different people experience this | Walk-throughs |
| Is this ready to ship, what is wrong with this design | Demanding-bar critique |

When the request names no type, run the usability review for a screen or flow and the quick code review for a diff, and say which you chose. When the person asks for several, run them in the table's order and merge the findings into one list, so the same defect is not reported twice.

## Steps shared by every review

1. Resolve the target to a file path and, if it runs, a route. Prefer the file path in the report, because a dev-server URL stops meaning anything once the server stops.
2. Look for an earlier snapshot of the same target (see the snapshot section) and read it before forming any view.
3. Decide the register as SKILL.md Step 2 describes, and state it. The register changes which thresholds apply.
4. Read the project design context file if one exists. Its tokens, principles and stated users are the standard you review against; a finding that contradicts them must say so.
5. Gather evidence with the procedures covered in references/inspect.md. Each finding must point to something you observed: a measured value, a screenshot region, a step count, a file and line.
6. Mark what you could not check. A review that hides its gaps reads as a pass.
7. If you started a server or opened browser tabs for the review, stop them before you report.

Do not claim that a fix will improve a measure you have not measured. Say what you expect and how to measure it.

State each failure plainly. Criticize the work, never the author, and do not soften a verdict to please the requester. Keep the author's context out of the verdict: if the only defense of a screen is "that is because...", the screen needs that explanation, and that is the finding.

## Severity scale

Rate each finding by its effect on the people who use the interface. Use this test in order and stop at the first level that fits.

| Level | Meaning | Test |
|---|---|---|
| S1 blocker | Someone in the target group cannot complete the task, loses work or money, or is locked out | Is there any path for this person to finish? If no, S1. Keyboard traps, required text below 3:1, a submit that silently does nothing, data lost on error. |
| S2 major | The task can be completed, but many people would fail the first attempt, need a workaround, or contact support; or a stated accessibility threshold fails on the core path | Would a typical person abandon or ask for help? If yes, S2. |
| S3 minor | The task completes with a visible delay, hesitation or wrong first click, and the way forward is obvious | Does it cost time but not the outcome? If yes, S3. |
| S4 cosmetic | No effect on completion or time; an inconsistency visible on close inspection | Would anyone notice without looking for it? If no, S4. |

Adjust by frequency and persistence: an S3 issue that hits every use of a daily action rises to S2; an S2 issue on a screen seen once per account, with a clear recovery, may drop to S3. Record the reason when you adjust. When torn between two levels on the core path, take the higher one, because under-rating a core-path defect costs more than over-rating it.

Disagreement about taste with no observable effect is not a finding. Leave it out or put it under "questions for the person".

## Settling clashes between rules

When two rules or findings pull opposite ways (confirm against undo, simple against powerful, shortcut against explanation), settle it in this order and record the answer:

1. How often is the task done? Daily tasks lose friction and gain shortcuts; rare ones gain guidance.
2. How well does the person know the domain? Experts get density and keyboard paths; newcomers get labels and defaults.
3. Can the action be undone? If yes, act and offer undo; if no, confirm and name the consequence.
4. How bad is a mistake? Money, data loss and legal effect outrank speed.

The first question whose answer differs between the two options decides. If none differs, keep the option with fewer steps and say the call was close.

## Quick code review

Use this for a diff or a single component. You are looking for defects a reader can confirm in the code, plus anything the change makes worse.

1. Read the diff, then the full files it touches, then any shared component or token it should have used.
2. Run the code searches from the inspection procedures over the changed files.
3. Check the change against every row of the floor table in SKILL.md Step 4, then against this list, in this order, because earlier items break at scale and later ones are local:
   - Structure: a new component that duplicates an existing one; z-index outside the layer scale; fixed widths on text containers; `100vh` heights.
   - States: loading, empty and error states exist for new data; hover is gated as covered in references/states.md.
   - Accessibility: `div` or `span` elements with click handlers; accessible names on icon-only controls.
   - Motion: only `transform` and `opacity` animate; nothing animates `width`, `height`, `padding` or `margin`; any other property covers a small area and its frames were checked in the browser, as covered in references/motion.md; durations inside the register's range.
   - Text and content: copy follows the project's terms; no placeholder names or invented figures; numbers that change in place use tabular figures.
4. If a browser is available, render the changed screen at the widths in references/inspect.md and force the new states. Otherwise list what is unverified.
5. Check each suggested fix against the same list, so the fix introduces nothing the list forbids.

Report format:

```
## Code review: <target>
Register: <product|showcase> (<how decided>)
| Severity | Location | Before | After | Why |
|---|---|---|---|---|
| S2 | Button.css:14 | transition: all 300ms ease-in | transition: background-color 150ms ease-out | all animates layout properties; ease-in delays the visible response |
Unverified: <items, each with the check that settles it>
```

The Why column states the failure the change causes, in one clause. A Why that restates the After column is empty.

## Technical audit

Use this for accessibility, performance, responsiveness and theming. It reports and does not fix. Each check is pass, fail or unverified, with the measured value.

Accessibility checks:
- The contrast, focus, narrow-width and meaning rows of the floor in SKILL.md, measured in every shipped theme.
- Keyboard walk with the nine conditions covered in references/inspect.md.
- Semantics: landmarks present, one `h1` and no skipped heading levels, accessible name contains the visible label, decorative images have empty alt.
- Status messages and async results announced through a live region.
- 200% zoom and the text-spacing override cause no loss.
- Nothing flashes more than three times a second.

Performance checks: the budgets and measurement steps covered in references/build.md (load, interaction, layout shift, font bytes, image sizing, frame time during animation).

Responsiveness checks:
- The target-size, narrow-width and text-size rows of the floor, at every tested width.
- No content touching the screen edge at 320; controls clear of safe areas on a notched phone in both orientations.
- No core function hidden at small widths.

Theming checks:
- Components use tokens; count hard-coded colors outside token files.
- Every surface checked in each theme the project ships; no flash of the wrong theme on load.
- If the project has no dark theme, do not report its absence; report hard-coded values that would block adding one.

Report format:

```
## Technical audit: <target>
Widths tested: <list>  Themes: <list>  Browser: <yes|no>
| Area | Check | Value | Threshold | Result |
|---|---|---|---|---|
Issues by severity:
S1 ... (location, evidence, fix direction)
Patterns: <defects that repeat across components, with count>
Unverified: <items>
```

## Usability review

Use this to find where people get stuck on a task.

1. Pick one concrete task the screen exists for, stated as a goal ("change the billing email"). If several tasks matter, review them one at a time.
2. Perform it in the browser as someone who has never seen the product, starting from where such a person starts. Write down every hesitation as it happens.
3. Before each step, write what you expect the control to do; a gap between that and what happened is a finding about the interface's model. At the first step, also ask whether the person would know the feature exists and that this route reaches it, apart from whether they can operate the control. Then answer two questions. Could I tell what to do: which control, what it would do, how to operate it? Could I tell what happened: did something visibly change, does the change mean what I wanted, do I know I am done?
4. After the task, check these conditions across the flow:
   - Every action is acknowledged within 100 ms; any wait past 300 ms shows an indicator.
   - Labels use the person's words, and one concept has one name (search the copy for synonyms).
   - Cancel, back and Escape work at every step; reversible actions offer undo; irreversible ones confirm and name the consequence.
   - Likely errors are prevented by input types, constraints and safe defaults; errors that do occur name the cause and the repair, keep the input, and move focus to the first problem.
   - The person never has to remember something from an earlier screen to complete a later one.
   - The same action looks the same and sits in the same place on every screen.
   - Nothing makes a reviewer stop and wonder what an element is or does.
5. Run the manipulation checks: cancelling costs about the same effort as signing up; the total price appears before the last step; no paid extras or data-sharing options are preselected; declining is worded neutrally and weighted equally; urgency and scarcity claims are real; buttons do what their labels say; no option is phrased as a double negative; the visual weight of the choices does not steer people against their interest; the person would not feel tricked if they saw the whole picture. Any failure is at least S2.
6. Rate each finding with the severity scale.

Report format:

```
## Usability review: <target>
Task: <goal>  Starting point: <route>  Register: <...>
| Step | Expected | What happened | Finding | Severity |
|---|---|---|---|---|
Counts: S1 n, S2 n, S3 n, S4 n
Top issues (S1-S2): <finding, location, evidence, fix direction>
Quick wins: <low effort, S2-S3 impact>
Unverified: <items>
```

## Scored review

Use this when the person wants a number, or wants to track quality over time. Score eight dimensions from 0 to 4, grouped by how you inspect them.

Inspected on a still screen (screenshot, markup, accessibility tree):
1. Orientation. A person arriving cold from a deep link can tell what product this is, which page they are on, where it sits, and what they can do here. Check: page title matches the link that led there; current navigation item is marked; purpose is visible without scrolling at 375 px; content that can be public shows before sign-in is demanded.
2. Emphasis. The first glance lands on the element that serves the screen's purpose. Check: one filled primary action per view; the blur test separates the top two levels; nothing competes with the primary at the same weight.
3. Wording. Labels name outcomes in the person's language. Check: no internal codes or system terms; dismiss buttons say what dismissing does; one term per concept across the screens reviewed.

Inspected by acting (walking the task):
4. Response. Every action shows that it registered and what resulted. Check: pressed state within 100 ms; indicator by 300 ms; saving and saved states visible; success names the result.
5. Prevention. The design makes the wrong action hard. Check: input types and constraints match the data; defaults are the safe choice; consequences are shown before irreversible actions; destructive controls are separated from routine ones.
6. Recovery. A person who goes wrong can get back. Check: cancel, back and Escape; undo for reversible actions; errors give cause and fix; input survives an error; focus moves to the problem.

Inspected across screens and repeat use:
7. Consistency. Same action, same look, same place, same result. Check: compare the primary action's position and label across screens; component vocabulary is the project's; platform conventions are kept.
8. Repeat effort. Work gets cheaper with use. Check: information is shown where it is needed instead of recalled; context survives moving between steps; actions done many times a day take one step; shortcuts or bulk actions exist where the register calls for them; help, where needed, sits beside the control.

Score each dimension:

| Score | Meaning |
|---|---|
| 0 | An S1 finding in this dimension on the core path |
| 1 | One or more S2 findings on the core path |
| 2 | S2 findings only off the core path, or three or more S3 findings |
| 3 | One or two S3 findings, or only S4 findings |
| 4 | Every check run and passed, with evidence recorded for each |

A dimension with any unverified check scores at most 3 and is marked unverified, because a 4 claims that everything was checked.

Total out of 32. Bands: 28 to 32 strong; 22 to 27 sound with friction; 15 to 21 workable with major problems; 8 to 14 poor; 0 to 7 failing. First reviews of real interfaces usually land between 16 and 25; a total above 28 needs evidence behind every 4.

Report format:

```
## Scored review: <target>  Total: <n>/32 (<band>)  Previous: <n or none>
| # | Dimension | Score | Evidence |
|---|---|---|---|
Findings by severity: <S1 to S4, each with location and fix direction>
Changed since last review: <see snapshots>
```

## Walk-throughs as provisional user types

Use this to see one flow through several sets of constraints. These types are provisional. They describe behavior to test and carry no research about real users.

- Repeat operator. Uses the product many times a day and knows the domain. Skips text, expects keyboard access and bulk actions, and wants the core task in under 60 seconds. Red flags: forced tours, confirmations on reversible actions, no shortcuts, modals that Escape does not close.
- Cold arrival. Arrives from a link with no context and reads labels literally. Needs to know the first action within 10 seconds. Red flags: unlabeled icons, jargon, no visible confirmation of success, an empty screen with no next step.
- Keyboard and screen-reader user. Has no pointer and hears names instead of seeing layout. Red flags: anything the keyboard walk fails, missing names, state changes that are not announced, meaning carried by color alone, content lost at 200% text, time limits.
- Interrupted phone user. Uses one hand at 375 px on a slow connection and leaves mid-task. Red flags: targets below the floor in SKILL.md, primary actions out of thumb reach at the top of the screen, state lost on reload or return, heavy assets on the first view, no autofill.
- Boundary tester. Brings extreme data and misuse. Red flags: layouts broken by a 100-character name, zero items or 1,000 items; double submission; two tabs editing the same record; silent failures; technical error text shown to the person.

Choose two or three by surface. Forms, checkout, sign-up, onboarding and landing pages: cold arrival, interrupted phone user, boundary tester. Dashboards, admin screens and data tools: repeat operator, keyboard and screen-reader user. If the project design context describes its users, add one or two types derived from it, with each line labeled known or assumed. Never invent facts about the real audience.

To walk a flow as a type: set up its constraints (viewport, network throttle, keyboard only, extreme data), perform the main task step by step, and at each step record what that type would try, what happened, and whether a constraint failed. Each red flag names the element and gets a severity.

Report format: one table per type with columns Step, Tried, Happened, Red flag, Severity; then a merged list of findings that appeared for more than one type, since those come first.

## Demanding-bar critique

Use this to decide whether something is ready for the people who will use it. Apply the full bar only to work real users will meet. For a labeled prototype, judge only whether it answers the one question it was built for.

1. Precondition. Review a running build at the target viewport with realistic data volume. If nothing runs, the verdict is "nothing to review" and you stop.
2. First-use pass. Read no explanation first. Start where a new person would actually start and operate it as they would. Record each hesitation, the time, and the step count to first real value. Ask what this is and where you would click first; if the first click is not the intended control, record it (S3, or S2 on the core path).
3. Promise. State what it is for in one sentence. If that needs "and also", record a focus defect first. Check that the headline states the plain claim, not a slogan that fits any product. Then test every claim the product makes about itself, literally.
4. First glance. On each screen, check that the eye lands on the one element serving the screen's intent (blur test, one primary per view). Two competing elements, or a first glance on chrome, fails.
5. Element census. List every visible or pressable element and the intent it serves. For each, ask what breaks if it is removed. If nothing breaks, put it on the cut list; if only an edge case breaks, consider solving that case elsewhere. For a change under review, name what it retires; an addition that retires nothing and serves no new need goes on the cut list.
6. Steps to value. Count every press, input, page change, choice and pause between arrival and the first useful result, and record the count and each step; a step moved elsewhere without being deleted, defaulted, postponed or merged still counts, as covered in references/states.md.
7. Explanations. List every tooltip, tour, coach mark and help link; each one marks a control that needs explaining and so is a defect to fix by redesigning the control, except a one-sentence explanation shown before a permission or consent prompt, as covered in references/states.md.
8. Settings. For each option, ask whether about 95% of people would choose the same value; if so it should be the behavior and the setting is on the cut list, while settings where contexts truly differ (language, time zone, accessibility) earn their place, as covered in references/states.md. For anything moved behind disclosure, ask whether the person can finish the main task without ever meeting it: if so, the need is removed; if they must open it, it is only hidden, and burying it does not count as simplifying.
9. Bad moments. Walk cold start, empty, loading, offline, error, partial failure and long content. A wait of about 2 seconds with nothing useful on screen is a defect. Each error message must cover three things: the event, whether the person's data is safe, and the next action. Work must never be lost.
10. Whole journey. Walk it as one, from discovery through sign-up, first use, paying, plan changes, support and leaving, listing each touchpoint and whether it was designed or left to a default. Open the screens nobody demonstrates: error pages, 404, settings, account, emails, receipts, failed-payment notices, cancellation, export. Money surfaces state amount, date and reason in plain words. Leaving offers at most one counteroffer, keeps export, and says what is deleted and when. The weakest touchpoint sets the grade for the whole journey.

Readiness rows, each pass or fail:
- The purpose fits one sentence.
- Core value is reached in about three steps.
- The first-use pass was completed.
- The review ran on a working build at the target viewport.
- Something was cut or simplified in this round.
- Empty, error and edge states meet the same standard as the main screen.
- You would accept using it daily for the task it claims.

All rows pass: ready. Any row fails: not ready, with the ranked fix list. There is no middle verdict.

Each fix item states what is wrong, where (screen, element, step), why it fails the person, and the direction of the fix. Test: could someone start the work without asking a question? "Onboarding is confusing" fails that test. "The second setup page asks for a card number before the person has seen a single result; ask for the card when they first save a report" passes.

Report format:

```
## Critique: <target>  Verdict: <ready|not ready|nothing to review>
Purpose: <one sentence>
Promise kept: <yes/no, with evidence from the first-use pass>
Steps to value: <n> (<list>)
Readiness rows: <7 rows, pass/fail>
Cut list: <elements and why>
Fix list (ranked): <what, where, why, direction, severity>
Journey: <touchpoints walked, any left undesigned>
Weakest screen: <screen, defect, fix>
Next review: <what must be demonstrable>
```

## Automated scan

Run the text scan before reading the code and again after any fix, because it searches every file the same way each time and a second run shows exactly which findings a change removed or added. It reads source text only. It does not render pages, so layout, computed contrast, focus order and overflow still need the browser checks in `references/inspect.md`.

```bash
node <skill directory>/scripts/scan.mjs <file-or-directory>...     # JSON on stdout
node <skill directory>/scripts/scan.mjs --text <path>              # short list for reading
node <skill directory>/scripts/scan.mjs --list --text              # the checks and the floor each maps to
node <skill directory>/scripts/scan.mjs contrast "<fg>" "<bg>"     # exact WCAG ratio for two colors
```

`<skill directory>` is the directory `SKILL.md` was loaded from. Exit code 0 means no findings, 1 means findings, 2 means a usage or file error. It needs Node 20 or later and no packages; when Node is missing, say so under Unverified and do the same searches with the grep rows in `references/inspect.md`.

- Each finding has `check`, `file`, `line`, `excerpt`, `message` and `confidence`. Treat `certain` as a defect to fix or report. Treat `likely` as a place to look: open the line, decide, and say in the report which ones you dismissed and why. The scan cannot see inheritance or which animation is an entrance, so `contrast-pair`, `ease-in-motion`, `hover-outside-media` and `raw-color` produce false alarms.
- A clean scan proves only that these text patterns are absent. Never report a floor as met from the scan alone; label scan results `read`, not `measured`.
- In the report, give the finding count before and after, and list the checks that still fire.

## Snapshots

Every review writes a snapshot so the next one can report progress.

1. Make the target slug: take the route if the target runs (else the file path without extension), lowercase it, replace each run of characters outside `a-z0-9` with `-`, and trim leading and trailing `-`. The root route `/` becomes `home`. `/settings/billing` becomes `settings-billing`.
2. Before reviewing, list `.interface/reviews/<target-slug>/` in the project. If it holds earlier files, read the most recent one whose date is before today.
3. After reviewing, write `.interface/reviews/<target-slug>/<YYYY-MM-DD>.md`, using today's date. If that file already exists, add `-2`, `-3` and so on before `.md`.
4. Start the file with a short header: target, review type, date, register, total score if scored, and counts per severity. Then paste the report.
5. Compare with the earlier file. A finding is the same when it names the same element and the same check. Report, in this order: fixed since last time, still open (with how many reviews it has been open), new, and the score change if both were scored. Also list error classes that recur across reviews.
6. Tell the person the path you wrote. Do not commit it unless asked.

## Done when

- The review type is stated, and the register with how it was decided.
- Every finding has a location, evidence with its label, a severity from S1 to S4, and a fix direction.
- Unverified items are listed with the check that would settle each.
- The report follows the format for its type.
- A snapshot was written to `.interface/reviews/<target-slug>/<YYYY-MM-DD>.md`, and the comparison with the previous one is in the report, or the report says there was none.
- Any server or tab you started has been stopped.
