# Setting visual direction

Load this file before building a new screen or page, when asked to make a design louder or quieter, when someone says a design looks generic or machine-made, and before adding any expensive visual effect. It covers the two registers, how to fix a direction before writing code, how to change intensity in measured steps, and how to detect the template look.

## The two registers

- Product register: an interface people operate repeatedly. Apps, dashboards, forms, settings, admin screens, tools.
- Showcase register: a page people visit to be persuaded or impressed. Landing pages, portfolios, campaign pages, launch pages.

Detect it in this order and stop at the first answer:

1. The project design context names a register for the project or the page. Use it.
2. The route: paths like `/app`, `/dashboard`, `/settings`, `/admin`, `/account` and anything behind sign-in are product. The root marketing page, `/about`, `/pricing`, `/features` and campaign paths are showcase.
3. The content: forms, tables, lists of the person's own data and repeated actions mean product. A single call to action, a large headline, testimonials and persuasive copy mean showcase.

On a site with both, decide per page. When the signals conflict, use product, because product rules fail safe: a restrained landing page still works, and a theatrical settings page does not.

Defaults by register:

| Parameter | Product | Showcase |
|---|---|---|
| Interaction motion | 100 to 300 ms; up to 500 ms for large layout changes | Same for anything repeated; 600 to 1200 ms only for one entrance sequence on first view |
| Stagger | 30 to 50 ms per item, total capped at 300 ms | 30 to 50 ms per item, total capped at 800 ms |
| Type scale ratio | 1.125 to 1.25 | Same body scale plus display sizes at least 4x body on desktop, fluid between breakpoints |
| Typeface | System or neutral face is fine | Display face chosen on purpose; project faces win if named |
| Palette | Neutral ramp of 8 to 10 steps, one primary hue with its ramp, status hues for status only | Two or three colors and one accent |
| Density | Compact steps of the spacing scale | Large vertical rhythm between sections, same scale |
| Hover | Color or elevation only, 150 ms or less | Larger transforms allowed on decorative, non-control items |
| Effects | None beyond state feedback | Parallax and scroll effects on decorative layers only, off under reduced motion |

## Set a direction before building

When you build a new screen, page or component family, write the direction down before the first line of code, because choices made inside the code drift toward defaults. For a change inside an existing design system, the system is the direction: skip this step.

Decide and record each of these:

1. Register, and how you decided it.
2. Scene of use, in one sentence: who, where, what light, what state of mind. Use it to choose light or dark as the primary theme. A person checking a schedule on a bright platform and a person reading at night need different answers.
3. Color strategy: one of the four coverage strategies covered in references/color.md (accent only, one dominant color, several roles, colored surface). Product register uses accent only. Then name the primary hue and the project fact behind it.
4. Type: the faces (the project's if it names them, otherwise chosen as covered in references/type.md), body size, scale ratio, and the number of weights with a role for each (three or four at most).
5. Density and the spacing scale steps in use; start generous and trim.
6. One radius system (sharp, about 0 to 6 px; or soft, about 4 to 16 px; pill only for tags) and one shadow scale of three to five steps.
7. One compositional lever for showcase pages: an asymmetric split (70/30 or 80/20), overlap, a full-bleed break, generous empty space, or a strict visible grid. Product screens use the standard layout for their type.
8. For showcase pages, one signature element: the thing someone would screenshot. Choose the moment by how often people meet it times how much it matters to them, and ask whether they would miss it if it were gone. Design it first, and prototype its motion alongside the visuals, as the exception in references/build.md allows. Product screens have none; spend extra polish only on the most frequent, highest-stakes moment, usually the core action's confirmation.
9. Imagery: the source of real images when the subject is visual, as covered in references/color.md.
10. Anti-references: what the project context says to avoid, and the generic patterns below that this design is most at risk of.

On showcase pages the first-view headline states what this is and who it is for in plain words; a slogan that would fit any product fails.

Give each leading choice a reason that is a project fact (audience, content, scene, existing brand). A choice that would fit any project unchanged has no reason yet. Check: read your list and cross out every line that could be pasted into another project's brief; rework those lines.

Stop and show the direction to the person before building when the surface is new, when the register is showcase, or when you inferred the register against a weak signal. A short list of the ten decisions is enough. The full list of cases that stop for confirmation is in references/build.md. For product work inside an existing system, proceed and state the direction in one line.

## Louder or quieter on request

Move one or two parameters per round, show the result, and ask before moving more, because several changes at once hide which one helped. Keep what carries hierarchy and the controls' visual cues in every round.

| Parameter | Louder | Quieter |
|---|---|---|
| Size contrast | Showcase: display to body from its current ratio up to at least 4x, and up to 10x for one short statement of 3 to 7 words. Product: one step up in scale ratio (1.125 to 1.2, or 1.2 to 1.25), no further. | One step down in scale ratio; display sizes reduced by one step |
| Weight contrast | Headings from 700 to 800 or 900 against body at 400 | 900 to 600, 700 to 500; body stays at 400 |
| Accent coverage | Showcase: accent only to one dominant color (accent from about 10% to 30 to 60% of the screen). Product: keep the accent on actions, selection and state, raise its chroma on the primary action, remove competing accents | Chroma down 30 to 50% in OKLCH; one accent only; accent back to about 10% of the screen |
| Number of hues | Showcase: up to three plus the accent | One fewer hue per round, never below neutrals plus one accent |
| Section spacing | Showcase: 48 to 64 px gaps up to 96 to 160 px, or about 20vh | Back to the scale's standard section step, applied evenly |
| Display tracking | -0.02em to -0.04em on display sizes only | Back to -0.02em |
| Motion | Showcase only: one entrance sequence of 600 to 1200 ms on first view | Travel distance from about 40 px to 10 to 20 px; durations into the product range; remove animation that carries no state |
| Decoration | Showcase: one texture or treatment drawn from the subject's real material | Remove decorative gradients, glows, blur and shadows that do not show elevation; thin or remove borders; cut radius extremes (for example 24 px to 12 px) |
| Composition | One focal moment; one lever from the direction list | Fewer competing focal points; even rhythm |

In the product register, louder means clearer hierarchy and one sharper accent. It never means entrance choreography, display faces in labels or data, or saturated color on inactive states.

After each round, check: the blur test still separates the top two levels; every text pair still meets contrast; the primary action is still the single filled button; and the design still differs from the generic patterns below.

## Checks for the template look

Each check is an observable condition. Run them on a rendered screen when you can and on the code when you cannot. When a check fires, replace the pattern with a choice that cites a project fact. Do not reach for the same substitute on every project, since an escape used every time becomes the next template.

| Condition | How to check |
|---|---|
| Three or more sibling cards of equal size with the same icon, heading, short text structure | Compare sibling bounding boxes and child tag sequences in one container |
| Centered hero with gradient-filled headline text | `background-clip:\s*text` with a gradient `background-image`; hero `text-align: center` |
| One radius value on every component type | Set of computed `border-radius` across cards, buttons, inputs, images and tags has one non-zero value |
| One shadow value on every raised surface, whatever its elevation | Set of computed `box-shadow` on cards, menus and dialogs has one value |
| Every section centered with identical vertical padding | Section `padding-top` values are all equal and section text is centered |
| Row of large numbers with small labels and no real data behind them | Figures are hard-coded in markup and appear in no data source |
| Violet-to-blue gradient as the hero background | Gradient stops with hues roughly between 260 and 300 in OKLCH |
| Violet or indigo as the lead accent with no project fact behind it | Primary or accent token has an OKLCH hue roughly between 260 and 300 and the direction list gives no reason for it |
| Typeface is whatever the framework, starter kit or generator ships, on a showcase page | `font-family` on headings resolves to the starter's default or a bare `system-ui` stack and the direction list names no face |
| Translucent blurred panels used as the default surface | `backdrop-filter` on several surface types where nothing sits behind them |
| Colored stripe wider than 1 px on one side of cards | `border-left-width` or `border-inline-start-width` above 1 px in an accent color |
| Small tracked uppercase label above every heading | Same uppercase, letter-spaced element precedes each section heading |
| Rounded icon tile above every heading | Same icon container repeats before each heading |
| Cards inside cards | A bordered or shadowed container inside another one |
| Emoji as icons, glow shadows on dark backgrounds, placeholder names or invented statistics | Search markup and copy; colored `box-shadow` or `text-shadow` with blur above about 20 px |
| Stock icon set at default stroke, browser-default form controls or unedited stock photos on a showcase page | Icons from one unmodified library with no project reason; form controls with no styling; images from a stock source |
| Stacking values like 999 or 9999 | `z-index` values outside the project's layer scale |

If three or more checks fire on one screen, the direction itself is generic: go back to the direction list and rework it before fixing items one by one. With fewer, fix each in place.

In the product register, a plain conventional screen passes these checks. They target decoration with no purpose, and conventional controls are a purpose.

## High-effort visual effects

These include shaders and WebGL scenes, scroll-driven sequences, pinned scroll sections, shared-element morphs between views, parallax, smooth-scroll layers, canvas particle fields, 3D tilt, decorative cursor followers and sound.

When a request or your own direction calls for one, ask first. Describe two or three options with their trade-offs: browser support, performance cost on a mid-range phone, implementation effort, and what happens under reduced motion. Build only the option the person picks, because these effects cost far more to build and to remove than ordinary styling.

Once chosen, hold the effect to these conditions:

- It sits behind a feature check (`@supports` or a capability test) with a static fallback that keeps the same layout and content.
- It holds 60 frames per second on a mid-range profile (4x CPU throttle); below 50, simplify it.
- Heavy contexts start only when near the viewport and pause when off screen.
- It never covers or moves text being read or controls being pressed.
- Its behavior under reduced motion, its effect on native scroll and the cursor it shows are covered in references/motion.md.
- Sound plays only after an explicit opt-in.
- There is one such effect per page.

Check it with a removal test: hide the effect and compare. If the page loses nothing the person cares about, remove it.

## Done when

- The register is stated with how it was decided.
- For a new surface, the ten direction decisions are written down, each with a project fact, and the person confirmed them where this file requires it.
- Any intensity change moved at most two parameters per round, by the amounts in the table, and the four post-change checks passed.
- The template checks were run, and every fired check was replaced or justified.
- Every high-effort effect was chosen by the person from options, and meets the conditions listed.
