# States, feedback and error handling

Use this file when building or reviewing anything a person operates: a control, a form, a list, a page that loads data. It covers what each state must show, how to keep people from failing, and how to get them back when they do. Load it before writing a new component and before signing off any feature that real users will touch.

## Contents

- State inventory
- Discoverable controls
- Control states
- Waiting and loading
- Reporting results
- System-started notices
- Empty states
- Search
- Error states
- Offline, saving and sessions
- Forms and validation
- Preventing and recovering from errors
- Overlays and modes
- Limits and edge content
- First run and onboarding
- Memory and attention
- Done when

Wording for every message below is covered in `references/copy.md`. Durations and easing are covered in `references/motion.md`. Target sizes and spacing are covered in `references/layout.md`.

## State inventory

Before writing markup for a component, list the states it can be in and the transitions between them. A typical list: default, hover, focus, pressed, selected, disabled, loading, partial, success, error, empty, at limit, offline, short content, very long content, first run. Typical transitions: default to pressed to loading to success or error, error to retry, success back to default.

- When a component or screen is meant for real users, design every state on the list, because a missing state is the one people meet first when something goes wrong. An experiment or prototype may skip states if it is labeled as one and answers one stated question. Check: force each state in the browser (mock an empty response, throttle the network, toggle offline, return a 500 from a mocked endpoint, force `:hover` and `:focus-visible` in devtools) and take a screenshot of each.
- When the project ships a dark theme, check each forced state in both themes, because error and disabled colors are the ones most often left untuned.

## Discoverable controls

- When an element is interactive, give it at least one cue visible at rest (fill, border, underline, chevron, icon), and give text links two (color plus underline), because people act only on cues they can see. Check: take a grayscale screenshot; every control must still be identifiable, and links must stand out from body text without hue.
- When an element is not interactive, remove every cue that suggests it is: pointer cursor, hover lift, link color, button styling. Check: grep the CSS for `cursor: pointer` and `:hover` transforms, and confirm each selector matches a `button`, `a`, `[role]` or form control; hover each card in the browser.
- When styling is flat, keep a chevron on dropdown triggers and a filled style on the primary action, because a thin outline on a transparent button reads as text. Input boundaries keep the non-text contrast floor in SKILL.md.
- When a control shows only an icon, add a text label, unless the icon is one of close, search, menu, back or more, or the control sits in a dense toolbar. Every icon-only control needs an accessible name and a tooltip that appears on hover and on keyboard focus. Ambiguous icons (gear, bell, pencil, heart, share, trash) always get text, because they have more than one common reading and tooltips do not exist on touch. Check: cover the labels in a screenshot and ask whether each remaining icon has one meaning.
- When an action is revealed on hover, use the pattern only for secondary actions, reveal it on keyboard focus too, and keep it always visible on devices without hover, because touch and keyboard users never trigger hover. Check: the reveal rule appears under both `:hover` and `:focus-within`, and a `@media (hover: none)` rule shows it permanently; emulate a touch device and look.
- When an action is reachable by right-click or a keyboard shortcut, treat that route as an accelerator and also provide a visible control, because hidden routes are found by few people. Show shortcut keys next to menu items. Check: list every context-menu and shortcut handler in the code and find the visible control that does the same thing. Gestures are covered in `references/layout.md`.
- When the same state can be changed from several places (a toggle in a header and in settings), keep one source of truth and make every place show the current value, because controls that disagree make people doubt both. Check: change it in one place and confirm the other updates without a reload.
- When one control repeats per item (Delete on each row), give each an accessible name that includes the item ("Delete Q3 report"), and group the parts of one item so a screen reader announces them as a unit. Check: list the names in the accessibility tree; none repeat.

## Control states

- When styling hover, wrap hover rules in `@media (hover: hover) and (pointer: fine)`, because touch browsers apply hover on tap and leave it stuck. Check: grep for `:hover` rules outside such a media block. What hover may change and how it moves is covered in `references/motion.md`.
- When styling focus, use `:focus-visible` with a ring 2 to 3 px wide, offset about 2 px, and the same ring on every control, because keyboard users navigate by it. The ring meets the non-text contrast floor. Check: grep for `outline: none` and `outline: 0` and confirm a replacement ring in the same rule.
- When a control is pressed, change it visibly within 100 ms (darker fill, slight scale), because a press with no response gets pressed again. Check: click and read the computed style during `:active`.
- When a control cannot be used because of a hard precondition (missing permission, a dependency not set up), disable it and put the reason in visible text next to it, because a disabled control cannot explain itself and is skipped by keyboard focus. For everything else, leave the control enabled and explain on activation. Check: for every `disabled` or `aria-disabled` in the code, find the adjacent reason text.
- When an item is selected or current, mark it with weight, a check mark or an indicator bar in addition to color, and expose it with `aria-selected`, `aria-pressed`, `aria-checked` or `aria-current`. The state change itself needs 3:1 against the unselected look. Check: read the attribute in the accessibility tree.
- When a switch changes a setting, apply the new state at once, use `role="switch"` with `aria-checked` and Space to toggle, revert with a message if the server rejects it, and debounce rapid flips (about 500 ms) so the server receives the last value alone, because a switch promises an immediate effect and one final value. Confirm only a destructive "off". Check: flip it five times quickly with the network panel open; one request goes out.
- When a control changes its value (select, tab, radio), do not navigate, submit or open anything on that change alone; pair it with an explicit button, because a surprise jump loses the person's place. Check: change each select and confirm the page stays put.
- When a control starts work, set `aria-busy="true"` and ignore further activations in the handler at once, because a double click must not send two requests. Hold back every visible sign of waiting (spinner, changed label, dimming) until the 300 ms mark in the table below, then keep it for at least 500 ms; the pressed state is the only instant response. A label that flips to a pending word and back within 100 ms reads as a glitch. Keep the control's width fixed through the change. Check: double-click with the network panel open.

## Waiting and loading

Use this ladder for every wait. It applies to both product and showcase pages.

| Time since the press | What the person sees |
|---|---|
| 0-100 ms | Pressed state on the control |
| From about 300 ms, if not done | An indicator; once shown, keep it at least 500 ms so it does not flash |
| Expected over 1 s, content coming | Skeleton in the shape of the final layout |
| Over about 5 s, progress measurable | Determinate progress bar with percent or step count |
| Over 10 s | Status text saying what is happening; the person can leave and come back |
| Over 30 s | Run in the background and notify on completion |

- When content is cached, skip the skeleton and render the cache, because a skeleton over known content is a regression. Check: load the page twice and confirm the second load shows no skeleton.
- When drawing a skeleton, match the final layout's boxes so nothing moves when content arrives, pulse opacity gently (about 0.3 to 0.6 over a 1.5 s loop), and crossfade to content over about 200 ms. Check: layout shift during load is under 0.1 in the performance panel; overlay the skeleton and loaded screenshots.
- When the duration is unknown, use a spinner plus status text that changes as stages complete ("Uploading", "Processing"), because a still spinner after 10 s looks frozen. Check: throttle the network and watch the text change.
- When showing a progress bar, report real progress only, never move it backward (pause instead), hold the last stretch until the server confirms, offer cancel for long jobs, and on failure stop at the reached position with a retry, because a bar that lies or reverses teaches people to ignore it. Check: kill the network mid-job and look.
- When an update is optimistic (shown before the server confirms), allow it only for reversible, low-stakes actions that rarely fail (like, star, reorder, toggle), and on failure roll the change back visibly with a message. Payments, permanent deletion, sending and multi-step work show success only after the server confirms, because a false success there costs money or data. A removal the server can restore counts as reversible: take the item out of view at once, offer undo, and put it back with a message if the request fails; waiting for the server before removing it makes the control feel dead. Check: block the request in devtools and confirm the rollback and message appear.
- When a wait passes 30 s, announce progress to assistive technology through a polite live region at sensible intervals, because a silent screen reader during a long wait sounds like a crash. Check: screen reader pass with a throttled network.

## Reporting results

- When an event completes, pick the weakest feedback that still gets noticed, because loud feedback on routine events trains people to ignore it when it matters. Ambient events (autosave, sync) get a small status indicator. Routine events (toggle, select) get a state change on the element itself. Medium events (save, send) get an inline label or a toast for a few seconds. Major events (purchase, delete) get a clear message with undo where possible. Critical events (failure, irreversible result) get a message that stays until acknowledged. Check: list every event in the feature with its tier; flag any routine event that opens a dialog, plays a sound or is announced through more than one channel.
- When the change happens where the person is looking, animate or update that element instead of adding a toast; use toasts for events the person may want to reverse or might not have seen. Merge repeats ("4 files uploaded"), show at most about 3 at once, and queue the rest. Check: trigger the event ten times quickly and count the toasts.
- When showing a toast, keep one position, never cover the primary action, keep success and info toasts up 4 to 8 s, keep undo toasts up 5 to 10 s (longer for bulk actions), keep errors until dismissed, pause the timer on hover and focus, honor an undo clicked during the fade, and never move focus into the toast, because a toast that vanishes early or moves is missed, and an undo that expires early loses work. Use a polite live region for info and `role="alert"` for errors. Check: read the timeout values in code; hover a toast and confirm it stays.
- When success is reported, report it only after the work completed end to end, because an early success hides a failure until the work is needed; for partial success, list what worked and what failed. Check: make one item of a batch fail in a mock and read the message.
- When adding sound or vibration, treat it as an extra on top of a visual change, off by default except for alerts the person asked for, mutable, and absent on actions repeated more than about ten times a minute, because sound alone fails muted devices and deaf users. Check: mute the device and confirm nothing is lost.

## System-started notices

- When the system may interrupt (a reminder, a warning, a nudge), do it only when the person can act on it now, because an interruption with nothing to do is noise.
- When a warning depends on a threshold (session expiry, quota, low balance), set it early enough to act on, and escalate in steps (quiet indicator, inline notice, blocking dialog only for loss or lockout), because a first warning that blocks teaches people to dismiss.
- When a notice repeats or is ignored, back off instead of repeating it at the same weight, and give a way to mute it or set quiet hours.
- When the system repeats work in a loop (polling, auto-refresh, sync), show its status, let the person pause or stop it, keep the frequency no higher than the data changes, and after repeated failures stop and say so instead of retrying forever. Check: block the endpoint and watch the retries.

## Empty states

- When a region can be empty, design the empty version for its kind, because each kind needs a different next action: first use (show a filled-in example, offer sample or import), cleared by the person (confirm it worked), no results (offer to change the query or clear filters), no permission (say who can grant it), and load failure (that is an error state, with retry). Each says what will live here and offers one next action. Check: the code has a branch for each kind that can occur; mock each and screenshot it. Zero counts in labels are covered in `references/copy.md`.

## Search

- When the field is focused and empty, offer recent searches (removable) and a few suggestions; once the person types, show matching suggestions debounced about 150 to 300 ms, and keep the typed text and the results in step.
- When results load, keep the query in the field, show the result count, and keep the previous results visible until new ones arrive. For no results, follow the empty-state rule and offer a corrected query or a wider scope.

## Error states

- When something fails, put the retry or alternative route in the message as a working control, and keep everything the person entered. Check: force each failure and confirm a working control is present in every error screenshot.
- When a system-wide failure occurs, say when it should recover if that is known, and keep the rest of the interface usable, because one failing component must not blank the page. Check: make one widget's request fail and confirm the others still render.
- When mapping server responses, give each status its own behavior: 400 shows field errors, 401 sends to sign-in and back to the same place afterwards (show public content from a deep link first and ask for sign-in only when the action needs it), 403 explains the missing permission and who can grant it, 404 offers search or a way up, 429 says when to try again, 500 offers retry and a support route, because one generic message hides which of these the person can fix. Check: mock each status and screenshot the result.

## Offline, saving and sessions

- When the connection drops, show a persistent connection indicator, queue actions with "will send when online", keep input locally, and show per-item sync status (synced, syncing, conflict), because a lost action or lost input is worse than a slow one. Check: toggle offline in devtools, act, go back online, and confirm the queue drains.
- When two versions conflict, let the person choose a version or keep both, because silent overwrites destroy work. Check: edit the same record in two tabs and save both.
- When a session can time out, warn at least 20 s before expiry, let the person extend it, and restore unsaved work after expiry or a crash, because an unannounced timeout throws work away. Check: shorten the timeout in a test build and wait.
- When deciding where state lives, pick a lifetime per item: ephemeral (hover, open or closed), session (form progress, scroll position), persistent (preferences) or synced across devices (read status), because state that resets too early loses work and state that sticks too long surprises people. Filters and tabs that change the view belong in the URL. Check: reload and use back; each item survives or resets as its lifetime says.

## Forms and validation

Wording for labels, placeholders and helper text is covered in `references/copy.md`.

- When marking required and optional fields, mark the smaller set, because marking the larger set adds noise to most fields. If most fields are required, label the optional ones in words ("optional"). Never use an asterisk without a legend. Check: count marked fields against unmarked ones.
- When picking an input, choose the type that constrains the data: `inputmode="numeric"` for codes, `inputmode="decimal"` for amounts, a date picker or month-name format for dates, radios for a few visible options, a select for a fixed list, autocomplete once a list passes about 200 options, because the right type opens the matching mobile keyboard and blocks invalid data. Check: open the form in a phone emulator and confirm each field brings up the matching keyboard.
- When an option cannot be chosen, make it unselectable up front (past dates, conflicting options) and disable or hide controls that depend on a parent choice, saying why, because preventing the error beats explaining it.
- When fields hold personal data, set `autocomplete` tokens (`name`, `email`, `street-address`, `postal-code`, `one-time-code`, `current-password`, `new-password`), turn off autocapitalize and autocorrect on usernames, emails and codes, set `enterkeyhint` to the intent (next, done, go, search, send), and make Return move to the next field until the last one, because mobile keyboards depend on these hints. Check: grep inputs for missing `autocomplete`; fill the form on a phone using only autofill and the keyboard.
- When the on-screen keyboard opens, keep the focused field and the submit button in view, because the visual viewport shrinks and a hidden submit button stalls the form. Check: focus the last field in a phone emulator and screenshot.
- When accepting data, accept flexible formats and normalize them in code (phone numbers with or without spaces, 7 to 15 digits), allow paste in every field, confirmation fields too, do not require a postal code everywhere (many countries have none), use one full-name field or "given name" and "family name", and allow names over 50 characters, because strict formats reject valid data from other countries. Store dates as ISO 8601 and phone numbers in E.164, and display them in the person's locale. Check: paste a formatted phone number and a 60-character name.
- When validating, check format when focus leaves a field, and check cross-field and server rules on submit, because errors that appear mid-typing interrupt people who are not finished. Validate live (debounced about 300 ms) only for availability checks, strength meters and character counters. Never show an error on a field the person has not finished once. Once an error is showing, re-check on every input so it clears the moment it is fixed. Check: type a partial email, confirm no error while typing, tab away, confirm the error, fix it, confirm it clears on the keystroke that fixes it.
- When the person submits, keep the submit button enabled. On submit, show every error at once, keep every value, and move focus to the first invalid field, because a disabled submit cannot say what is missing. Check: submit with three invalid fields and confirm focus lands on the first and all values remain.
- When a submit is in flight, ignore repeat activations and show the pending label on the button from the 300 ms mark; if the network takes more than about 15 s, offer retry with the data intact, because a person facing a wait with no end reloads the page and loses the form. Check: double-click submit with the network throttled; one request goes out.
- When a form is long or valuable, save a local draft about every 30 s and warn before leaving with unsaved changes, only when there are changes. Past about 20 fields, split into steps labeled "Step 2 of 4: Shipping", validate each step on its own, and keep progress across interruptions, because long forms take long enough to be interrupted. Check: fill half, reload, and confirm the draft returns.
- When setting defaults, pre-fill the safest or most common value, and never pre-select paid add-ons, marketing opt-in or data sharing. Check: load the form fresh and list every pre-checked box.
- When creating a password, show the rules up front, meter strength live, offer show and hide, and skip forced complexity piles and periodic rotation, because people respond with weaker secrets. Check: the rules are visible before typing.

## Preventing and recovering from errors

- When diagnosing a recurring error, classify it first, because the two kinds need opposite fixes. A slip is the right intent carried out wrongly (misclick, forgotten step, wrong mode, habit); fix it with separated, distinct, undoable actions. A mistake is the wrong intent from a wrong understanding; fix it with better information at the decision point. Check: write the class next to each logged error before proposing a fix.
- When a destructive control sits near routine ones, separate it by distance and style and keep it away from the primary button, because adjacent targets cause slips. Check: measure the gap in the screenshot; the destructive control is not the next tab stop after the primary.
- When a decision has consequences the person cannot see, show them at the point of decision (recipient count, who else a shared file affects, links that will break), because people cannot weigh what they cannot see. Detect forgotten steps where possible (the message mentions an attachment but none is attached). Check: the consequence text is visible before the button is pressed.
- When an action can be reversed, do it at once and offer undo in a toast for 5 to 10 s, longer for bulk actions, and delete for real only after the window. Ask for confirmation only when the action cannot be reversed or is costly (bulk deletion, discarding unsaved work, a purchase at its final step); routine confirmations train people to click through the one that matters. Signing out and sending do not need a confirm; a short undo-send delay serves sending. Confirmation wording is covered in `references/copy.md`. For the highest stakes (deleting an account or a project), require typing the object's name. Check: list every dialog in the feature and mark each reversible or not.
- When an action is critical, give it at least three recovery layers from this list: a constraint, a warning, an immediately visible result, undo, and back-end recovery (trash kept about 30 days, version history). Prefer soft delete, because any single layer can fail. Check: name the layers for each critical action.
- When a check is advisory, show it as a warning that lets the person continue; block only on real errors, because a blocking warning stops people who have a valid reason. Prefer a soft length limit with a warning over silent truncation. Check: trigger the warning and confirm submit still works.
- When a number is high-stakes (dose, amount, quantity), lock the unit, offer presets, and flag values far from normal (about 10 times typical) for a second look, because a slipped digit in these fields causes real harm. Check: type a value ten times the usual and look for the flag.
- When reversing an action (cancel, unsubscribe, delete account, export data), make it cost about the same effort as starting it, because asymmetry traps people. Check: count the steps both ways.
- Back-button behavior is covered in `references/layout.md`.

## Overlays and modes

- When reaching for a modal, try inline editing, disclosure or a side panel first; use a modal for a short focused task that should not lose its context, because a modal hides the screen the task came from. Check: name the reason the task cannot be inline.
- When a dropdown or popover is clipped by an `overflow` ancestor, move it to the top layer with the `popover` attribute, or use anchor positioning with a fallback, or render it at the document root with coordinates from `getBoundingClientRect()` recalculated on scroll and resize, because an `overflow` ancestor cuts off positioned children. Check: open it inside a scrolling container near the viewport edge. Flip it to the other side when there is no room, keep it inside the viewport, and cap its height with its own scroll when the list is long.
- When an overlay opens, move focus into it, return focus to the trigger on close, and close it with Escape; after a deleted item or newly loaded content replaces a region, put focus on the next item or the region heading, because focus on a removed element drops to the page top. Check: tab through open, close and delete.
- When a design needs modes, avoid them first. If one is unavoidable, label the current mode visibly at all times, make entry deliberate (never on hover), keep the exit visible, and prefer a momentary mode (held key) or inline editing to a global edit mode, because people act in the wrong mode or leave a mode on by accident. Three modes means rethink; four or more means redesign. Check: screenshot each mode and confirm the label and exit are visible without interaction.

## Limits and edge content

- When content varies, test these values: 0, 1, typical, the maximum minus 1, the maximum, the maximum plus 1; a 100-plus character string; a single character; an unbroken URL; emoji; right-to-left text; CJK text; a 10-digit number; over 1,000 items; a missing optional field, because defects cluster at boundaries and extremes. Check: one screenshot per value in the mock data set.
- Overflowing flex and grid children and truncation are covered in `references/layout.md`. Text expansion under translation is covered in `references/copy.md`.
- When input has a maximum, show a counter as the limit approaches ("23 / 280"), and at the maximum say so in words, because a silent limit looks like a broken field. Check: type to the limit.
- When a list can grow past a few hundred items, paginate or virtualize it, because rendering thousands of rows freezes low-end devices. Check: load 1,000 items and record a performance profile.
- When supporting right-to-left languages, use logical properties (`margin-inline-start`, `padding-inline`, `text-align: start`), and mirror alignment, navigation side, progress direction, back and forward arrows and swipe direction. Do not mirror numbers, phone numbers, clocks, media playback controls, logos or symmetric icons (search, home, settings, play), because partial mirroring makes a layout read backward in places. Check: set `dir="rtl"` on the root and screenshot.
- When handling concurrency, test repeated clicks, a refresh mid-flow and the same page in two tabs; abort requests and clear timers when a view unmounts, because late responses from an abandoned view surface errors in the wrong place. Check: navigate away during a slow request and confirm no error appears later.

## First run and onboarding

- When planning the first run, count everything between arrival and the first useful result (presses, inputs, page changes, choices, pauses), because people drop out at each one. Shorten the path by deleting a step, answering it with a default, postponing it until after the first result, or folding it into a neighbor; moving a step without one of these shortens nothing. Check: write the step count before and after.
- When the screen is empty at minute zero, show a filled-in example of the screen, a single first action, and sample or imported content where possible. Column headers over zero rows with a row of controls above is a failure, because people judge the product by what they see first. Check: screenshot a brand-new account.
- When teaching, teach one to three concepts in context, at the moment they are needed, in the real product, and keep every teaching element skippable and non-blocking, because lessons given before they are needed are forgotten. Use a tour only for complex or domain tools, with 3 to 7 steps on real controls, skippable and replayable from help. Check: count the concepts taught before first value.
- When a hint or tour has been seen or dismissed, store that and never show it again; store it server-side for signed-in people so it holds across devices, and in local storage otherwise. Check: dismiss, sign in on a second browser, and confirm it stays dismissed.
- When a control seems to need an explanation, redesign it first, because people skip explanations and then misuse the control. The exception is a one-sentence explanation before a permission or consent prompt, shown at the moment the feature is first used. Check: list every tooltip, coach mark and help link and give each a reason.
- When requesting a browser permission (camera, location, notifications), ask only when the person triggers the feature, explain the benefit in your own UI first, accept "Not now" without firing the browser prompt, wait at least 3 days before asking again, and keep a working path after denial, because a browser denial is hard for people to reverse. Check: deny the permission and confirm the feature offers an alternative. When the browser will not ask again, show how to re-enable it. Check: deny it and look for the re-enable steps.
- When reducing help for experienced people, track it per feature, remove hints only after repeated successful use, and keep a way to bring help back, because experts lapse and new features make everyone a beginner again. Check: the help toggle exists in settings or the help menu.

## Memory and attention

- When the person needs information to act, keep it on the screen where the decision happens: decode IDs to names, offer recent items, prefill earlier answers. Check: walk the task and note every value you had to remember from a previous screen.
- When a screen offers many options, show the common ones and collapse advanced ones behind disclosure; keep groups to about four fields and treat more than seven visible choices as a reason to group. Check: count visible options per group.
- When counting clicks, accept several steps for navigation when each step is an obvious choice, and cut an action a person repeats many times a day to one step, because the cost of each step multiplies with frequency. Check: name the task frequency next to its step count.
- When an option has a right answer for about 95% of people, make it the behavior instead of a setting; keep settings where contexts truly differ (language, time zone, accessibility), because each setting is a decision handed to the person. Check: count settings before and after.

## Done when

- Every state in the inventory has a screenshot, in both themes if the project ships both.
- Every wait follows the ladder, and no indicator flashes for less than 500 ms.
- Every form submits with invalid data, shows all errors, keeps all values and focuses the first invalid field.
- Every destructive action has undo or a confirmation that names the object and the consequence.
- Hover rules sit inside the hover media query, and nothing works only on hover, by right-click or by shortcut.
- Offline, server error, empty and very long content have each been forced and screenshotted.
- No control is disabled without visible reason text next to it.
