# Interaction options

Load this file with `references/variants.md` when the picked element starts work or reports a result (a save, send, toggle, like, copy, delete), or when an option's primary axis is interaction and feedback. It holds the rulings and numbers those options follow. A rule here holds for every option of such an element, whatever its primary axis, unless the rule names the interaction axis.

## The four parts

For an option whose primary axis is interaction and feedback, write each part in a phrase before coding.

1. Trigger. The control is visible, its label names the outcome ("Save name"), and its current state can be read without hovering. A gesture, long press or hover may start the action only as a shortcut to a visible control.
2. Rules. Name the first response, what the person may do mid-way (cancel), limits and defaults, the failure behavior and the end state. Ignore repeat presses while the action is in flight. For a toggle flipped quickly, send only the last value, about 500 ms after the last flip.
   For work that repeats on its own (polling, sync, auto-save), show that it is running, give a control to stop or slow it, and after three failed cycles in a row stop retrying and show the failure.
3. Feedback. Follow Waiting, Announcing and Placement below.
4. Repeat use. On an action a person repeats many times a day, add no celebration, no extra step and no animation over 300 ms.

Check: the option's line names the trigger, the feedback and the failure behavior.

## Waiting

- Show no visible sign of waiting (spinner, pending label, dimmed control) before about 300 ms, because a fast result with a spinner flashes on screen. Check: the indicator is shown by a timer or a `transition-delay` of about 300 ms, not at the press.
- Once shown, keep the indicator at least 500 ms, so it does not flash off. Check: the code that hides it waits until 500 ms after it appeared.
- Over 1 s, show a skeleton in the final layout's shape. Over about 5 s with measurable progress, show a determinate bar. Over 10 s, add status text and let the person leave and come back.

With a browser tool, throttle the network, repeat the action on each option, and record when the indicator appears and how long it stays.

## Announcing

Send success and failure to a live region that is in the DOM before the message is set, because screen readers skip a region inserted with its text already in it. Use `role="status"` for success and `role="alert"` for failure, or the project's existing pattern. Check: the region renders outside any condition, and only its text changes.

## Placement

Put feedback on the element the person touched. Use a separate toast or banner only when the result concerns something outside the element. Options may differ in placement; none may drop the visible feedback or the announcement. Check: for each option, name where success and failure appear and which live region announces them.

## Undo and confirmation

- When the action can be reversed, do it at once and offer undo for 5 to 10 s, longer for bulk actions, because a confirmation dialog on a reversible action adds a step for no safety. Check: trigger the action and find the undo control.
- A removal the server can restore counts as reversible: take the item out of view at once, and put it back with a message if the request fails. Check: make the request fail and confirm the item returns with a reason.
- Ask for confirmation only when the action cannot be reversed or is costly. The dialog names the object and the consequence, and its buttons are verbs. Check: the dialog text contains the object's name.

## Done when

- Each option on the interaction axis has its four parts written, and its line names trigger, feedback and failure behavior.
- In every option, the waiting indicator appears after about 300 ms and stays at least 500 ms.
- In every option, success and failure reach a live region that exists before the message is set.
- Every option shows feedback; placement is named per option.
- Reversible actions offer undo; irreversible ones confirm with the object named.
