# Layout

Load this file when you build or change the structure of a screen: what comes first, how much space sits between parts, how wide things get, and how the layout changes with viewport width and input type. It also covers navigation, tables and basic charts, touch targets and safe areas. Type, color and interaction states have their own reference files.

Rules below that differ by register say so; the register is decided as SKILL.md Step 2 describes.

## Hierarchy

Each screen serves one main intent. Make the element that serves it the first thing the eye reaches, because a person decides within a second or two whether they are in the right place. Check: apply `filter: blur(6px)` to the page root and take a screenshot. The primary element and the second level must still be separable as shapes.

You have five levers: size, weight, color contrast, position and surrounding space. Between two adjacent levels, change one or two of them, and keep all of them for the single top element. A size ratio of 3:1 or more reads as a clear step on its own; below 2:1 you need a second lever such as weight (bold against regular, since medium against regular is too faint to count). Try space and weight first and add size or color only if those are not enough, because each extra lever adds visual noise. Check: for each pair of adjacent levels, read the computed `font-size`, `font-weight` and `color` and count how many differ.

Run a grayscale pass as well: apply `filter: grayscale(1)` and screenshot. If the levels collapse, color alone was carrying the hierarchy.

- When a view has several actions, give exactly one a filled background and make the rest outlined, muted or text-only, because two filled buttons compete for the first glance. Check: count elements with a solid accent background per view; expect one.
- When an action is destructive but routine (remove a row), keep its trigger quiet, for example red text, and use the strong filled red only on the confirm step. Prominence follows how much the action matters at that moment, and a loud trigger on every row drowns the rest.
- Prices, fees, renewal terms, cancellation and opt-outs are never de-emphasized below body text, as covered in references/copy.md.
- Labels, column headers and metadata recede (smaller, lighter or muted) and the values they describe lead (heavier or darker), because people came for the values. Check: the value is larger, heavier or darker than its label.
- Start with more space than looks necessary and remove it step by step, because most first drafts are too dense.

## Spacing

Use one spacing scale with 4 px steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. An 8-only scale is too coarse, since 12 comes up constantly in controls. Check: collect computed spacing and confirm every value is on the scale.

```js
const seen = new Set();
for (const el of document.querySelectorAll('body *')) {
  const s = getComputedStyle(el);
  for (const p of ['paddingTop', 'paddingLeft', 'marginTop', 'marginBottom', 'rowGap', 'columnGap']) seen.add(s[p]);
}
console.log([...seen].sort((a, b) => parseFloat(a) - parseFloat(b)));
```

Space between groups must be at least twice the space inside a group, because proximity is how people tell what belongs together, and equal gaps everywhere flatten the grouping. Check: measure the gap between two items in one group and the gap to the next group from bounding boxes; the ratio is 2 or more.

Starting values that work in most product interfaces:

| Context | Value |
|---|---|
| Icon to its label | 4-8 px |
| Related siblings (label and field, list items) | 8-12 px |
| Menu item padding | 8 px by 12 px |
| Table cell padding | 12 px by 16 px (packed data tools: 8 by 12) |
| Card padding | 16-32 px |
| Blocks inside a card or panel | 24 px |
| Page sections, product | 48-64 px |
| Page sections, showcase | 96-160 px, or fluid up to about 20vh |
| Screen-edge margin on phones | 16-20 px |

- Product screens keep one compact density across breakpoints and adapt by structure (collapse a sidebar, reflow a table). Showcase pages may use fluid spacing such as `padding-inline: clamp(1rem, 5vw, 3rem)` and alternate dense and sparse sections. Both draw values from the same scale.
- Data-heavy tools may go packed: dividers in place of boxes, the smaller cell padding, tabular numerals. Do this only when people scan many rows, because packed layouts tire people who read rather than scan.

## Width, grid and containers

Cap product page content at about 1280-1440 px with `max-width`. On showcase pages, let backgrounds and images run full width while reading content stays inside a container. Reading width is covered in references/type.md. The 320 px no-scroll value is the floor in SKILL.md; check it at every width in references/inspect.md with `document.documentElement.scrollWidth > document.documentElement.clientWidth`, and confirm no content touches the screen edge on phones.

- For card collections, use a self-sizing grid so you need no breakpoints: `grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr))`. The `min()` keeps a single column from overflowing on a 320 px screen.
- When a component appears in slots of different widths (sidebar and main column), give its wrapper `container-type: inline-size` and adapt it with container queries, because the viewport width says nothing about the slot. Check: resize the parent, not only the window.
- Give flex and grid children that hold text `min-width: 0` (and `min-height: 0` in grid rows) and add `overflow-wrap: anywhere` for long tokens such as URLs, because the default minimum lets one long word push the whole row past its container. Check: feed a 200-character unbroken string and look for horizontal scroll. The full set of edge values to test is covered in references/states.md.
- For full-height sections, use `min-height: 100dvh`. Plain `100vh` is taller than the visible area on mobile browsers while their toolbar shows, so the bottom of the section hides behind it.
- Keep left edges on a small set of x positions. Check: collect the `left` of the bounding boxes of the main visible blocks; a handful of distinct values means a grid is working, a long tail means it is not.

On editorial showcase pages, use a 12-column grid with fluid gutters and three named tracks: content, wide and full. A grid break may not cost wayfinding: navigation, headings and the first action stay where people expect them.

Box content in a card only when the item is distinct, actionable or compared side by side; separate a plain group with space, a divider or a top border, because a box around everything removes the contrast that makes a box mean something. Never put a card inside a card; flatten the inner one to a section with a heading. In feeds, vary treatment (one featured item larger) instead of repeating identical tiles. Check: search the DOM for a bordered or shadowed box nested inside another.

On showcase pages, a deliberate grid break (an offset title, an image bleeding past the container, text overlapping an image) is allowed when you can justify each break in one phrase and the base grid stays visible. Product screens do not break the grid.

## Alignment

Center only blocks of three lines or fewer, such as a short headline, a hero with one action, or an empty state, because centered multi-line text moves the start of every line and the eye loses its place. Check: for centered blocks, element height divided by line height is 3 or less.

Fix optical misalignment only when a screenshot shows it. Buttons with an icon and text usually need about 2 px less padding on the icon side, a play triangle needs a nudge toward its point, and text with zero margin next to a rule can look indented by about 0.05em.

## Forms and dialogs

- Keep simple forms to one column 300-500 px wide, because a second column gets skipped. Put two fields on one row only when they form a natural pair (first and last name, city and postal code).
- Order fields and sections in the order people think of the task or the thing (street, city, region, postal code; plan, then payment, then review), not in the order of the database.
- Size each input to its expected content, because the width tells people what to type: postal code about 8ch, phone about 15ch, email about 30ch, street address full width. Label and validation behavior is covered in references/states.md.
- Size dialogs by content: confirmation 400-500 px, form 500-600 px, rich content 600-800 px with `max-height: 80vh` and scrolling inside the body. Put the primary action at the end of the action row. Check: computed width and max-height of the dialog element. When to use a dialog at all is covered in references/states.md.
- Below about 600 px viewport width, present dialogs and choice menus as full-width bottom sheets, because a centered box at that width leaves no room for its content and puts the actions out of thumb reach.

## Controls next to what they change

- Put a control next to the thing it changes, because people look where the effect will appear. Give a setting with a visible result a live preview beside it, and group related triggers (filter, sort, view) together.
- Make a control's direction match its effect: up for more, right for forward or later, and a set of controls laid out like the things they address.
- Keep conventional positions: primary action at the end of the action row, cancel beside it, destructive action apart from both. Check: cover the labels; each control's place should still suggest its job, or it carries a visible label.
- Force a sequence only for dependent steps; leave independent steps open in any order.

## Navigation and wayfinding

Offer two to five top-level destinations. When there are more than five, restructure (merge, demote, cut) before you add an overflow menu, because items behind "more" are rarely found. Check: count the top-level items.

- On desktop, show navigation persistently with text labels. On phones, put the two to five primary destinations in a bottom bar and use a drawer only for secondary items, because a hidden primary destination gets used less and the bottom of the screen is where the thumb rests.
- In a content-heavy product (many items, documents, products), show a search field in the persistent header, not behind an icon on desktop.
- Choose the option surface by count: up to about 6 choices in a menu or popover, 7-12 in a scrollable menu or phone bottom sheet, more in a full selection view with search.
- Master-detail collapses to one column on narrow widths; show a placeholder in an empty detail pane and keep the selection on resize.
- Make the page title match the navigation label. For drill-down deeper than two levels, show a back control labeled with the parent's title, or breadcrumbs. Check: from any screen, the current location is readable and one action returns to the parent.
- Make the browser back button work. Each step of a flow, each full-screen sheet and each filter that changes what is shown gets a history entry or a URL state. Check: walk a flow, press back, and land on the previous view with its state intact.
- Each top-level section keeps its own state (scroll position, open item). Selecting the current destination again returns it to its start.
- Keep the same structure and the same core functions at every width. Hiding a function on phones or reordering the information architecture between breakpoints breaks the person who switches devices.
- When content scrolls horizontally (galleries, carousels), show a peek of the next item and use scroll snap. Items about 80vw wide on phones and 40vw on desktop give a visible peek. Pinned and sticky sections must release. Native scroll behavior is covered in references/motion.md.

## Tables, lists and charts

- In tables, end-align numbers with a fixed number of decimals and tabular numerals, so digits line up by place value, and make the header sticky in long tables. Check: computed `text-align` on numeric cells is `end` or `right` and `font-variant-numeric` includes `tabular-nums`.
- On narrow screens, either stack each row as a labeled block (labels from a `data-label` attribute) or scroll the table inside its own container with a sticky first column and a visible edge cue. Stack when people read one record at a time; scroll when they compare columns. Check at 375 px: the page itself has no horizontal scroll.
- Choose the chart by the question. Trend over time: line. Comparing categories: bars, sorted by value unless the order is natural. Part of a whole: stacked bar, or a pie only up to about five slices. Two measures against each other: scatter. A single number with its change beats a chart.
- Keep charts honest: bars start at zero, no 3D, no dual axes (stack two charts instead), at most about five lines before you mute all but one series or split into small multiples, and the same scale across charts people compare.
- Annotate the point: mark events and thresholds with a labelled reference line and call out the key finding in a short phrase on the chart.
- When a chart sits in a screen, reserve its box with `aspect-ratio` or a fixed height, and size it from its container's width, not the viewport, because a chart that sizes itself after the data arrives shifts the layout, and a chart in a sidebar gets a fraction of the window. Check: at 320 px the chart fits its container and its axis labels do not overlap.
- Label series directly at line ends or on the bars, so nobody needs a legend to read them. Series color and contrast are covered in references/color.md.
- Give every chart a text summary or a table of the same data, because a screen reader gets nothing from the drawing. Check: the summary or table exists in the DOM.
- Order dashboards as headline metrics first (about four, each with value, label and change), then the main trend chart, then supporting charts and the detail table.
- Truncate only navigation items, fixed-width table cells and card titles, with a single-line ellipsis or a two-line `line-clamp`, and expose the full text on hover and focus. Never truncate body text, error messages, search results or values people act on, because those are the information people came for. Check: grep for `text-overflow` and `line-clamp` and confirm each target is on the allowed list.

## Responsive behavior

- Detect the input, not the device. Increase padding under `@media (pointer: coarse)`, because touch screens on laptops and pointers on tablets break device guesses. Gating hover styles is covered in references/states.md.
- For print, hide navigation and interactive controls, print link URLs after the link text, and avoid page breaks inside table rows and figures. For HTML email, use a single column at most 600 px wide, table layout and inline styles.
- Browser emulation does not reproduce real touch, CPU speed, font rendering or the on-screen keyboard. When you could not test on a device, say so in your report.

## Touch targets, safe areas and thumb reach

The target sizes are the floor in SKILL.md. Two additions: use 48 px when the product mainly targets Android, and make list rows at least 44 px tall on touch layouts. Check: in a 375 px viewport, list the interactive elements under the minimum with the target-size snippet covered in references/inspect.md.

When the visible icon is smaller than the target, enlarge the hit area without changing the look, and keep the enlarged area from overlapping its neighbor:

```css
.icon-button { position: relative; }
.icon-button::after { content: ""; position: absolute; inset: -10px; }
```

Keep controls out of the notch, the status area and the home indicator zone. Opt in to the full screen with `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` and pad fixed bars with the inset, keeping a floor for devices that report zero: `padding-bottom: max(16px, env(safe-area-inset-bottom))`. Only backgrounds and decoration extend under these zones. Check: emulate a notched phone in portrait and landscape; no control sits under the cutout or the home indicator.

On phones, put the primary action and the primary navigation in the lower half of the screen, where a thumb reaches without a grip change, and keep rare or destructive page-level actions away from that zone. Long forms on phones get a sticky bottom action bar. Check: in a 375 by 812 screenshot, the controls for the main task sit below the vertical midpoint.

## Gestures and zoom

Do not override edge-swipe back, pull-to-refresh or pinch zoom, because people rely on them everywhere. Never ship `user-scalable=no` or `maximum-scale=1` in the viewport meta tag, since it blocks people who zoom to read, and contain a custom pull-to-refresh with `overscroll-behavior` so it does not fight the browser's own. Check: grep the HTML for `user-scalable` and `maximum-scale`, and swipe from the screen edge on a page with custom gestures.

Hint at a hidden gesture with a partial reveal (a peeking edge) or a one-time cue when the person stalls. During a drag, show a preview of the item and highlight every valid drop target.

Treat every gesture (swipe a row to delete, long press for a menu, drag to reorder) as an accelerator and give the same action a visible control, because a gesture with no visible cue is found by few people. Give swipeable rows a visible delete button and draggable items a grip mark with a `grab` cursor. Check: list every gesture handler in the code and find the visible control that does the same thing.

## Done when

- A blurred screenshot and a grayscale screenshot both still show the primary element and the second level.
- Each view has one filled primary action.
- Every computed padding, margin and gap is on the spacing scale, and gaps between groups are at least twice the gaps inside them.
- No horizontal page scroll at the widths in references/inspect.md, at 200% zoom, or in phone landscape.
- No card is nested in a card, and centered text blocks are three lines or fewer.
- Top-level navigation has two to five items, the current location is readable, and browser back returns to the previous view.
- Every touch target meets the floor in a phone viewport, and no control sits under a safe-area inset.
- Tables end-align numbers with tabular numerals; every chart reserves its box, labels its series directly and has a text or table alternative.
