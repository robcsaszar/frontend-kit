# Motion

Use this file when adding, changing or reviewing any transition or animation: hover and press feedback, overlays opening, lists entering, page entrances, scroll effects, drag and gesture physics. Load it before writing a `transition`, a `@keyframes` block or a call to a motion library.

Which wait indicators to show and when is covered in `references/states.md`.

Rules below that differ by register say so; the register is decided as SKILL.md Step 2 describes. Any interaction a person repeats (hover, press, toggle, open, navigate) follows product timing in both registers. Showcase pages differ only in one-time entrance sequences on first view and in decorative layers.

## Decide whether to animate

- Name each animation's job: showing a state change, keeping spatial continuity, confirming an input, or avoiding a jarring jump. If none applies, leave it out. Check: list each animation in the change with its job in one phrase.
- When an action happens a hundred or more times a day (keyboard shortcuts, command palette, typing), show the result with no animation. When it happens tens of times a day, keep motion minimal. Occasional events (dialogs, toasts) get normal motion. Rare moments (first run, a milestone) may get more, because the cost of an animation multiplies with use. Check: write the expected frequency next to each animation.
- When an action is triggered by a keyboard shortcut or a command palette, open and close the result instantly, because keyboard users choose speed. Focus rings also appear without transition. Check: grep for `transition` on `:focus-visible` rules; trigger each shortcut and confirm the result appears in the next frame.
- When a decorative moment is proposed (celebration, branded loader, playful empty state), allow two or three per product at most, never in settings, forms, admin tasks or error recovery. It must not lengthen the task or block input, and must still be acceptable at the hundredth view. Check: remove it and ask whether any task got worse; if none did, it stays optional. Also ask whether people would notice and ask for it back: if so it is a signature moment, if not it is polish or decoration and goes first when time is short.
- When choosing where to spend craft, pick the moments where frequency and emotional weight are both high (the first success, the main action), not the ones that are only easy to decorate. Check: name the one or two moments that get the most care and why.

## Durations

| What moves | Product, and any repeated interaction | Showcase first-view entrance |
|---|---|---|
| Press feedback | Starts within 100 ms, runs 100-150 ms | Same |
| Hover color or elevation | 150 ms or less | Same on controls |
| Tooltip | 125-200 ms | Same |
| Dropdown, popover, menu | 150-250 ms | Same |
| Toggle, checkbox, tab change | 150-250 ms | Same |
| Dialog, drawer, sheet | 200-300 ms | Same |
| Large layout change (panel expands, page section reflows) | 300-500 ms | Same |
| Skeleton to content crossfade | About 200 ms | Same |
| Toast | Enter about 250 ms, exit about 200 ms | Same |
| Entrance sequence on first view | No choreographed page load | 600-1200 ms in total |

- When an element leaves the viewport entirely, run the exit at about three quarters of the enter duration, because people have already moved on. Check: compare the two durations in code.
- When travel distance is longer, raise the duration less than in proportion, and stay within the row. Check: read computed `transition-duration` and `animation-duration` on each animated element against the table.
- A project's own motion tokens win over this table. Check: grep for literal `ms` values in component styles that bypass the tokens.

## Easing

| Movement | Curve |
|---|---|
| Entering, or responding to input | Ease-out |
| Moving between two on-screen positions | Ease-in-out |
| Leaving the viewport entirely | Ease-in, at about 75% of the enter duration |
| Continuous indicators (spinner, indeterminate progress) | Linear |
| Color and opacity on hover | Ease-out or the project default |

- When deciding on a custom curve, treat it as optional in product and expected in showcase entrances, because a showcase entrance carries the page's character while product motion needs only consistency. A strong ease-out such as `cubic-bezier(0.16, 1, 0.3, 1)` suits entrances; `cubic-bezier(0.32, 0.72, 0, 1)` suits drawers and sheets. Check: the curve's first 20% covers most of the distance when plotted in the devtools easing editor.
- When choosing a curve for routine UI, leave out bounce and elastic overshoot, because overshoot makes every routine change take longer to settle. Springs with small bounce belong to drag and gesture release only (see below). Check: grep for `cubic-bezier` values with a y above 1 or below 0.
- When an element enters with ease-in, change it to ease-out, because ease-in delays the visible start and reads as lag. Check: grep for `ease-in[^-]` and confirm each use is on an exit that leaves the viewport.

## What to animate

Animate `transform` and `opacity` by default, because the compositor runs them without layout or paint. Never animate `width`, `height`, `padding` or `margin`, because each one reflows the page on every frame and pushes neighbors around. Any other property (`box-shadow`, `filter`, `clip-path`, and `grid-template-rows` for expand and collapse) is allowed only on a small area, and only after you record its frames in the browser and find none over 16 ms. Color-only properties (`color`, `background-color`, `border-color`, `fill`, `stroke`) are exempt from the frame check, because they repaint without layout. Keep blur at 20 px or under, because large blurs drop frames in some engines. Name each property in the transition; `transition: all` is ruled out by the floor in SKILL.md.

Check: grep transition and keyframe rules for `width`, `height`, `padding`, `margin`, `transition: all` and `transition-property: all`. For each other property, record a performance profile with 4x CPU throttling while it runs and look for frames over 16 ms.

To animate height (accordions, expanding rows, a list row collapsing on delete), animate `grid-template-rows` between `0fr` and `1fr`. This is the way to animate height, because `height: auto` cannot be interpolated and a `height` transition reflows every frame. It counts as another property, so check its frames as above:

```css
.panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 250ms ease-out; }
.panel[data-open] { grid-template-rows: 1fr; }
.panel > .inner { overflow: hidden; }
```

## Entrance and exit

- Entrances start from opacity 0 and a scale of 0.95 or more, the floor in SKILL.md; opacity alone loses the sense of origin. Keep slide distances short (about 8 to 20 px). Check: read the starting keyframe or `@starting-style` block.
- When a popover, menu or tooltip opens, set `transform-origin` to the side of the trigger, because the motion should point back at the control that caused it. Dialogs stay centered. Check: open each overlay and confirm the origin in computed styles.
- When several tooltips sit side by side, delay the first one (about 300 to 500 ms), then open neighbors instantly while the pointer moves between them, because waiting again on each neighbor slows scanning a toolbar. Check: hover across a toolbar and time the second tooltip.
- When an element appears on mount, use `@starting-style` instead of a mount flag, and skip the entrance for the default first render, because content that animates in each time a page loads makes people wait to read it. Check: reload the page and confirm default content renders without animating:

```css
.toast { opacity: 1; transform: none; transition: opacity 250ms ease-out, transform 250ms ease-out; }
@starting-style { .toast { opacity: 0; transform: translateY(8px) scale(0.95); } }
```

- When an element exits, remove it from the DOM or set `display: none` only after the exit finishes. For a list row, fade it and collapse it with the `grid-template-rows` technique above, so neighbors close the gap without a jump, because removing early cuts the animation and a sudden jump hides which item went. Check: delete a row and watch the rows below.

- In showcase entrances only, order the first-view sequence by importance: structure and background first, then the headline, then the supporting line, then navigation and secondary items, each starting before the previous one ends. Give each step its own window inside the 600-1200 ms total in the Durations table. Check: list the steps with start and end times; the sum stays within the total.
- In showcase entrances only, a headline may reveal line by line or word by word, with each line offset by 30 to 50 ms and the stagger cap below applying; the full text stays in the DOM and readable at once under reduced motion. Check: select the text with a screen reader or disable animation and read it whole.

## Stagger

- When a group of items enters together, offset each by 30 to 50 ms and cap the whole sequence at 300 ms in product and 800 ms in showcase entrances. For long lists, stagger only the first visible items and show the rest at once, because a long sequence delays the last item past usefulness. Check: multiply the offset by the staggered count.
- When staggering, keep every item clickable as soon as it is visible, because blocking input during a sequence turns decoration into a wait. Check: click the first item while the sequence is still running.

## Interruption and physics

- When an element can be retriggered quickly (hover, toggle, open and close), use transitions, because a transition reverses from its current value while keyframes restart. Check: hover in and out rapidly and watch for jumps.
- When using a motion library, confirm it can retarget an animation in flight. Check: reverse an open animation halfway and look for a snap.
- When something is dragged or thrown, use a spring for the release with bounce between 0.1 and 0.3, and bounce 0 for small state swaps, because a spring carries the release velocity where a fixed curve restarts from rest. Check: release a drag at speed and confirm the motion continues in the same direction without a pause.
- When a gesture dismisses something, decide on release velocity as well as distance (dismiss above about 0.11 px per ms), because a quick flick expresses intent over a short distance. Apply rubber-band resistance past the bounds, snap back if released before the threshold, capture the pointer with `setPointerCapture`, and ignore extra pointers once a drag begins. Check: flick a sheet quickly over a short distance and confirm it dismisses.

## Scroll effects

- When considering parallax, scroll-driven animation or a smooth-scroll library, use them only on showcase pages and only on decorative layers, never on text or controls, and turn them off under reduced motion, because scroll-linked movement causes motion sickness in some people. Never change native scroll speed or direction, and never trap the scroll position, in either register. Check: scroll with a trackpad and a keyboard (Page Down, Space) and confirm every position is reachable at the person's pace.
- When revealing elements as they scroll into view, start them visible and hide them only once the effect is known to run, because content hidden for an effect that never runs is lost. Check: disable JavaScript or the scroll-timeline feature and confirm all content is visible.

## Hover and cursor

- When styling hover in product UI, change color or elevation only, within 150 ms. For a lift, move the element with `transform` (2 px or less) or fade in a shadow drawn on a pseudo-element with `opacity`; do not transition `box-shadow` itself, because a hover runs on every pass of the pointer and the shadow repaints its whole area on every frame. Showcase pages may use larger transforms on decorative, non-control items; controls keep product hover, because large hover motion on a control slows pointing at it. Where hover rules may apply at all is covered in `references/states.md`. Check: list hover rules that use `transform` and confirm none moves a product control more than 2 px.
- When styling press, scale to about 0.97 (between 0.95 and 0.98); the scale applies to children, which is intended, because shrinking confirms the press under the finger or cursor. Skip press scale on controls driven by keyboard shortcuts. Check: read the `:active` rule.
- When a custom cursor is requested, keep the native cursor. A showcase page may add a decorative follower on fine pointers only (`@media (pointer: fine)`), and the system cursor stays visible over every interactive control, because a cursor drawn by script trails the real pointer and hides the cues controls give. Check: grep for `cursor: none`.

## Reduced motion

- When the person has asked for reduced motion, remove movement and parallax, keep opacity changes, and keep any feedback that says a state changed (a fade on a saved badge, a progress bar filling, a slower spinner), because the setting asks for less movement and still needs the information. Check: emulate `prefers-reduced-motion: reduce` in devtools and walk the feature; every state change is still visible.

```css
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .drawer, .toast { transform: none; transition-property: opacity; }
}
```

- When an animation loops forever or autoplays video, give it a pause control and stop it under reduced motion. Never flash content more than three times per second. Check: find every `infinite` iteration count in the CSS.

## Performance

- When an effect is expensive or runs constantly, isolate it inside a leaf component so its updates do not re-render parents, apply `contain` to its container, and pause it when off screen, because hidden animation still spends frames and battery. Check: profile with the component visible and scrolled away.
- When animating in JavaScript, write full `transform` strings and let the library hand off to the compositor; in drag and scroll handlers, write `transform` on the moving element directly, because setting a custom property on a parent forces style recalculation for every descendant. Use one animation library per component tree. Check: in a drag profile, style recalculation stays small.
- When using `will-change`, set it only on an element about to animate and remove it when the animation ends, because each promoted layer costs memory. Check: grep for `will-change` in static styles.
- When debugging motion, slow animations 2 to 5 times in the devtools animations panel and step frame by frame, because defects in a 200 ms transition are too fast to see at full speed. Test gestures on a real device, because emulation misses touch latency.

## Done when

- Every animation in the change has a named job and a frequency, and shortcut-driven actions do not animate.
- Every duration and curve matches the tables, or a project token.
- Only `transform` and `opacity` animate by default; nothing animates `width`, `height`, `padding` or `margin`; any other property covers a small area and its frames were checked in a throttled profile.
- Height changes use the `grid-template-rows` technique.
- Staggers stay within their cap.
- Reduced-motion emulation removes movement and keeps every state change visible.
- No scroll effect changes native scrolling, and the native cursor shows over every control.
