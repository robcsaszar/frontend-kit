# CSS

What to reach for, what it retires, and where it bites. Tiers are not written here on purpose: look each id up (`node scripts/baseline.mjs lookup <id>`) and apply the fallback line when the tier is below the project's target. Fallback idioms are in `fallbacks.md`.

## Contents

- [Layout and components](#layout-and-components)
- [Selectors and the cascade](#selectors-and-the-cascade)
- [Color and theming](#color-and-theming)
- [Typography](#typography)
- [Motion and transitions](#motion-and-transitions)
- [Positioning and overlays](#positioning-and-overlays)
- [Scrolling](#scrolling)
- [Forms](#forms)
- [Functions and values](#functions-and-values)
- [Frontier: Chromium-first, do not depend on](#frontier-chromium-first-do-not-depend-on)

## Layout and components

**Container size queries** — `container-queries`. Retires ResizeObserver class toggles and viewport media queries used for components.

```css
.card-list > li { container: card / inline-size; }
.card { display: grid; gap: 1rem; }
@container card (inline-size > 32rem) {
  .card { grid-template-columns: 12rem 1fr; }
}
```

- The container cannot be sized by its own content in the queried axis: `inline-size` containment makes an auto-width element collapse inside a flex row or an inline-block. Put `container-type` on a wrapper that gets its width from its parent.
- `cqi`/`cqb` units resolve against the nearest container; with none, they fall back to the small viewport.
- Name containers when nesting them; an unnamed query matches the nearest ancestor container of any name.

**Container style queries** — `container-style-queries`. Retires modifier classes duplicated down a tree. Query custom properties only: `@container style(--tone: quiet) { … }`. Querying regular properties is not interoperable.

**Subgrid** — `subgrid`. Retires fixed heights and JS height-matching across sibling cards.

```css
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
.card { display: grid; grid-row: span 3; grid-template-rows: subgrid; }
```

The child must span as many tracks as it inherits; `span 3` here means title, body, footer line up across the row.

**Grid lanes (masonry)** — `grid-lanes`. Do not ship as the only layout. Write a normal grid first; the lanes layout is an enhancement inside `@supports (display: grid-lanes)`.

**Gap in flexbox** — `flexbox-gap`. Retires negative-margin gutters. It cannot be detected with `@supports (gap: 1rem)`, because grid gap answers true.

**aspect-ratio, logical properties, viewport units** — `aspect-ratio`, `logical-properties`, `viewport-unit-variants`. Retire padding-top ratio hacks, left/right pairs that break in RTL, and `100vh` that hides behind mobile toolbars. Use `100dvh` for a full-screen panel that must track the toolbar, `100svh` for a hero that must never be taller than the smallest viewport.

**content-visibility** — `content-visibility`. `content-visibility: auto` with `contain-intrinsic-size: auto 40rem` skips rendering of off-screen sections. Without the intrinsic size the scrollbar jumps as sections render. Find-in-page and anchor links still work; `hidden` content does not.

## Selectors and the cascade

**:has()** — `has`. Retires parent-state classes set from JS.

```css
.field:has(input:user-invalid) { --ring: var(--danger); }
html:has(dialog[open]) { overflow: hidden; }
```

- Invalidation is cheap for most selectors, but `:has()` on `body`/`html` with a broad argument (`:has(*:hover)`) re-matches on every change in the tree. Keep the argument specific.
- An unsupported selector invalidates the whole selector list. Never write `a:has(b), c { }` while `:has()` is below target; split the rules.

**Nesting** — `nesting`. Retires Sass/Less for nesting.

- Nested selectors are wrapped in `:is()`, so `.a { .b & { } }` takes the specificity of the most specific selector in the parent list.
- Declarations after a nested rule are hoisted in older engines and stay in order in newer ones. Write all declarations before the first nested rule.
- Nesting does not concatenate strings: `&__title` (BEM suffixes) is not valid CSS. Write the full class name.

**Cascade layers** — `cascade-layers`. Retires specificity wars and `!important` against third-party CSS.

```css
@layer reset, vendor, base, components, utilities;
@import url("vendor.css") layer(vendor);
```

Unlayered styles beat every layer. `!important` reverses layer order, so an important declaration in `reset` beats one in `utilities`.

**@scope** — `scope`. Retires BEM-style prefixes for donut scoping: `@scope (.card) to (.card-slot) { img { … } }`. Below target, it fails closed: the rules apply nowhere, so keep unscoped base styles that still read correctly.

**:is(), :where()** — `is`, `where`. `:where()` has zero specificity: use it for defaults meant to be overridden. Unlike plain selector lists, `:is()` and `:where()` are forgiving: one invalid selector inside does not drop the rule.

**:focus-visible** — `focus-visible`. Show focus rings for keyboard users only; never remove `:focus` outlines without a `:focus-visible` replacement.

## Color and theming

**Oklab/OkLCh** — `oklab`. Perceptually even lightness: build palettes by varying `L` at fixed chroma and hue. Colors outside the display gamut are clamped, so a high-chroma `oklch()` can look different on sRGB screens.

**color-mix()** — `color-mix`. Retires Sass `lighten()`/`darken()`/`mix()`.

```css
--brand-soft: color-mix(in oklab, var(--brand) 20%, white);
--brand-hover: color-mix(in oklab, var(--brand), black 12%);
```

Two colors only, unless the project's target allows the newer multi-color form; check before writing three arguments. Sass's `lighten()` works in HSL, so results differ from `color-mix()` — compare before claiming identical output.

**Relative color syntax** — `relative-color`. `oklch(from var(--brand) calc(l + 0.1) c h)` derives tokens. Below target, write a static fallback declaration first.

**light-dark() and color-scheme** — `light-dark`, `color-scheme`. Retires duplicated token blocks under `prefers-color-scheme`.

```css
:root { color-scheme: light dark; --surface: light-dark(#fff, #111); }
[data-theme="dark"] { color-scheme: dark; }
[data-theme="light"] { color-scheme: light; }
```

`light-dark()` follows the used `color-scheme`, not the media query. A manual theme toggle must set `color-scheme` on the element, or the toggle changes nothing. It takes colors only, not lengths or images.

**contrast-color()** — `contrast-color`. `color: contrast-color(var(--bg))` returns black or white only. It does not guarantee WCAG contrast for mid-tone backgrounds; check the pair.

**accent-color** — `accent-color`. Often assumed safe; it is not interoperable. Some engines ignore it on some controls or apply it partially. Treat it as cosmetic, never as the only state indicator (checked state must still read without the brand color).

## Typography

**text-wrap: balance** — `text-wrap-balance`. Headings and short captions only; engines cap the number of lines they balance (a few lines: about 6 in Chromium, 10 in Firefox), and long text is left unbalanced. Use the `text-wrap` shorthand, not `text-wrap-style`.

**text-wrap: pretty** — `text-wrap-pretty`. Avoids short last lines in body text. Limited: write it and expect some browsers to ignore it. Cosmetic, needs no fallback, but never claim it works everywhere.

**text-box** — `text-box`. `text-box: trim-both cap alphabetic` trims the line-height space above caps and below the baseline, retiring negative-margin optical alignment in buttons and badges.

**Units lh, rlh, cap** — sizing icons to the text: `inline-size: 1lh`.

## Motion and transitions

**@starting-style and transition-behavior** — `starting-style`, `transition-behavior`. Retires JS that adds a class one frame after insertion.

```css
.toast { transition: opacity .2s, translate .2s, display .2s allow-discrete, overlay .2s allow-discrete; }
.toast:popover-open { opacity: 1; translate: 0; }
@starting-style { .toast:popover-open { opacity: 0; translate: 0 1rem; } }
.toast:not(:popover-open) { opacity: 0; translate: 0 1rem; }
```

- `overlay` in the transition list keeps a top-layer element (popover, dialog) on top while it animates out.
- Below target, the element appears without the entry animation. That is acceptable; do not add JS for it.

**Height to auto** — `interpolate-size`, `calc-size`. Chromium-first. `:root { interpolate-size: allow-keywords; }` lets `height: auto` animate. Elsewhere it snaps; a JS fallback with the Web Animations API is only worth it when the motion carries meaning.

**View transitions** — `view-transitions` (same document), `cross-document-view-transitions` (MPA). Retires FLIP libraries for page and state changes.

```css
@view-transition { navigation: auto; }
.hero-img { view-transition-name: hero; }
@media (prefers-reduced-motion: reduce) { ::view-transition-group(*) { animation: none; } }
```

- Every `view-transition-name` must be unique on the page at capture time, or the transition is skipped.
- The cross-document opt-in must be on both pages, same origin only.
- JS side: see `web-apis.md`.

**Scroll-driven animations** — `scroll-driven-animations`. Retires scroll listeners and IntersectionObserver for progress bars and reveal effects.

```css
@supports (animation-timeline: view()) {
  .reveal { animation: fade-in linear both; animation-timeline: view(); animation-range: entry 10% cover 30%; }
}
```

Gate on `@supports`: without it the animation runs once on load by time, which is wrong, not merely missing. Keep it behind `prefers-reduced-motion: no-preference`.

**Individual transforms** — `individual-transforms`. `translate`, `rotate`, `scale` as separate properties compose without rewriting `transform`, and transition independently.

## Positioning and overlays

**Anchor positioning** — `anchor-positioning`. Retires Popper/Floating UI for tooltips and menus.

```css
.trigger { anchor-name: --info; }
.tip { position: fixed; position-anchor: --info; position-area: top; position-try-fallbacks: flip-block, flip-inline; margin: .5rem; }
```

- Pair with the `popover` attribute so the tip is in the top layer and does not need `z-index`.
- Sub-features reached interoperability at different times; the names changed during standardization (`inset-area` became `position-area`, `position-try-options` became `position-try-fallbacks`). Use the final names only.
- Below target: `@supports (anchor-name: --a)` for the CSS, and a JS positioner (or a tested library) otherwise. A tooltip that renders at 0,0 is a functional failure, not a cosmetic one.

**Popover and dialog styling** — `:popover-open`, `dialog[open]`, `::backdrop`. Older engines did not inherit custom properties into `::backdrop`; set its color directly when the target includes them.

## Scrolling

**Scroll snap** — `scroll-snap`. Carousels without JS. Add `scroll-padding` for sticky headers.

**overscroll-behavior** — `overscroll-behavior`. Often assumed safe; it is not interoperable. Safari ignores it on containers that do not overflow, so a modal or drawer that is shorter than the viewport still scroll-chains. Do not use it as the only body scroll lock; pair it with `overflow: hidden` on the root while the overlay is open (`html:has(dialog[open]) { overflow: hidden; }`).

**scrollbar-gutter** — `scrollbar-gutter`. `scrollbar-gutter: stable` stops layout shift when a scroll lock toggles the scrollbar. Cosmetic below target.

**Carousels with ::scroll-marker / ::scroll-button** — `scroll-markers`. Chromium-first. Ship real buttons and a scroll-snap row; treat generated markers as an enhancement.

## Forms

**:user-valid / :user-invalid** — `user-pseudos`. Retires "touched" state in JS: they match only after the user has interacted or submitted. Use them instead of `:invalid`, which flags empty required fields on page load.

**field-sizing: content** — `field-sizing`. Retires autosize-textarea scripts. Set `min-block-size` and `max-block-size`, or the field can collapse or grow without bound. Below target the field keeps its `rows`; acceptable.

**Customizable select** — `customizable-select`. `select, ::picker(select) { appearance: base-select; }` gives a stylable native select. Limited: the fallback is the native select, which is fully functional. Never replace a native `select` with a div listbox to get the look.

**details-content** — `details-content`. `::details-content` styles and animates the disclosure body; combine with `interpolate-size` for height animation where supported.

## Functions and values

**clamp(), min(), max()** — `min-max-clamp`. Fluid type: `font-size: clamp(1rem, 0.9rem + 0.5vi, 1.25rem)`. Include a `rem` term so user zoom still scales text.

**round(), mod(), rem(), abs(), sign(), trig** — `round-mod-rem`, `abs-sign`, `trig-functions`. Snapping to a grid (`round(up, 100%, 4px)`), radial layouts with `sin()`/`cos()`.

**@property** — `registered-custom-properties`. Typed custom properties make gradients and custom properties animatable, and `inherits: false` stops leaks into descendants. An unregistered fallback still works as a plain custom property; only the animation is lost.

**Typed attr(), if(), random(), sibling-index()** — `attr`, `if`, `random-function`, `sibling-count`. New; check each. `if()` is limited: never put a load-bearing value only inside `if()`. Write the plain declaration first, the `if()` one second, so engines without it keep the first.

**shape(), corner-shape** — `shape-function`, `corner-shape`. Responsive clip paths and squircles. Cosmetic: a rectangle or `border-radius` is the fallback.

## Frontier: Chromium-first, do not depend on

These appear in browser vendor round-ups as if available. Look them up before use, treat them as enhancement only, and say so in the ledger: `reading-flow`, `container-scroll-state-queries`, `scroll-markers`, `interpolate-size`, `calc-size`, gap decorations, `@function`, `@custom-media` (no stable engine), `text-fit`. `margin-trim` is single-engine the other way (not in Firefox); same rule. When the user asks for one of these by name, use it inside `@supports` with a working default.
