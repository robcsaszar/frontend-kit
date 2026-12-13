# Color

Load this file when you build or change a palette, assign colors to roles, check contrast, add or fix a dark theme, show status, or set up depth with borders, shadows and layers. It also covers images and icons, because both carry color and contrast decisions.

Rules below that differ by register say so; the register is decided as SKILL.md Step 2 describes.

## Palette shape by register

On product screens, build a neutral ramp of 8-10 steps, one primary hue with its own ramp, and status hues for success, warning, danger and info. Use the primary hue only for the primary action, links, selection, focus and the current state, because color that appears everywhere stops pointing at anything. Status hues appear only to signal status; they are not extra accents. Inactive controls stay neutral. Keep the neutrals in one family, since warm and cool grays side by side look like two products. Check: list the distinct hues in computed colors on a screen and name the role of each.

On showcase pages, use two or three colors and one accent, and keep the accent to calls to action, links and one detail. Pick a coverage strategy before you pick colors:

| Strategy | What it looks like |
|---|---|
| Accent only | Tinted neutrals, accent on at most about 10% of the screen |
| One dominant color | One saturated color covers 30-60% of the screen |
| Several roles | Three or four colors, each with a named job |
| Colored surface | The page background itself is the brand color |

On showcase pages with distinct chapters, a section may shift its background and accent as a chapter marker, as long as every shift stays inside the chosen palette and keeps contrast. Set `::selection` to a brand tint with readable text on every background.

Name a concrete reference for the palette first (a photograph, a material, a place tied to the subject), because a palette chosen without one drifts toward safe beige. Checks for a generic template look are covered in references/direction.md. Check: estimate the accent's share of a full-page screenshot against the chosen strategy.

## Building ramps

Work in OKLCH, because its lightness channel matches perceived lightness and equal steps look equal; in HSL a yellow and a blue at the same lightness look far apart. Run each ramp from near-white (L about 0.97) to near-black (L about 0.2) and lower the chroma toward both ends, because high chroma at the extremes looks harsh and often falls outside the screen gamut. Use the 50-100 steps for subtle backgrounds, 500-600 for filled primary actions, and 700-900 for text on light surfaces.

```css
:root {
  --blue-50: oklch(0.97 0.02 250);
  --blue-500: oklch(0.58 0.16 250);
  --blue-900: oklch(0.28 0.07 250);
  --gray-50: oklch(0.98 0.005 250);
  --gray-900: oklch(0.21 0.01 250);
}
```

When you lighten a shade, rotate its hue a little toward yellow and raise lightness; when you darken it, rotate toward blue or red, because a shade that changes only in lightness looks washed out or muddy. Work in grayscale first and add color last.

Tint neutrals toward the project's brand hue with chroma about 0.005-0.015. Do not default to a warm tint or a cool tint, and do not pick blue or orange as the brand hue by reflex; the hue comes from the project.

Avoid pure black and pure white for large surfaces and body text, because that pair is the harshest a screen can show and makes long reading tiring. On light themes, keep body text in the dark gray range (about `#111827` to `#374151`); on showcase pages, near-black about `#0a0a0a` and off-white about `#fafaf9` work. Thin image outlines at low opacity may use pure black or white. Check: grep the CSS for `#000`, `#fff`, `black`, `white`, `rgb(0, 0, 0)` and `rgb(255, 255, 255)` on surfaces and text.

## Tokens and roles

Components reference semantic role tokens (`text-secondary`, `surface-raised`, `on-accent`), never ramp steps, so a theme switch redefines only the role layer.

Define each text tone as an explicit color, not as low alpha on one base color, because alpha text takes its contrast from whatever sits behind it and cannot be checked once. Use alpha for overlays, hover and press tints, focus rings, scrims and image outlines, where the effect is meant to adapt to the background. The tertiary tone still passes the text floor when it carries information.

When text sits on a colored background, use a shade of that background's hue for secondary text, because neutral gray on color looks dirty and usually fails contrast.

## Contrast

The ratios are the floor in SKILL.md. What the floor leaves open:

- Placeholders and tertiary text that informs count as text. Chart marks count as non-text. A stricter target uses 7:1 for text.
- Reference points on white: `#9ca3af` is about 2.5:1 and fails for text; `#6b7280` is about 4.8:1 and passes; `#374151` is about 10:1. Light hairline grays such as `#d1d5db` are about 1.5:1, which is fine for a decorative divider but too faint to mark the edge of an input. Give inputs a border near the 500 step, or a filled background that differs from the page by 3:1.
- Text inside a disabled control is exempt, but a disabled control whose value or reason the person must read is not.

Check: measure every text and background pair, including placeholders, text over images, hover and focus states, and both themes, with the procedure covered in references/inspect.md.

The floor rules out meaning by color alone. The usual repairs: an error color plus an icon, text and `aria-invalid="true"`; underlined links in body text; directly labeled chart series. The pairs that fail most often are red against green as the only difference, blue on red, yellow text on white and thin light text over photographs. Check: use the browser's vision-deficiency emulation (protanopia, deuteranopia, tritanopia, achromatopsia) and confirm every state and series can still be told apart.

Test the high-contrast settings as well. Under `forced-colors: active` the browser replaces your backgrounds and shadows, so draw control edges and focus indicators with `border` or `outline` (a transparent outline becomes visible there). Under `prefers-contrast: more`, raise secondary text and borders one or two ramp steps. Check: emulate both media features and screenshot a form.

## Status color

Colors and symbols carry local meaning: red means luck or joy in some places, white mourning in others, and a check mark or thumbs up can read as negative. When the product ships to several regions, pair color with a word or icon and review the meanings per region.

Never use red for a non-destructive primary action, because people learn that red means loss.

Each status hue needs three shades: a tinted background (50-100 step), a text shade that passes 4.5:1 on that background, and an icon or border shade that passes 3:1. Yellow and amber text fail on white (`#eab308` is about 1.9:1), so set warning text in a dark amber (`#a16207` is about 4.9:1) and keep the bright amber for the icon and the tint. Check: measure text against its own tinted background, not against the page.

Semantic color is not visual weight; the prominence of a destructive action is covered in references/layout.md. Wording for status messages is covered in references/copy.md.

## Dark theme

A dark theme is designed separately, never produced by inverting the light one:

- Base surfaces sit at OKLCH lightness about 0.15-0.2 (roughly `#09090b` to `#18181b`), never pure black, because bright text on black smears and pure black shows motion trails on OLED screens while scrolling.
- Show elevation with lighter surfaces (about three steps, for example L 0.18, 0.22 and 0.26), because shadows barely show on dark backgrounds. A 1px border may help a raised surface.
- Primary text is off-white (about `#fafafa`); secondary text about `#a1a1aa` passes at about 6.9:1 on `#18181b`.
- Keep the brand hue and chroma, and move accents to a lighter step (about 400-500) with slightly lower chroma, so they do not glow.
- Dim photographs slightly with `filter: brightness(0.9)`. Light-on-dark type adjustments are covered in references/type.md.

Add a dark theme only when one exists or is requested. When it does, follow `prefers-color-scheme` by default, offer light, dark and system, and persist the choice.

Set `color-scheme: light dark` on `:root` so form controls and scrollbars follow the theme. Apply a stored theme choice before first paint (a small inline script in the document head), because applying it after load flashes the wrong theme. Never assume the page background is white or black: logos with transparent backgrounds, embedded SVG with fixed fills and iframes all break. Check: screenshot each changed screen in both themes, re-measure contrast of every pair including focus, disabled and error states, and reload with network throttling to watch for a flash.

## Depth: shadows, borders, radius and layers

Keep a scale of three to five shadows mapped to levels:

| Level | Used for | Starting value |
|---|---|---|
| Small | Raised buttons, cards | `0 1px 2px rgb(0 0 0 / 0.05)` |
| Medium | Popovers | `0 4px 6px rgb(0 0 0 / 0.1)` |
| Large | Dropdown menus | `0 10px 15px rgb(0 0 0 / 0.1)` |
| Extra large | Dialogs | `0 20px 25px rgb(0 0 0 / 0.15)` |

A convincing shadow has two parts: a tight, darker layer for the edge and a wider, softer layer for the ambient falloff. Use transparent black or black tinted toward the background hue, never an opaque gray, because opaque gray shows as a gray halo on any colored surface. Check: list the distinct computed `box-shadow` values; expect three to five.

An edge can also show depth without a shadow: a 1px lighter top edge on a raised surface, a slightly darker bottom edge, or overlap between elements.

Prefer layered shadows over solid borders on cards and floating surfaces, and use borders for dividers, inputs and tables. Dividers are 1px hairlines from the neutral 200 step. To mark a card or alert by status in place of a side stripe, use a tinted background at about 4-8% of the status or accent color with a 1px border, or an icon.

Pick one radius system and keep it: sharp (0, 2, 4, 6 px) or soft (0, 4, 8, 12, 16 px), plus a full pill (`9999px`) for tags and chips. Smaller elements get smaller radii. For nested rounded surfaces, the inner radius equals the outer radius minus the padding between them, so the curves run parallel; when the padding is large, treat them as separate surfaces. An image flush with a card's edge takes the card's radius on its exposed corners. Check: list the distinct computed `border-radius` values; expect a handful.

Stack layers on a small named scale, for example dropdown 100, sticky header 200, backdrop 300, dialog 400, toast 500, tooltip 600. Values like 999 or 9999 mean two components are fighting. Prefer the top layer (`<dialog>` opened with `showModal()`, the `popover` attribute), which sits above everything without a z-index. Dialog backdrops are about 50% black, with an optional 4 px blur. Check: grep the CSS for `z-index` and map each value to a named layer.

Put grain or noise textures on a fixed pseudo-element with `pointer-events: none`, never on a scrolling container, because a textured scrolling layer repaints on every frame.

## Images

- Give every image an `aspect-ratio` (or `width` and `height` attributes) and `object-fit: cover`, because reserved space prevents layout shift when the image loads. Check: CLS in a recorded page load stays under 0.1.
- When text sits on a photograph, add a gradient from about 60-80% black to transparent, a flat 50% scrim, or a solid panel behind the text. Check: measure contrast against the lightest part of the image under the text.
- Avatars fall back to initials on a flat color when no photo exists, keep one fixed size per context, and get a ring in the page background color where they overlap.
- Separate an image from a background of similar color with an inset hairline, which adds nothing to the box size: `outline: 1px solid rgb(0 0 0 / 0.1); outline-offset: -1px;` (white at 10% on dark themes).
- Lazy-load images below the fold only; the hero loads eagerly, because lazy-loading it delays the largest paint. Compress photographs to about quality 80.
- Alt text is covered in references/copy.md.
- When the subject is visual (food, places, products, people at work), use real images, because a page about a visual subject with no pictures reads as unfinished. Use project assets first. Check that every external image URL resolves before you use it (the loaded image has `naturalWidth` above 0), and do not swap photographs for colored CSS panels.

## Icons

Use one icon set per product, preferably the one the project already uses, and match the stroke weight to the text weight beside it, because mixed sets and mismatched strokes make a screen look assembled from parts. Check: grep imports for more than one icon library.

Size icons by the text next to them:

| Neighboring text | Icon size |
|---|---|
| 12-14 px | 16 px |
| 16 px | 20 px |
| 18-20 px | 24 px |

Keep 4-8 px between an icon and its label, as in the spacing table in references/layout.md. Do not use emoji as interface icons, because they render differently on every platform, ignore `currentColor`, and screen readers announce them by name. When an icon-only control is acceptable is covered in references/states.md. Check: compare each icon's computed box with the `font-size` of its label.

## Chart color

When a chart appears in a screen, use at most five to seven categorical hues that stay distinct under vision-deficiency emulation; blue with orange and blue with yellow are safe pairs. Each series mark passes 3:1 against the chart background. Keep status hues out of ordinary series, because a red series reads as an alarm. Label series directly so color is never the only key, as covered in references/layout.md.

Match the palette to the data. Categories use distinct hues. An ordered quantity uses a single-hue sequential ramp that changes only in lightness, light for low and dark for high on a light background. A quantity with a meaningful midpoint (change, variance, above or below target) uses a diverging palette of two hues with a neutral light midpoint at the true center. Do not use a rainbow ramp for ordered data, and print the value when readers must tell neighboring steps apart.

## Done when

- The palette matches its register: product has a neutral ramp, one primary ramp and status hues used only for status; showcase has two or three colors and one accent with a named coverage strategy.
- Components reference semantic tokens only; a grep finds no color literals in component styles.
- No pure black or white on large surfaces or body text.
- Every pair, placeholders and text over images included, meets the contrast floor in every theme the project ships.
- Every state and chart series can be told apart under vision-deficiency emulation.
- Dark theme, where shipped, uses lighter surfaces for elevation, loads without a flash of the wrong theme, and passes the same contrast checks.
- Three to five shadow values, one radius system, and z-index values that map to named layers.
- Images keep their aspect ratio and reserve their space; the page uses one icon set sized to its text.
