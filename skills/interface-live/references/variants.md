# Planning and writing variants

Load this file when a `request` event arrives. It covers what to read first, how the options must differ, what each one keeps, and the check to run before saying the options are ready. A `refine` event is handled in `references/refine.md`. The session mechanics (wrap, ready, accept, discard) are in `references/session.md`. Options for an element that starts work or reports a result are covered in `references/interaction.md`.

## What the request carries

The event holds these fields and nothing else.

- `prompt`: what the person typed, possibly empty when a brief is set. When it names a child ("the price", "the icon"), find that child in `element.html` and apply the change to it.
- `brief`: null, or the starting brief the person chose; its rules are in `references/briefs.md`.
- `count`: the number of options to write, 1 to 6, set by the person in the bar.
- `element`: `tag`, `id`, `classes`, `text` (visible text, up to 400 characters), `html` (the rendered markup, up to 8000 characters), `path` (a CSS selector from the page root), `attrs` (`role`, `aria-label`, `name`, `type`, `href`, `src`, `alt`, `placeholder`, `title`, `for`, `action`, `value` when present), and `size` (rendered width and height in CSS px).
- `page`: `url` and `title`. Use them to find the route file that renders the element.
- `notes`: the pins and strokes the person drew, and a picture of them when one was made; how to read them is in `references/extras.md`.
- `checks`: floor failures the page measured inside the element; every option fixes them, as `references/extras.md` describes.

## Read before planning

Read five things before writing any markup, because an option planned from the rendered markup alone breaks bindings and invents values the project does not have.

1. The element's source: the template that renders it, with every bound expression, loop, condition and event handler. Compare it with `element.html` to confirm it is the same element.
2. The component it belongs to, if any, and the props that component accepts. An option that needs a prop the component lacks is a change to the component; say so before writing it.
3. The tokens it uses: root or theme custom properties, the spacing scale, type scale, radii and color roles.
4. The project design context file, if present. Its tokens decide values, and its do and don't lists decide what the options may not look like.
5. The `prompt`.

Check: you can name the file and line range of the element, the component (or "none"), and at least the color, spacing and type tokens it uses.

Then write two lines for yourself and keep them for the whole session.

- Purpose line: what the element is for, in one sentence that names the task a person does with it.
- Lock line: the content strings, behavior, data bindings, accessible names and roles, and event handlers that must not change.

Check: count the handlers, bindings and accessible names in the source and on the lock line; the counts match.

### Identity and register

All options keep the project's identity (faces, hues, corner and border treatment, voice in the copy) unless the prompt asks for a different look, or the design context's don't list names this surface. Take identity from the design context (item 4 above), then root custom properties, then the element's CSS. When unsure, keep identity, because an option that is too close is fixed with one refinement and an option that breaks the brand wastes the round. Check: every `font-family`, color and radius in each option's CSS resolves to a project token, unless the prompt asked for a departure.

Take the register (product or showcase) from the design context; otherwise infer it from `page.url` and the content, and state the inference in your first reply. When unsure, use product, because its rules fail safe.

## How many options

Write exactly `count` options, because the person sized the round on purpose. Check: the option blocks in the slot are numbered 1 to `count`.

When `count` is 1, put the option on the axis the prompt points at most directly.

When `count` is larger than the axes that make sense for this element, give the extra options the same primary axis in opposite directions (denser and sparser, louder and quieter) and say which pair shares an axis. Check: no two options share both an axis and a direction.

## How options must differ

Give each option a different primary axis, from these six: structure and arrangement; hierarchy and emphasis; density; type treatment within the project's faces; color role use; interaction and feedback. An option may touch other axes in support of its primary one, but its one-sentence description names one primary axis.

### Distinctness test

Run this on every pair of options, and rule 3 on each option against the original too, because near-duplicates waste the person's comparison.

These two are hard rules:

1. Compare arrangement first, between options. For each option, write the layout direction of the root (row, column, or grid with its tracks) and the visual order of its children. Two arrangements with the same direction and order that differ only in size, alignment or case count as one arrangement. An option whose primary axis is structure has an arrangement unlike the original's and unlike every other option's. Among options on other axes, at most one may keep the original's arrangement; each of the rest changes direction, order or grouping in support of its axis. No two options share an arrangement, because a person tells options apart by shape before detail; the one exception is a pair that moves one axis in opposite directions, as the section How many options allows.
2. Describe each option in one sentence that starts with its primary axis. If two sentences share the axis and the direction, rewrite one option.

These two are supporting heuristics, run only when a browser tool is available:

3. Read computed properties on the element and its direct children for each option (display, flex direction, child order, font size, font weight, gap, padding, background color, border, text color, transition). Expect at least three to differ per pair.
4. Take a screenshot of each option alone and blur it. Two options that blur to the same shape differ in details only.

An option that changes a single value (one color, one radius, one padding step) fails, because the person cannot tell from it whether the idea works. Check: more than one declaration on the element or its children differs from the original, and all of them serve the same axis.

When the axis is color role use, each option puts emphasis on a different role, and at least one keeps the original surface, because a set where every option recolors the background reads as recolored themes. Check: list the role carrying emphasis per option; no role repeats.

### Matching axes to the request

| Prompt asks for | Vary across |
| --- | --- |
| More presence | scale, weight contrast, structure |
| Less presence | color role, ornament, spacing |
| Simpler | redundant content, nesting depth, visible options |
| Better rhythm | spacing steps, hierarchy, alignment |
| Different layout | structure only, one arrangement per option |
| Motion | what moves, duration band, trigger |
| Another context (touch, narrow, dense) | target device per option |

When the prompt asks for something specific ("put the price first"), every option satisfies it and the options differ on the axes it leaves open, because an option that ignores it looks unread. If it conflicts with a don't in the design context, follow the don't, name it, and ask whether to override it. Check: for each option, name the line in its markup or CSS where the request is met.

## What every option keeps

Each option replaces the whole element with the same tag and the same content, and keeps everything on the lock line: bindings, handlers, accessible names and roles. When the original has interactive states, the option styles each of them, because a dropped state is a regression the person cannot see while cycling. Check: every state selector and state attribute in the original's styles has a rule in the option.

When the element starts work or reports a result, every option holds the waiting and announcing rules, whatever its primary axis. Options may differ in where the feedback appears; none may drop it. These rules are covered in `references/interaction.md`.

Design floor: follow the floor table of the `interface` skill when it is installed. When it is not, hold these minimums:
- Text contrast 4.5:1; targets 44 by 44 CSS px on touch layouts; visible focus on every focusable part.
- Motion on `transform` and `opacity` only, 100 to 300 ms, with movement removed under `prefers-reduced-motion`.

## Tokens and local properties

Build options from the project's tokens and components, because an option made of raw values cannot be accepted without a cleanup pass. Use the project's button, input and card components where the original does; an option may swap one project component for another.

An option may introduce a new value only when no token fits its axis. Define it once as a local custom property with a descriptive name, use it through that property, and list it in the option's line so the person can decide whether it becomes a token. New faces or hues are departures and need the prompt to ask for them.

## Quality check before `ready`

Run these on each option, because the person judges by what renders and a broken option spends their attention on the wrong thing.

In code:
- Every item on the lock line is present and unchanged, under one root element with the original's tag.
- State rules cover every state the original had.
- No raw values outside tokens and declared local properties, including `font-size`, `letter-spacing`, `line-height`, `opacity` and durations. Check: grep the option's style element for digits; each hit is a `var()` reference, a declared `--name: value` line, or `0`, `1`, `1px` for a hairline, a grid fraction or a percentage.
- Every declaration takes effect. A rule inside `@scope` does not win by being scoped: `.price { margin: 0 }` loses to a page rule written `.card .price`. For each property the option sets, find the page rule that sets it on the same element and write the option's selector at least as specific (repeat the page's selector inside the scope). Describe in the reply only changes that pass this check.
- The design floor above holds, and every item in the request's `checks` is fixed or named as left.
- Every control declared with `data-live-knobs` is read by a rule that takes effect (`references/extras.md`).
- The waiting and announcing rules above hold when the element starts work or reports a result.

Browser checks run only when a browser tool is available. Without one, list each browser check in the reply as unverified, with the check that settles it.

In the browser:
- The page loads with no new console errors.
- Show each option in turn and take a screenshot of it at the current width, at 320 px, and in each theme the project ships. Compare these per-option screenshots, or the computed values of the changed properties, against the original's.
- Repeat the main interaction on each option.

If a check fails, fix it before `ready`. If it cannot be fixed within the option's axis, name the failure in that option's line.

## The reply after `ready`

For each option, write one line with its number, its primary axis, what changed, and where to look. Example: "Variant 2, structure: label moves above the value and the action goes full width; look at it below 400 px." Add any new local property, any failed check and any unverified check to the same line. Check: each line names one axis and one place on screen.

When the person asks which option you recommend, rank the options against the purpose line and the design context, name the one you recommend and say why in one sentence. Pick one option whole; do not blend two.

Refinement of an option on screen is handled in `references/refine.md` only.

## Done when

- The purpose line and lock line exist, and every handler, binding and accessible name in the source is on the lock line.
- The slot holds exactly `count` options, numbered 1 to `count`.
- Each option has its own primary axis, or a shared axis with a named opposite direction.
- No two options share an arrangement (except an opposite-direction pair), at most one option keeps the original's arrangement, every structure option differs in arrangement from the original and the others, and every pair has different one-sentence descriptions.
- Every option satisfies a specific prompt, if there was one.
- Every option passes the code checks; browser checks passed, or each is listed as unverified with its check, or its failure is named in the option's line.
- Every new value is a declared local property and is listed in the option's line.
- When the request has notes or checks, each option's line answers every pin and the reply lists every check, as `references/extras.md` defines.
