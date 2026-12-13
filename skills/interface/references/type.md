# Type

Load this file when you choose typefaces, set a type scale, or fix text that reads poorly: sizes too close together, lines too long, cramped leading, numbers that jitter, text that shifts when the web font arrives. It covers choice, pairing, size, measure, leading, tracking, alignment, numerals, responsive sizing and font loading.

Rules below that differ by register say so; the register is decided as SKILL.md Step 2 describes.

## Choosing faces

If the project's design context names typefaces, use them and stop here, because the brand decision has already been made.

- Product screens may use the system font stack or a neutral sans, because people read them for hours and a familiar face costs no download.
- Showcase display type gets a face chosen for this project. Write three words that describe the brand as if it were a physical object. List the three faces you would reach for first, and set them aside, because the first reach is what every similar page already uses. Pick a face from a real type catalog that fits the three words, and confirm it is not one of the three you set aside or the face you used on the previous project. Do not keep a fixed list of replacements, because a fixed list becomes the next default.
- Watch for reflex mappings: warmth does not require a serif, an expensive feel does not require this year's fashionable serif, a children's product does not require rounded letters, and a brief that asks for something current does not require a geometric sans. Use a monospace face for code and technical data only, since as decoration it reads as a costume.
- For dense UI text at 13-14 px, use a sans or a serif drawn for screens, because fine serifs and high stroke contrast break up at small sizes. High-contrast faces belong at display sizes.

Judge a body-face candidate on real content (no placeholder text) at 14, 16 and 18 px and at 200% zoom. It passes when it has a generous x-height; open shapes in a, e, c and s; low or medium stroke contrast; distinct forms for I, l and 1, for O and 0, and for rn and m; an even gray texture when you squint at a paragraph; regular, italic, bold and bold italic; tabular figures if the product shows data; and full glyph coverage for every language the product ships. A UI face must also keep even, legible stems at 13-14 px and have well-spaced capitals. A headline face must still hold together at about 24 px. Also check kerning on awkward pairs (AV, To, rn, a quote beside a letter) and that small sizes render evenly with hinting on a low-density screen.

## Pairing and weights

Use at most two families plus a monospace face, because each extra family adds a download and a rule nobody remembers. Check: list the distinct computed `font-family` values on the page; expect one or two plus mono.

Choose the body face first, then pick a second face that contrasts with it. A superfamily, or faces drawn by one designer for each other, is the safe shortcut. When unsure, use one family and vary weight, size, case and color instead. Test a pairing by swapping the headline and body roles, viewing it in the real layout and squinting; if either role breaks, change the pair. Common failures: two competing personalities, one face much heavier than the other at the same size, a script face used for more than a short accent, and faces from clashing eras.

When you do pair, make the faces differ clearly on one axis (serif against sans, condensed against wide, heavy against light) and agree on the others (proportions, era, x-height), because two near-identical neutral sans faces look like a mistake and two loud display faces fight. In product screens, keep display faces out of labels, data and controls.

Load three or four weights, each with a named role (body, emphasis, heading, display). Body text is 400 or heavier; emphasis is 600-700; weights under 300 appear only at display sizes, because thin strokes vanish at small sizes on low-density screens. Use standard properties (`font-weight`, `font-stretch`, `font-style`) on variable fonts before `font-variation-settings`, and set a custom axis only when no standard property covers it. Keep italic and bold files that the content uses for emphasis, even when the font budget is tight. Check: list distinct computed `font-weight` values and match each to a role.

## Size and scale

Running text and phone inputs follow the 16 px floor in SKILL.md. Above and below it: reading-heavy pages and phone reading views do well at 17-18 px; do not shrink text on phones, because people hold phones closer and expect the same text size they get in other apps. Dense tables, metadata and secondary labels may use 14 px. Nothing goes below 12 px. Set sizes in `rem` so the text size a person sets in the browser applies. Check: computed `font-size` of the smallest text on the page, and grep the CSS for `font-size` in `px`.

Build sizes from one ratio. Product screens use 1.125-1.25 between steps. Showcase pages keep the same body scale and add display sizes at least four times the body size on desktop, sized fluidly between breakpoints. About five sizes cover most product screens:

| Role | Product size |
|---|---|
| Caption, metadata | 0.75-0.875rem |
| Secondary text, table cells | 0.875rem |
| Body | 1rem |
| Subheading | 1.25rem |
| Page heading | 1.5-2rem |

Sizes one pixel apart (14, 15, 16) blur the hierarchy and should merge into one step. Check: list the distinct computed font sizes; a product screen has six or fewer.

## Leading, measure and tracking

Line height depends on size, not on register. Use unitless values so they scale with the font size.

| Text | Line height |
|---|---|
| Running text | 1.5-1.7 (long-form reading up to 1.8) |
| UI labels, table cells, single-line controls | 1.3-1.4 |
| Headings | 1.1-1.3 |
| Display type above about 64 px | 0.9-1.1 |

Wider columns need more leading and narrow columns less, because the eye has further to travel back to the next line. Light text on a dark background needs 0.05-0.1 more line height and about 0.01em more tracking, because bright strokes bleed into the dark around them; with a variable font you may also drop body weight slightly (400 to about 350). At display leading under 1.0, check a screenshot for descenders touching the ascenders of the next line.

Keep reading text to 45-75 characters per line, about 65 on desktop and 35-50 on phones. Set the cap with `max-width` in `ch`. A `ch` is the width of the zero glyph, so the real count varies by face; count the characters of a rendered line in a screenshot to confirm. Data tables may run wider. Check: computed `max-width` of text containers and a character count of the longest rendered line.

Tracking runs opposite to size. Use `em` so it scales.

| Text | Letter spacing |
|---|---|
| Display and hero | -0.02em to -0.05em |
| Headings | -0.01em to -0.02em |
| Body | 0 |
| Small text, 12-13 px | +0.01em |
| All-caps labels | +0.05em to +0.12em |

Check: computed `letter-spacing` per text role.

## Alignment, spacing and wrapping

- Justify only when you also set `hyphens: auto`, a correct `lang` attribute and a wide measure, because justified text without hyphenation opens uneven gaps between words. Centering is covered in references/layout.md.
- Make the gap above a heading larger than the gap under it (about 1.5em above, 0.5em below), so a heading attaches to the text it introduces. Remove the top margin on the first heading in a container. Check: computed `margin-top` is larger than `margin-bottom` on headings.
- Apply `text-wrap: balance` to headings and short centered text, so a single word does not sit alone on the last line. Apply `text-wrap: pretty` to body paragraphs. On showcase pages, set display headline breaks by hand for each breakpoint. Check: screenshot headings at the widths in references/inspect.md and look for a single word on the last line.
- Set paragraph spacing at about one line (0.75-1em) with no first-line indent, indent lists by about 1.5em with 0.25-0.5em between items, and give blockquotes an indent or a rule plus a distinct style, not a different size alone.
- Hang the opening quote mark of a display quotation outside the text edge so the letters align.
- Set `text-underline-offset` around 2px on underlined links so the line clears descenders. Which cues a link needs is covered in references/states.md.

## Numerals and typographic details

- Use tabular figures (`font-variant-numeric: tabular-nums`) for counters, prices, timers, scores and numeric columns, because proportional digits change width and make changing numbers jitter and columns misalign. Phone numbers and version strings do not need them. Check: grep the CSS for `tabular-nums` on numeric styles, or watch a live counter for horizontal movement.
- Use lining figures in tables, `diagonal-fractions` for amounts such as recipe quantities, and `font-variant-ligatures: none` in code blocks.
- Use curly quotes and apostrophes (U+201C, U+201D, U+2019) in rendered text, not straight ones. Use oldstyle figures or small caps for acronyms in running prose only when the face has them and numbers do not need to align.
- Use a true minus sign (U+2212) for negative numbers, because a hyphen is shorter and sits at the wrong height.
- Set `font-optical-sizing: auto` for variable fonts that have an optical size axis.

## Responsive type and text scaling

Size fluid text with `clamp(min, preferred, max)`, where the preferred value is a `rem` term plus a `vw` slope. Never use a bare `vw` size, because it ignores the browser text setting and grows without limit. Keep the maximum at most 2.5 times the minimum, or zoom stops enlarging the text in step.

Derive the slope from the size you want at the smallest and largest viewport. For a heading going from 32 px at a 320 px viewport to 56 px at 1440 px, the slope is (56 - 32) / (1440 - 320), about 2.143vw, and the `rem` term is 32 - 0.02143 x 320, about 25.1 px:

```css
h1 { font-size: clamp(2rem, 1.571rem + 2.143vw, 3.5rem); }
```

- Product screens keep body text and headings on a fixed `rem` scale, because a fluid heading shrinks badly when the same component sits in a narrow sidebar. Showcase pages may make headings and display type fluid; body text stays fixed in both registers.
- Check: compute the size at each width in references/inspect.md; body text never falls under 16 px and no heading overflows its container at 320 px.

At 200% zoom and with the browser text size at its largest, nothing is clipped, nothing overlaps and no action is hidden. Check: the two text-size tests covered in references/inspect.md.

## Font loading

Keep the total font payload under 200 KB, under 100 KB for a fast page, and each weight under about 50 KB. Subset with `unicode-range` to the scripts the product ships, without dropping characters real users type in names and addresses. One variable font is worth it at three or more weights; one or two static files are fine below that. Check: in the network panel, filter by font and add up the transferred bytes.

Choose `font-display` by role:

| Situation | Value | Reason |
|---|---|---|
| Text faces | `swap`, with a metric-adjusted fallback | Text shows at once and the swap barely moves it |
| Layout shift must be zero and the fallback is acceptable | `optional` | The web font is used only if it arrives within about 100 ms |
| Any face | never `block` | Text stays invisible for up to three seconds on slow networks |

Adjust the fallback so its metrics match the web font, which keeps lines from reflowing at the swap. The numbers below are placeholders; compute the real values for your font pair with a fallback-metrics tool:

```css
@font-face {
  font-family: "Body Fallback";
  src: local("Arial");
  size-adjust: 104%; ascent-override: 92%; descent-override: 24%; line-gap-override: 0%;
}
body { font-family: "Body", "Body Fallback", system-ui, sans-serif; }
```

Check the web license of every face before shipping it: it must allow self-hosting or the service you use, and cover the page views and domains.

Preload only the faces that render above the fold, at most two or three, with `as="font"`, `type="font/woff2"` and `crossorigin`, because each preload competes with the page's first render. Check: record a page load with network throttling in the performance panel; text is readable from the first paint, and the font swap moves no line.

## Done when

- The page uses one or two families plus mono, and every weight loaded has a named role.
- Nothing is under 12 px, and sizes are in `rem`.
- The distinct computed font sizes follow one ratio, with no two sizes one pixel apart.
- Line height and letter spacing match the tables above for each text role.
- Text containers cap reading lines at 45-75 characters.
- Numeric columns, counters and prices use tabular figures.
- At 200% zoom and with the browser text size at its largest, nothing clips, overlaps or hides an action.
- Fonts total under 200 KB, never use `font-display: block`, and a throttled load shows readable text with no visible shift.
