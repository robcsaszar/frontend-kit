# Building interface work

Load this file before you build a feature, screen or component, and when deciding whether to reuse, extend or extract a component or token. It covers the short brief you write first, when to stop and confirm, the order of work, reuse and extraction rules, and performance budgets with how to measure them.

## Decide what the artifact is for

Ask first whether the work is an experiment or something real users will use, because the two have different finish lines.

- An experiment or prototype answers one stated question. Build the smallest thing that answers it, label it as a prototype in the code and in your reply, and skip states the question does not need.
- Anything real users will use meets the completeness bar: every state designed, both themes if the project ships two, keyboard and touch paths working.

Check: your reply names which of the two this is. A prototype's reply names its question.

## The brief

Write a brief before code for any new screen, flow or component. It keeps decisions where the person can see and correct them.

Fields:

1. Purpose: what the person using it is trying to get done, stated as an outcome ("finds the order they came for in under three steps"). If the sentence ends in a feature name, rewrite it as the change in what the person can do.
2. Primary action: the one action the screen exists for.
3. Bet and test: the belief the work rests on, as "if we do X, people will Y, shown by Z; failure looks like W". Split a large bet into parts that can be tested alone. A small fix may write "none". If the brief names a test, the reply says how its result will be read.
4. Who and where: the user and the situation of use, with each line marked known (stated by the person or found in the project) or assumed.
5. Content: what fills it, with realistic ranges for each list or field (zero, typical, maximum) and the longest string it must hold.
6. States: which of loading, empty, error, success, partial, offline, disabled and at-limit apply.
7. Direction: register and visual decisions (covered in references/direction.md), or "existing system" when the work stays inside one.
8. Scope: what is in, and what is explicitly out as non-goals. Rank what is in and cut to the few that serve the primary action. Each addition names what it retires or why nothing can go.
9. Constraints: framework and component library, target widths, accessibility level, performance budget, browsers.
10. Artifact type: prototype (with its question) or real.
11. Open questions: only those you cannot settle with a sensible default. For the rest, state the default you chose.

Set numeric limits for the main task (presses, seconds) before designing, and design forward from the simplest version that meets the purpose, adding only what the purpose cannot do without.

Use a compact brief of three to five lines when the request is specific and the project answers most fields. Use the full list when the request is vague, spans several screens, or starts something new.

### When to stop and confirm

Present the brief and wait for an explicit reply before writing code when any of these holds, because each one is expensive to undo:

- The work is a new screen, flow or page with no existing pattern to follow.
- Purpose, primary action or audience is unclear and no project document answers it.
- The direction is new, or the register is showcase.
- The plan adds a dependency, a framework, a new token system or a change to the data model.
- The work includes a high-effort visual effect.
- In a project with no framework yet: ask which one to use, once, before choosing.

Proceed without stopping when the request names the exact change, when it is a fix inside existing patterns, or when the project context answers every field. State your assumptions in one line at the start of your reply.

If something found mid-build changes the purpose, scope or primary action, stop and tell the person before continuing. A quiet change of brief shows up later as rework.

## Build order

Work in this order. Each step ends with a check you can run.

1. Riskiest part first. Identify the step most likely to make the feature fail (a complex interaction, a data shape, a performance limit) and get a rough working version of it end to end. Check: it runs with real or realistic data.
2. Structure. Semantic markup with real content, in reading order. Check: the page reads correctly with styles turned off.
3. Layout at 320 px first, then at the other widths in references/inspect.md. Check: no horizontal overflow at each width tested.
4. Type, spacing and color from the project's tokens, in every shipped theme. Start spacing generous and trim; judge hierarchy with color removed before adding hue. Check: every computed font size and spacing value is on the scale, and contrast passes in each theme.
5. Interaction states and data states, as listed in the brief. Check: each one forced, screenshotted and compared with the default.
6. Motion, last, and only where it carries state or orientation. Check: reduced motion removes movement and keeps feedback.
7. Inspect at the test widths and fix what you find (procedures covered in references/inspect.md). Fix observed defects; do not invent fixes for problems you did not see.
8. Present: a screenshot of the primary state, the widths and themes checked, the states covered, decisions tied to the brief, any deviations you accepted, and what remains unverified.

Exception: on a showcase page, prototype the entrance and signature motion alongside layout in steps 3 and 4, because its timing shapes the composition. States (step 5) and reduced motion still come before polish.

## Reuse before you create

Before writing any new component or style value, search the codebase, because two copies of one component drift apart and every later fix has to be made twice.

1. Find the component folders: search for directories named `components`, `ui`, `lib` or `design-system`, and read any component documentation or design context file.
2. Search by role, using every name the role might go under. For a dialog, search `Dialog|Modal|Sheet|Drawer|Overlay`; for a button, `Button|Btn|Action`; for a text field, `Input|Field|TextField|TextInput`; for feedback, `Toast|Snackbar|Alert|Notice|Banner`; for menus, `Menu|Dropdown|Popover|Select|Combobox`.
3. Find the tokens: search for custom property definitions (`--[a-z0-9-]+\s*:`) in global style files, theme files, utility-framework configuration, and token files (`tokens`, `theme`, `design-tokens`, JSON or JS).
4. Measure drift: count hard-coded colors (`#[0-9a-fA-F]{3,8}\b`, `rgb\(`, `oklch\(`) and pixel spacing values outside token files. Report the count if it is large; do not fix unrelated files.

When an existing component covers most of the need, add a variant or prop to it instead of copying it. When nothing fits, follow the conventions of its neighbors and say in your reply that the component is new and why nothing existing fit.

Where the project wraps nothing, prefer the browser's native element (`select`, date input, `dialog`, `details`, popover) over a rebuilt widget, since it ships keyboard, focus and accessibility behavior. Rebuild only for a named need the native one cannot meet, and then match its keyboard, name and state behavior.

Check: search your diff for raw `<button`, `<input`, `<a ` and `<dialog` where the project wraps them.

## When to extract

Extract a token when the same value appears three or more times with the same meaning (the same role, such as "border of a control" or "gap between form fields"). Extract a component when the same markup and behavior appear three or more times for the same purpose. Two occurrences stay inline; note them, because a third makes the pattern clear.

- Keep look-alikes separate when their purpose differs. Two blues that happen to match, one for links and one for a chart series, are two tokens, since they will change for different reasons.
- Name tokens by role (`--color-border-control`, `--space-field-gap`), never by value (`--blue-500-ish`, `--space-12`).
- Migrate every call site in the same change and delete the old copies. A half-migrated extraction leaves two sources of truth.
- If the project has no design system, ask before creating one.

Check: count occurrences of the value or markup before and after with the same search. After, the count outside the token or component definition is zero.

## Performance budgets

Measure before you change anything for speed, find the single largest cost, fix it, and measure again. Report the before and after numbers; never claim an improvement you did not measure.

Load, interaction and layout shift use the "good" Core Web Vitals thresholds. The budgets those leave out:

| Measure | Budget | Where it comes from |
|---|---|---|
| Press acknowledged | 100 ms or less | Visible pressed state after activation |
| Long tasks | None over 50 ms during an interaction | Main thread |
| Animation frame time | 16.7 ms (60 fps); simplify below 50 fps | During the animation, 4x CPU throttle |
| Font payload | As covered in references/type.md | Network |
| Images | Rendered at no more than 2x their displayed size; width and height or aspect-ratio set; lazy only below the fold; modern formats (AVIF or WebP) with `srcset` and `sizes` so small screens fetch small files | Each image |
| Script per route | Measure before and after; any growth needs a stated reason; split code by route and defer what the first view does not need | Network, per route |

Measure in the page with observers registered before the interaction (or with `buffered: true` for load metrics):

```js
const out = { lcp: 0, cls: 0, inp: 0, longTasks: [] };
new PerformanceObserver(l => l.getEntries().forEach(e => out.lcp = e.startTime)).observe({ type: 'largest-contentful-paint', buffered: true });
new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) out.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
new PerformanceObserver(l => l.getEntries().forEach(e => out.inp = Math.max(out.inp, e.duration))).observe({ type: 'event', durationThreshold: 16, buffered: true });
new PerformanceObserver(l => l.getEntries().forEach(e => out.longTasks.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
window.__perf = out;
```

Walk the task, then read `window.__perf`. The largest event duration is an approximation of interaction to next paint; label it as such. Event and long-task entries are not available in every engine; record which ones were missing.

Font bytes:

```js
performance.getEntriesByType('resource').filter(r => /\.(woff2?|ttf|otf)(\?|$)/.test(r.name))
  .map(r => [r.name.split('/').pop(), r.transferSize]);
```

A `transferSize` of 0 can mean a cached or cross-origin file; reload with the cache disabled, or read the file size from the build output.

Oversized images:

```js
[...document.images].filter(i => i.naturalWidth > 2 * i.clientWidth * devicePixelRatio)
  .map(i => `${i.currentSrc} ${i.naturalWidth}px shown at ${i.clientWidth}px`);
```

Frame time during an animation: record `requestAnimationFrame` timestamps for the length of the animation and report the longest gap between frames.

If your tool can throttle, run every measurement with the CPU slowed 4x and a slow mobile network profile, since an unthrottled desktop hides most problems. If it cannot, say the numbers come from an unthrottled machine.

## Done when

- The reply says whether the work is a prototype (with its question) or real.
- A brief exists for new work, and the person confirmed it where this file requires a stop.
- Every component and token search was run, and each new component or token has a stated reason.
- Every repeated value or pattern at three or more occurrences was extracted and fully migrated, or the reason it was left is stated.
- The build-order checks passed, or failures are listed.
- Performance numbers were measured against the budgets, with before and after values for any speed change and a note on throttling.
