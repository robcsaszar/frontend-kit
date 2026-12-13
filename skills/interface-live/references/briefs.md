# Starting briefs

Load this file when a `request` event has `brief` set. A brief is a starting instruction the person chose from the bar because it would be long to type. It tells you what the options must achieve and how they must differ; the person's `prompt`, when present, narrows it and wins where the two conflict. Planning rules, what every option keeps and the quality check stay in `references/variants.md`.

For every brief: say in the per-option line which part of the brief that option answers, so the person can tell the options apart without reading code.

## `wide`: Explore widely

The person does not know yet what they want and needs to see the range.

- Give every option a different primary axis from the list in `references/variants.md`, starting with structure, then hierarchy, then density, then the remaining axes in the order that suits the element.
- Make each option commit to its axis. A cautious option that moves three things a little is worse here than one that moves one thing a long way, because the person is choosing a direction and will refine afterwards.
- Keep content and behavior fixed, so the differences are in design only.
- Check: no two options share a layout direction and child order, and each one-sentence description would let someone sort screenshots of the options without labels.

## `glance`: Clearer at a glance

The element holds the right things but nothing reads first.

- Before writing, rank the element's parts: the one fact or action a person came for, what supports it, what is reference only. State the ranking in the reply; if the code and content do not settle it, say which ranking you assumed.
- Every option makes the first-ranked part win by at least two of size, weight, contrast and position, and makes the reference-only parts recede. The options differ in which two they use and in how the supporting parts are grouped.
- Remove nothing. Demote, group or shorten labels; cutting content is a different request.
- Check: in each option, list the three largest or heaviest text runs in order. The first must be the first-ranked part.

## `fewer`: Fewer choices

The element asks the person to decide too much.

- Count the actions and inputs the element shows at once. State the count.
- Every option leaves one primary action visibly dominant. The options differ in what happens to the rest: placed behind one "more" control, moved to a secondary row with quieter styling, replaced by a sensible default with a way to change it, or split into a second step.
- Every action stays reachable by keyboard and by touch in at most one extra step, and keeps its accessible name. Hiding something behind hover does not count as reachable.
- A default chosen for the person must be the least risky choice, and the option's line says what the default is.
- Check: state the count of simultaneously visible actions per option; it is lower than the original in every option, and the lock line of handlers is complete.

## `content`: Survive real content

The element was designed around tidy sample data.

- Read the bindings and find, for each, the longest plausible value, the empty or zero case, and the many-items case. Take real limits from the code (validation rules, types, API shapes) where they exist; otherwise assume names of 60 characters, numbers to seven digits with separators, lists of 0, 1 and 50, and text 30% longer for translation. State what you assumed.
- Every option handles all of those without overflow, overlap or truncated meaning. The options differ in strategy: wrap, truncate with the full value available, clamp lines, reflow the layout, or summarize with a count.
- Truncation must leave the distinguishing part visible (the end of a file name, the start of a title) and the full value reachable without hover alone.
- Each option includes its empty state: what it shows and the action it offers when there is nothing.
- Check: per option, list the worst-case value used for each binding and what the element does with it. With a browser tool, substitute those values and confirm `scrollWidth` does not exceed `clientWidth`.

## `phone`: Work on a phone

The element was designed at desktop width with a pointer.

- Design each option for a 320 to 430 px viewport first, then confirm the wide layout is unchanged or state what changes above the breakpoint the project already uses.
- Every option gives interactive parts a 44 by 44 px target with 8 px between neighbors, keeps form text at 16 px or more, and replaces anything that depends on hover with something visible or tappable.
- The options differ in how the element adapts: stack and reorder, collapse secondary parts behind a disclosure, switch a row of actions for one primary button with a menu, or scroll one axis deliberately with a visible cue.
- Put the primary action within thumb reach where the element controls its own placement (lower part of a sheet or card).
- Check: per option, give the layout at 320 px in one phrase, the smallest target size, and confirm no horizontal page scroll. Without a browser tool, list these as unverified with the measurement that settles each.

## `states`: Fill in the states

The element was designed for the moment everything has loaded and nothing went wrong.

- List the states the element can be in, from its code: loading, empty, partial, error, disabled, read-only, success after an action, long-running. Mark which exist in the original and which are missing. State the list.
- Every option covers every state that applies. The options differ in how states are shown: in place of the content, alongside it, or on the control that caused them.
- Load `references/interaction.md` for the waiting and announcing rules; they hold in every option.
- An error state says what happened and what to do next, and leaves the person's input intact. A disabled control says why, in text or an accessible description.
- Give the person a way to see each state: say in the reply how to force it (a class, an attribute, a query parameter that exists in the code), and add no debug switch to the option's markup.
- Check: a table in the reply with one row per state and one column per option, each cell saying what is shown.

## Done when

- The reply names the brief and, where the brief asks for one, the ranking, count, assumptions or state list.
- Each option's line says which part of the brief it answers.
- The brief's own check was run for every option, or is listed as unverified with the check that settles it.
- Where the person's `prompt` conflicts with the brief, the options follow the prompt and the reply says so.
