# Inspecting an interface

Load this file whenever you need to know what an interface actually looks like or does: before judging a change, during a review, and before saying a build is finished. It covers what to read in code, what to measure in a browser, what a screenshot can and cannot tell you, and what to report when no browser is available.

## Evidence labels

Tag every finding with one of the labels defined in the SKILL.md report format (`measured`, `seen`, `read`), or `unverified` with the check that would settle it. Never upgrade a `read` finding to a pass: code that declares a focus style says nothing about whether a later rule overrides it.

## Read the code first

Start with the files that render the target, their styles, the token or theme files, and any project design context file. Then run these searches over the source tree (skip build output and dependencies). Treat each hit as a place to look; confirm it before you report it.

| Pattern | What it suggests |
|---|---|
| `outline:\s*(none\|0)` | Focus ring removed; check a `:focus-visible` replacement exists |
| `transition:\s*all` | Unnamed properties animate, including layout ones |
| `100vh` | Height jumps on phones when browser chrome moves; `100dvh` with `min-height` is the fix |
| `z-index:\s*\d*[09]{3}\b` | Ad hoc stacking; compare with the project's layer scale |
| `#[0-9a-fA-F]{3,8}\b` outside token files | Hard-coded colors that skip theming |
| `font-size:\s*\d+px` | Text that ignores the person's font-size setting |
| `user-scalable=no\|maximum-scale=1` | Zoom disabled |
| `:hover` outside a hover media block | Hover not gated as covered in references/states.md |
| `<div[^>]*(onclick\|on:click\|@click)` | Clickable element with no keyboard or role support |
| `@media[^{]*(min\|max)-width` | The breakpoints to test on either side of |

Write down the breakpoints you found. They decide which extra widths you test.

## Viewports to test

Every visual change is tested at the minimum set: 320, 375, 768 and 1280 px. Test the extra widths when the change touches what their row names.

| Width x height | Set | Why |
|---|---|---|
| 320 x 568 | Minimum | Smallest supported width; also what a 1280 px screen shows at 400% zoom |
| 375 x 667 | Minimum | Common small phone; touch targets and thumb reach are measured here |
| 768 x 1024 | Minimum | Tablet portrait |
| 1280 x 800 | Minimum | Laptop and common desktop |
| 390 x 844 | Extra | Current phone; check the bottom 34 px for gesture-bar overlap |
| 844 x 390 | Extra | Phone in landscape; short height exposes fixed headers and sheets |
| 1024 x 768 | Extra | Tablet landscape and small laptop |
| 1440 x 900 | Extra | Large desktop; container caps and sidebars |
| 1920 x 1080 | Extra | Wide desktop; check line length and stretched layouts |

For every breakpoint `B` found in code, also test `B - 1` and `B`, since layouts break at the edge of a query more often than between them.

At each width, run the overflow check below and take one screenshot. Record the width with every finding.

## Measure computed styles and boxes

The snippets below are plain DOM code and work in any browser tool that evaluates JavaScript in the page.

Collect the distinct values in use. A short list means a scale is being followed; a long list of near values means drift.

```js
const props = ['font-size', 'line-height', 'font-weight', 'border-radius', 'box-shadow'];
const seen = Object.fromEntries(props.map(p => [p, new Set()]));
for (const el of document.querySelectorAll('body *'))
  for (const p of props) seen[p].add(getComputedStyle(el).getPropertyValue(p));
Object.fromEntries(props.map(p => [p, [...seen[p]]]));
```

Spacing values are collected with the snippet covered in references/layout.md.

Find interactive elements smaller than the target size for the layout:

```js
function smallTargets(min = 44) {
  return [...document.querySelectorAll('a,button,input,select,textarea,summary,[role=button],[tabindex]')]
    .map(el => [el, el.getBoundingClientRect()])
    .filter(([, r]) => r.width > 0 && (r.width < min || r.height < min))
    .map(([el, r]) => `${el.tagName} "${el.textContent.trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
}
smallTargets();
```

Call it with the default on any layout that can be used by touch. Call `smallTargets(24)` only for a dense screen that is used with a pointer alone (a desktop data tool with no touch layout). That floor also needs 8 px between targets, which the call does not measure: for each element it returns, read the distance to its nearest interactive neighbor from the bounding boxes.

A small box can still have a large hit area through padding on a parent or a positioned `::before` or `::after`. Before you report a small target, read the computed `inset`, `width` and `height` of both pseudo-elements.

Find elements that cause horizontal scroll:

```js
const vw = document.documentElement.clientWidth;
[...document.querySelectorAll('body *')]
  .filter(el => el.getBoundingClientRect().right > vw + 1)
  .map(el => `${el.tagName}.${el.className}`);
```

Find clipped content (text cut off by a container with hidden overflow):

```js
[...document.querySelectorAll('body *')].filter(el => {
  const o = getComputedStyle(el).overflow;
  return /hidden|clip/.test(o) && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
});
```

An intended ellipsis also matches. Keep a hit only when the cut text is body text, an error message or data a person needs.

List running animations and transitions with their timing, after triggering the interaction:

```js
document.getAnimations().map(a => ({
  what: a.animationName ?? a.transitionProperty,
  ...a.effect.getTiming(),
}));
```

## Compute a contrast ratio

Get both colors as sRGB numbers first. Computed styles may return `rgb()`, `oklch()`, `color()` or other forms, so convert through a canvas, which always hands back sRGB bytes:

```js
function toRgba(color) {
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}
```

Then apply the formula.

1. For each channel, take `v = channel / 255`. If `v <= 0.04045`, the linear value is `v / 12.92`; otherwise it is `((v + 0.055) / 1.055) ^ 2.4`.
2. Relative luminance `L = 0.2126 * R + 0.7152 * G + 0.0722 * B`, using the linear values.
3. Contrast ratio `= (L_lighter + 0.05) / (L_darker + 0.05)`. It runs from 1 to 21.

When the text color has alpha below 1, blend it over the background first, per channel: `out = a * fg + (1 - a) * bg`. Do the same for each translucent background layer, from the bottom up.

Find the real background by walking up from the text element until you reach an ancestor whose `background-color` alpha is 1, compositing any translucent layers on the way. If an ancestor has a `background-image` (photo or gradient), the computed color is not the backdrop. Take a screenshot, read the lightest region behind light text or the darkest behind dark text, and label the ratio `seen`.

The thresholds to compare against are covered in references/color.md.

## Force interaction states

States do not appear in a static load, so force each one before you judge it.

- Hover: if the tool can force pseudo-classes, force `:hover`. Otherwise move the pointer over the element and hold it there while you screenshot.
- Focus: press Tab until the element has focus. Calling `el.focus()` from a script does not always match `:focus-visible`, so a keyboard press is the reliable path.
- Active: force `:active`, or press the pointer down and screenshot before releasing.
- Disabled, loading, invalid, selected, expanded: set the attribute the component reads (`disabled`, `aria-busy="true"`, `aria-invalid="true"`, `aria-selected`, `aria-expanded`) through script, or drive the app into the state (submit an empty form, throttle the network, return an error from a mocked request).
- Empty, long and many: replace the data the component renders with zero items, one item, a 100-character name and 1,000 items.

For each state, read the computed color, background, border, outline and box-shadow and compare them with the default state. A state whose values match the default is missing, whatever the code says.

## Walk the page with the keyboard

Put focus at the top of the document (click an empty area near the top, or focus `body`), then press Tab and after each press evaluate:

```js
const el = document.activeElement, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
({ tag: el.tagName, name: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40),
   x: Math.round(r.x), y: Math.round(r.y), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, ring: cs.boxShadow });
```

Stop when focus returns to an element you already visited, or after twice as many presses as there are interactive elements. Record, for each stop: element, accessible name, position, and whether a focus indicator is visible.

Then check these conditions, since each one blocks or misleads a keyboard user:

- The first stop is a skip link, or the page has no repeated navigation to skip.
- The order of stops follows the visual reading order (positions increase top to bottom, start to end within a row).
- Every element returned by the target-size query above appears in the walk, unless it is hidden or disabled on purpose.
- Focus is visible at every stop; an outline of `none 0px` with no box-shadow change is a failure.
- Focus never lands on something off screen or hidden.
- Enter activates links and buttons; Space toggles checkboxes and switches; arrow keys move inside tabs, menus, radio groups and listboxes.
- Escape closes any open menu, popover or dialog and focus returns to the control that opened it.
- Inside an open dialog, Tab cycles within the dialog and never reaches the page behind it.
- No stop traps focus: Tab and Shift+Tab always move on.

## Emulate preferences and text size

If your tool can emulate media features, run the page once with each of these and screenshot the same views:

- `prefers-reduced-motion: reduce`: trigger every animated interaction and rerun the animation listing. Movement (translate, scale, parallax) should be gone; opacity fades and state feedback may stay.
- `prefers-color-scheme: dark`: rerun the contrast checks for every text pair, focus ring, border and status color. If the theme switches by class or attribute, set it through script as well.
- `forced-colors: active`, when available: controls and focus must still show boundaries.

If the tool cannot emulate media features, read the CSS for those media blocks and mark the behavior `read`.

Test text size two ways, because they fail differently.

1. Zoom: 200% zoom on a 1280 px window behaves like a 640 px viewport. Test at 640 and confirm nothing needs horizontal scroll and no control is covered.
2. Text-only enlargement: set `document.documentElement.style.fontSize = '200%'` and screenshot. Text sized in `px` will not grow; that is a finding. Then rerun the clipping check.

Also apply the text-spacing override and rerun the clipping check: line height 1.5, letter spacing 0.12em, word spacing 0.16em, paragraph spacing 2em, each with `!important`. Text that overlaps or disappears fails.

## Read a screenshot

Save the image and actually open it before you write anything about it. Describe what is in the image first, then judge. For long pages, take one screenshot per viewport-height section; one capture of the whole page shrinks detail until defects vanish.

A screenshot can show overlap, clipping, content touching the screen edge, where the first glance lands (the blur and grayscale tests covered in references/layout.md), alignment, image crops, counts (filled primary buttons per view, identical cards in a row, distinct accent colors) and rough contrast over images, labeled `seen`.

A screenshot cannot show focus order, accessible names, keyboard behavior, motion timing, layout shift during load, performance, screen-reader output, touch behavior, or which font actually loaded. Do not infer any of those from an image. Use the measurements above, or mark them `unverified`.

## When no browser tool exists

Say so in the first line of the report. Beyond the code checks SKILL.md lists, you can check that every state has a style rule, that media queries exist for reduced motion and color scheme, and that images carry dimensions and loading attributes; label these `read`. Each "Unverified" line names the item, why code cannot settle it, and the exact check from this file that would. Typical entries: focus visibility and order, real contrast over images, overflow at 320 px, clipping at 200% text, motion under reduced motion, whether the web font loaded.

## Done when

- Every finding carries one of the four evidence labels and, where measured, the width and theme it was measured at.
- The minimum widths (320, 375, 768, 1280) plus both sides of each code breakpoint were tested, or listed as unverified.
- Contrast ratios were computed with the formula above for every text pair on the target, in each theme the project ships.
- Each interaction state was forced and compared against the default state.
- A full keyboard walk was recorded, with the nine conditions checked.
- Reduced motion, dark scheme and 200% text were tested or listed as unverified.
- Every screenshot you cite was opened and described before it was judged.
