---
name: interface
description: "Designs, builds, reviews and fixes web interfaces with measurable rules for layout, typography, color, interaction states, forms, motion and interface copy, and verifies the result in a browser. Use when writing or changing any frontend UI (a component, page, form, dashboard, landing page, CSS), when asked to review, audit, critique or score a design, when fixing spacing, hierarchy, contrast, responsiveness, accessibility, loading, empty or error states, animation, easing or UX wording, or when asked to polish a screen or make it look better, or when a design is called generic, cluttered, off, too loud, too plain or AI-looking, even if no design term is used. Works on any web stack (React, Vue, Svelte, plain HTML and CSS). Don't use for backend-only work, native mobile apps, generating images, long-form writing such as docs and articles, creating a DESIGN.md file (interface-init), or in-browser live variant sessions (interface-live)."
---

# Interface

An agent cannot see the interface; it reads code, computed styles and boxes, the accessibility tree and screenshots, so every claim about look or behavior comes from one of those, and the report says which. Outside a rule's cases, follow its reason.

`references/` and `scripts/` paths are relative to this skill's directory; every other path is relative to the project root.

## Step 1: Load the project's design context

Look for `DESIGN.md` at the project root, then `docs/DESIGN.md`. Take the register, tokens, component names, accessibility target, and what to avoid. `.interface/design.json` is a derived copy; if they disagree, `DESIGN.md` wins.

If neither exists, read the tokens from code (custom properties, theme config, the three most used components), mention `interface-init` once, and go on.

Project context overrides this skill's defaults, except the floor in Step 4: when a project token breaks a floor value (a text color at 3.2:1, a 28 px touch target), keep the token, report the measurement, and propose the nearest passing value. A silent swap forks the design system.

Done when: the register, token source and accessibility target are known or reported absent.

## Step 2: Name the register

Product: an interface people operate often. Showcase: a page people visit once to be persuaded (project files call it `brand`). Most visual defaults differ between them, so name it before choosing any value: take it from the context file, or infer it from route and content and say so. When signals conflict, use product, because its rules fail safe on a showcase page and not the reverse. Detection details: `references/direction.md`, loaded only when the table says so.

## Step 3: Route the task

Load only the references the task needs. A task matching two rows loads both rows' files; a row's required file overrides another row's "Do NOT load". A single-area change loads one area file (layout, type, color, states, motion, copy) and a second only when it crosses into that area.

| The task is about | MANDATORY READ before acting | Do NOT load |
|---|---|---|
| Building a new screen, page or feature | `references/build.md`, then `references/direction.md` if the surface is new or showcase, then the area files the build touches | `references/review.md` |
| Structure, spacing, alignment, form and dialog layout, navigation, search, control placement, tables, charts, responsive behavior, touch targets | `references/layout.md` | other area files |
| Fonts, sizes, line length, line height, font loading | `references/type.md` | other area files |
| Palette, contrast, dark theme, status color, borders, shadows, icons, images | `references/color.md` | other area files |
| Hover, focus, disabled, loading, empty, error, success, offline, forms, validation, undo, confirmation, first run, search, system notices | `references/states.md` | other area files |
| Animation, transitions, easing, reduced motion | `references/motion.md` | other area files |
| Labels, button text, error messages, empty-state text, tone | `references/copy.md` | other area files |
| "Looks generic", "looks AI-made", louder, quieter, visual effects | `references/direction.md` | `references/build.md` unless building |
| Review, audit, critique, score, "what is wrong with this" | `references/review.md` and `references/inspect.md`; add `references/states.md` for the demanding-bar critique | other area files until a fix is asked for; `references/direction.md` unless a finding needs it; `references/build.md` unless the review covers performance |
| Verifying any change in a browser or screenshot | `references/inspect.md` | every other reference, unless a check fails and the fix needs one |

A request that names no area ("make this better", "polish this") is a review followed by fixes: run the usability review in `references/review.md`, show the findings, then fix the two highest severity levels unless told otherwise, loading the matching area file before each fix.

A request to review is not a request to edit. Report findings and change no project code until asked, because an unrequested rewrite hides what was found. A review writes only its snapshot under `.interface/reviews/` (see `references/review.md`). A polish request uses the review's findings format, then the report format below for the fixes, and writes the same snapshot.

## Step 4: Hold the floor on every change

These apply in both registers, whichever references are loaded, and to all code handed over for a fix or change, whatever the request names: fix a floor failure there in the same pass and list it in the report (failing project tokens aside, per Step 1), because the person cannot be expected to name every defect class.

| Floor | Value | Why | Check |
|---|---|---|---|
| Text contrast | 4.5:1; 3:1 for text of 24 px or more, or 18.66 px bold | Below this, text fails for low vision and in bright light | Compute from the resolved colors |
| Non-text contrast | 3:1 for input borders, icons that carry meaning, focus rings, state boundaries | Weaker boundaries vanish on cheap panels and in sunlight | Same, on the boundary color |
| Focus | Every interactive element shows a visible focus indicator on keyboard focus | Keyboard users otherwise lose their place | Tab through; screenshot each stop |
| Target size | 44 by 44 CSS px on touch layouts; 24 by 24 with 8 px gaps on dense pointer-only screens | Smaller targets produce wrong presses | Measure bounding boxes |
| Narrow width | No horizontal scroll and no clipped content at 320 px | Phones and 400% zoom both land here | Compare `scrollWidth` to `clientWidth` at 320 |
| Text size | Running text 16 px or more; inputs 16 px or more on phones | Smaller running text is misread at arm's length; phone browsers zoom the page on focusing a smaller input | Computed `font-size` |
| States | Each control has hover, focus-visible, active and disabled styles; async controls add a pending state shown only after 300 ms and then held 500 ms | Without a state change the person cannot tell the press registered and presses again | Force each state and compare screenshots |
| Motion | Transitions list their properties; animate `transform` and `opacity` (hover lifts too), never `width`, `height`, `padding` or `margin`, other properties only as `references/motion.md` allows; 100 to 300 ms for repeated actions, up to 500 ms for a large layout change, 600 to 1200 ms for one showcase entrance sequence; movement removed under `prefers-reduced-motion` | `transition: all` animates layout and anything added later; layout properties reflow every frame; slow repeated motion makes people wait; movement can cause nausea | Grep `transition` declarations; emulate reduced motion |
| Entrances | Start from opacity 0 and a scale of 0.95 or more, with an ease-out curve | Scale 0 or an accelerating curve reads as a jump | Read the keyframes |
| Meaning | Never by color alone; pair with text, icon or shape | About one in twelve men cannot separate red from green | Grayscale screenshot |
| Content | Verified with a long string, an empty set and a large set | Sample text hides what real data breaks | Inject each and screenshot |
| Values | Colors, spacing, radii and type sizes come from project tokens. A value with no token gets one named custom property beside the tokens, listed in the report; tints and shades derive from tokens (`color-mix`) | A raw value is a token nobody agreed to or can find | The diff adds no hex, `rgb()` or off-scale px outside the token block |
| Template marks | No gradient-clipped text, no one-sided accent stripe wider than 1 px, no colored glow shadows, unless the design context asks for them | Gradient text fails contrast at its light end and vanishes in forced-colors mode; a stripe or glow reads as a status that does not exist | Grep for `background-clip: text`, `border-left` or `border-inline-start` widths above 1 px, colored `box-shadow` blur above 20 px |

## Step 5: Work in this order

1. Search for an existing component, token or pattern (by role, class and visible text) before creating one; near-duplicates fork a design system.
2. Name what will be measured before changing anything, so the rule chooses the check. Then change it.
3. Verify. Run `node <skill directory>/scripts/scan.mjs --text <changed files>` (exit 1 lists findings): fix each `certain` one, and fix or dismiss each `likely` one with a reason; without Node 20, grep for the patterns in the table in `references/inspect.md` and say so under Unverified. Then, for any visual change: widths 320, 375, 768 and 1280 px; a keyboard walk of what changed; contrast for every new color pair; each state forced; reduced motion if motion changed; both themes. Record each value with its evidence label.
4. Report in the format below.

A failed check is fixed and re-measured before reporting. Two exceptions: a failing project token is kept and reported (Step 1), and a fix that would change behavior, content or scope beyond the request waits for the person's answer. The second overrides Step 4's same-pass rule: list the failure under Open decisions with the proposed fix.

## When there is no browser tool

Run every check code can settle (token use, property lists, markup semantics, contrast from literal colors, keyframes). Label every other claim `unverified` with the check to run.

## Report format

```text
Register: <product|showcase> (<how decided>)
Artifact: <real|prototype answering: question> (builds only)
Changed:
- <file:line>: <what changed>, <rule or reason>
Verified:
- <check>: <value>, <pass|fail>, <measured|seen|read>
Unverified:
- <claim>: <how to check>
Open decisions:
- <question for the person, with the default taken>
```

`measured`: read from the browser; `seen`: a screenshot; `read`: code alone. Omit empty sections. Reviews use the formats in `references/review.md`.

## Hand-offs

- Design context created or refreshed: `interface-init`. If not installed, ask for the register, the main users and what to avoid.
- Comparing alternatives of one element in the running app: `interface-live`. If not installed, build the alternatives one at a time behind a visible switch.

## NEVER

- **NEVER state that something looks or behaves a certain way without a measurement or screenshot behind it**
  **Instead:** Put it under `Unverified` with the check to run.
  **Why:** Code that reads correctly still renders wrong through inheritance, overrides and content length, and the person trusts the report instead of looking.

- **NEVER add a dark theme, an animation, a visual effect or a new dependency that was not asked for**
  **Instead:** Name it under `Open decisions` with its cost.
  **Why:** Each adds states to design and maintain on every later screen, a decision for the project's owner.

- **NEVER fix a failing floor by weakening the check** (hiding overflow, removing the outline, shrinking text until it fits)
  **Instead:** Change the layout, color or content that caused it.
  **Why:** The check passes while the person's problem remains, now invisible to the next review.
