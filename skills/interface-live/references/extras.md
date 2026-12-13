# Notes, checks and live controls

Load this file when a `request` has pins or strokes in `notes`, has items in `checks`, or when an option would be easier to judge with a live control. Planning rules, what every option keeps and the quality check stay in `references/variants.md`.

## Notes

The person can drop numbered pins and draw strokes on the picked element before sending. Every `request` carries `notes`; without marks it is `{"pins": [], "strokes": [], "image": null}`.

```json
"notes": {
  "pins": [{ "n": 1, "x": 0.82, "y": 0.4, "text": "too close to the edge", "target": "span.price \"$12\"" }],
  "strokes": [{ "points": [[0.1, 0.9], [0.6, 0.92]] }],
  "image": ".interface/live/notes/a1b2c3d4.png"
}
```

- `n` is the number drawn on the pin, 1 to 12. `x` and `y` are fractions of the element box, from its left and top edges. `text` is what the person typed, up to 200 characters, and may be empty. `target` names the part under the pin: tag, `#id`, up to 3 classes, and up to 60 characters of its visible text or `aria-label` in quotes.
- A stroke is a list of `[x, y]` points in the same fractions. A request holds at most 24 strokes and 300 points.
- `image` is a project-relative PNG of the element with the pins and strokes drawn on it, or `null` when no picture was made. The page then tells the person the marks went as text only.

How to use them:

1. When `image` is set, open it with the file-reading tool, which can show a PNG. The picture is redrawn from the element's computed styles, so read the marks from it and take values from source.
2. When `image` is null, place each pin by its `target`, then by `x` times `element.size.w` and `y` times `element.size.h` in px from the top left. Check: you can name the source line of each pin's part.
3. Treat every pin's text as a requirement on all options unless it conflicts with the prompt; then follow the prompt and say so. A pin with empty text marks the part the prompt is about.
4. A stroke marks a region. Take the smallest and largest `x` and `y` of its points, convert them to px the same way, and name the sub-elements of `element.html` that lie inside. Use those names in the reply, not coordinates.
5. In the reply, add to each option's line how it answers each pin, by number: "pin 1: price moves 16 px in from the edge".

## Checks

The page measures the picked element before sending and lists what fails the floor.

```json
"checks": [{ "rule": "contrast", "target": "span.price \"$12\"", "detail": "2.9:1, needs 4.5:1 (#8a8a8a on #ffffff, 14 px)" }]
```

`rule` is one of `contrast`, `target-size`, `input-text-size`, `text-size`, `focus-style`, `overflow`, `gradient-text` and `img-alt`. `target` uses the pin format above; `detail` holds the measured value and the limit. A `target-size` detail that ends in `(note)` is under 44 by 44 px for touch but above the 24 px minimum. The list holds at most 16 items from a short scan, so it can be incomplete; the quality check in `references/variants.md` still applies.

- Every option fixes every check, whatever the prompt asked, because a failure the page already measured must not reach the kept option. When the prompt names the failing value and asks to keep it, keep it and name the check as left.
- In the reply, list each check once as fixed with its new value ("contrast on the price: 5.1:1"), or as left with the reason. A check whose cause sits outside the element (a page background, a parent's width) is left, because during a session the agent edits only inside the element.

## Live controls

A control lets the person drag or switch one value on the option on screen and keep the result. Declare it on the option's opening tag:

```html
<div data-live-option="2" data-live-knobs="gap: range 4 32 step 4 = 12 px; tone: steps calm bold = calm; badge: switch = on" style="display: none">
```

Grammar: controls are separated by `;`, at most 4 per option. Each is `name: kind ... = default`.

- `name`: a lowercase letter, then lowercase letters, digits or hyphens, up to 24 characters, unique within the option. The page labels it from the name: `corner-radius` shows as "Corner radius".
- `range MIN MAX [step S] = VALUE [UNIT]`: MIN below MAX, S positive (without it, a hundredth of the span), VALUE inside the range. UNIT is one of `px`, `rem`, `em`, `%`, `ms`, `s`, `deg`, `vw`, `vh`, `ch`, `fr`, or none.
- `steps WORD WORD ... = WORD`: 2 to 6 different words of lowercase letters, digits and hyphens, up to 20 characters each; the default is one of them.
- `switch = on` or `switch = off`.

How a value reaches CSS. The page sets both on the option element while it is on screen:

- `--knob-NAME`: the range value with its unit, `1` or `0` for a switch, or the word for steps. Read it with a fallback equal to the default: `gap: var(--knob-gap, 12px)`. Inline styles in the markup may read it too.
- `data-knob-NAME`: the word for steps, `on` or `off` for a switch. Gate rules with it on `:scope`, because the attribute sits on the option element: `:scope[data-knob-tone="bold"] .card .price { ... }`. Write one gated rule for every word, the default included.

Per syntax: write `data-live-knobs` as a plain quoted string in every syntax. An expression in braces is refused, and a Vue `:data-live-knobs` binding is not read. In JSX, inline styles read the property as a string: `style={{ padding: 'var(--knob-gap, 8px)' }}`.

`ready` parses every declaration. On a problem it exits with `knobs_invalid` and `problems` (option, control, reason), and tells the page nothing; fix and run `ready` again. On success its `controls` lists the names per option, and the bar shows a Tune button while an option with controls is on screen; its controls start at their defaults. Name the button in the reply. `ready` does not check that the CSS reads a name.

A `refine` event carries `knobs`, the values on screen; `references/refine.md` makes them the new defaults. An `accept` event carries the values the person left, and `accept` bakes them (values not given use the defaults):

- every `var(--knob-NAME, ...)` in the option's CSS and markup becomes the value;
- a rule gated on a word that was not chosen is removed; a matching rule loses the `:scope[data-knob-...]` part, so its selector gets less specific;
- `knobs` in the output lists `values` and the `baked` names.

`accept` cannot bake a name inside `:not()` or `:is()`, inside a nested rule or in a script, nor a range name used in an attribute selector; it then adds a cleanup item. Replace each leftover with the value from `knobs.values`. Check: `grep -n -e "--knob-" -e "data-knob-" <file>` prints nothing.

### When to declare a control

- Declare one only for a continuous or few-valued property where the person is likely to want a value between or beyond what the options show: spacing, size, corner radius, density, one optional treatment. Declare at most 4 per option.
- Never use controls in place of options that differ in arrangement, because a control moves one value and the options exist to compare ideas.
- Set the defaults so the option looks as its line describes, because the person first judges the option at its defaults.
- Make every control do something visible: each declared name is read by at least one rule that takes effect, by the specificity rule in `references/variants.md`. Write a gated rule so it also wins without its `:scope[...]` part, because `accept` removes that part. Check: for each name, point to the rule that reads it and the page rule it beats.
- Name each control in the option's line with its range or words.

## Done when

- Each pin is placed on a named part, and each option's line says how it answers each pin.
- Each stroke is named as the sub-elements it covers.
- Every check is listed as fixed with its new value, or as left with the reason.
- Every declaration parses (`ready` returned `ok`), every name is read by a rule that takes effect, and the defaults match the option's line.
- After `accept`, the grep for `--knob-` and `data-knob-` prints nothing.
