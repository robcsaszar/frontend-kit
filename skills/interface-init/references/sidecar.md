# Companion file

Load this file when interface-init writes or refreshes the machine-readable companion to DESIGN.md, or when any flow reads the companion and needs to know what a field means. It gives the location, the schema, how each field is built from DESIGN.md, when to regenerate, and the checks to run after writing.

## Purpose and location

The companion lives at `.interface/design.json`, relative to the project root that holds DESIGN.md. It carries what the DESIGN.md frontmatter cannot hold: the strategy as separate fields, tonal ramps, shadow, motion and breakpoint tokens, component markup that a preview can render, and the narrative text split into fields. It extends the frontmatter and is keyed by the same token names. Tools that preview components, such as a live variant panel, read `strategic.register` and `strategic.antiReferences` from it and render `components`.

The folder `.interface/live/` belongs to the live iteration flow. Do not write, move or delete anything in it.

## DESIGN.md is the source

DESIGN.md is the source of every value, and the companion is derived from it. To change a design decision, edit DESIGN.md and regenerate the companion; an edit made only in the JSON is lost at the next regeneration and leaves the two files disagreeing in the meantime. When they disagree, DESIGN.md wins. The `strategic` and `narrative` blocks repeat DESIGN.md text, so they drift whenever one file is edited without the other; the value checks below catch that drift.

## When to write and regenerate

Write or regenerate the whole file in these cases:

1. After the `ai-design-dot-md` skill writes or rewrites DESIGN.md and the strategic sections have been added.
2. After any edit to the Overview strategic subsections, to Do's and Don'ts, or to frontmatter tokens.
3. When the person asks for a companion-only refresh, for example after a tool reported the file as stale. Rewrite only the JSON and leave DESIGN.md untouched.
4. When the checks at the end of this file fail on an existing companion.
5. When the existing file has no `schemaVersion` or a value below 2.

Skip the file when the frontmatter has no colors and no components, which happens in create mode before any tokens exist. Readers then fall back to DESIGN.md. Say in the run summary that the companion was skipped and why.

Regenerate from DESIGN.md and the code each time rather than patching the previous JSON, because a patch keeps stale values that no longer exist in the source. Carry any top-level key not listed in the schema forward unchanged, so data another tool added survives, and name those keys in the summary.

## Schema, version 2

Every key below is required. Arrays and objects may be empty. Placeholder strings show the type.

```json
{
  "schemaVersion": 2,
  "generatedAt": "2026-03-01T09:30:00Z",
  "title": "frontmatter name",
  "strategic": {
    "register": "product",
    "users": "text",
    "purpose": "text",
    "personality": "text",
    "principles": ["text"],
    "antiReferences": ["text"],
    "accessibility": "text"
  },
  "extensions": {
    "colorMeta": {
      "primary": { "role": "text", "displayName": "text", "canonical": "#1f5fbf", "tonalRamp": ["#0b1d3a"] }
    },
    "typographyMeta": { "body": { "displayName": "text", "purpose": "text" } },
    "shadows": [{ "name": "text", "value": "0 1px 2px rgb(0 0 0 / 0.12)", "purpose": "text" }],
    "motion": [{ "name": "text", "value": "200ms cubic-bezier(0.2, 0, 0, 1)", "purpose": "text" }],
    "breakpoints": [{ "name": "text", "value": "768px" }]
  },
  "components": [
    { "name": "text", "kind": "button", "refersTo": "button-primary", "description": "text", "html": "text", "css": "text" }
  ],
  "narrative": {
    "northStar": "text",
    "overview": "text",
    "keyCharacteristics": ["text"],
    "rules": [{ "name": "text", "body": "text", "section": "text" }],
    "dos": ["text"],
    "donts": ["text"]
  }
}
```

Field notes:

- `schemaVersion` is the number 2. `generatedAt` is an ISO 8601 UTC timestamp of the write.
- `strategic.register` is `product` or `brand`, the same bare value as in DESIGN.md. `brand` is the showcase register.
- `kind` is one of `button`, `input`, `nav`, `chip`, `card`, `custom`.
- `refersTo` is a key under the frontmatter `components`, or `null` when the component has no frontmatter entry.
- `narrative.overview` holds the Overview paragraphs joined by one blank line (`\n\n`).

## Where each field comes from

Copy text word for word, keeping inline markup and dropping only the list marker. Readers compare these strings with DESIGN.md, and a paraphrase becomes a second source that nobody maintains.

| Field | Source |
| --- | --- |
| `title` | frontmatter `name` |
| `strategic.register` | Overview, Register subsection |
| `strategic.users` | Users & Purpose: the user types and context of use |
| `strategic.purpose` | Users & Purpose: the outcome sentence |
| `strategic.personality` | Brand Personality subsection |
| `strategic.principles` | Design Principles, one entry per principle |
| `strategic.antiReferences` | the Don'ts that record anti-references, including any `(applies to: ...)` suffix |
| `strategic.accessibility` | Accessibility & Inclusion subsection |
| `colorMeta` keys | frontmatter `colors` keys, exactly as spelled |
| `colorMeta.*.role`, `displayName` | how the Colors section describes and names the token; the token name when it gives none |
| `colorMeta.*.canonical` | the token's frontmatter value, unchanged |
| `colorMeta.*.tonalRamp` | the project's own scale, or a synthesized ramp |
| `typographyMeta` | frontmatter `typography` keys, with name and purpose from the Typography section |
| `shadows` | Elevation & Depth section and shadow values in the code |
| `motion` | durations and easings in the code and any motion rule in DESIGN.md |
| `breakpoints` | media queries and breakpoint config in the code |
| `components` | frontmatter `components` and the matching code components |
| `narrative.northStar` | the North Star line in Overview |
| `narrative.overview` | Overview paragraphs before the strategic subsections |
| `narrative.keyCharacteristics` | the key characteristics list |
| `narrative.rules` | every named rule, with the top-level section it sits in as `section` |
| `narrative.dos`, `donts` | each Do and each Don't bullet |

When a DESIGN.md subsection reads `TBD: ...`, copy that line as the value. An empty string would hide that the gap is known.

## Tonal ramps

When the project has its own scale for a color (tokens such as `blue-100` to `blue-900`), use its values in order from dark to light and keep its step count. Otherwise synthesize 8 steps in OKLCH, dark to light, with lightness spaced evenly from about 15% to 95%. Keep the hue fixed. Keep the base chroma in the middle steps and lower it toward both ends until each step converts into sRGB with every channel between 0 and 1, because very dark and very light colors cannot carry high chroma and browsers clip out-of-gamut values in ways that shift the hue. Write ramp steps as hex after that conversion, using a color library already in the project or a short conversion script.

## Components

Aim for 5 to 10 components. Include every canonical primitive the project has (each button variant, input, nav, chip, card), then add the components that make this project recognizable. When the project has no component library, build the primitives from the tokens so a preview has something to show, set `refersTo` to `null`, and start the `description` with "Synthesized from tokens". Synthesized components live only in the companion; never add them to DESIGN.md, which lists only what exists.

The `html` and `css` of each component must render inside a shadow root with no further processing:

- Expand utility classes into literal CSS, because the shadow root does not load the project's stylesheet.
- Resolve tokens that exist only in JavaScript to literal values. Reference tokens that are custom properties on `:root` with `var()`, since custom properties inherit into the shadow tree.
- Use inline SVG for icons; external files and icon fonts do not load in the preview.
- Include `:hover` and `:focus-visible` states, and `:active` where pressing changes the look.
- Keep only the CSS that makes the component distinctive. Leave out resets.
- Prefix every class with `ds-` so preview styles cannot collide with page styles.

Check rendering in a browser page of the project, with `c` set to one entry of `components`:

```js
const host = document.body.appendChild(document.createElement("div"));
const root = host.attachShadow({ mode: "open" });
root.innerHTML = `<style>${c.css}</style>${c.html}`;
root.querySelector("style").nextElementSibling.getBoundingClientRect();
```

A width or height of 0, or a screenshot that shows unstyled markup, means the component is not self-contained.

## Reading older, newer or missing files

Readers ignore keys they do not know in every version; this keeps existing version 2 files working as fields are added.

- File missing: read the register from the Overview Register subsection and the anti-references from Do's and Don'ts. Tell the person once that interface-init can write the companion.
- `schemaVersion` is 2: read as described here.
- `schemaVersion` missing or below 2: read only fields whose names match this schema, take the strategy from DESIGN.md, and regenerate the file at version 2 the next time interface-init runs.
- `schemaVersion` above 2: a newer tool wrote it. Read the fields you know and do not rewrite the file, because writing version 2 would drop the newer data. Tell the person which version you found.

## Checks after writing

Run these from the project root after every write. Where the design file is `docs/DESIGN.md`, use that path in place of `DESIGN.md` in the commands. Without `python3`, run the same comparisons with `node -e` or by reading both files, and say which checks were done by reading. Fix the cause in DESIGN.md or in how the field was built, then regenerate; editing the JSON by hand to pass a check hides the drift the check exists to find.

1. Valid JSON: `python3 -m json.tool .interface/design.json > /dev/null && echo ok`.
2. Required fields and version:

```python
import json
d = json.load(open(".interface/design.json"))
want = {None: "schemaVersion generatedAt title strategic extensions components narrative",
        "strategic": "register users purpose personality principles antiReferences accessibility",
        "extensions": "colorMeta typographyMeta shadows motion breakpoints",
        "narrative": "northStar overview keyCharacteristics rules dos donts"}
for block, keys in want.items():
    print(block or "top", set(keys.split()) - (d[block] if block else d).keys())
print("version ok" if d.get("schemaVersion") == 2 else "version wrong")
```

   Each printed set must be empty. Also confirm that `register` is `product` or `brand`, every `kind` is in the allowed list, and `generatedAt` parses with `datetime.fromisoformat`.

3. Every color parses. This syntax check accepts hex and the common color functions; in a browser, `CSS.supports("color", value)` gives the exact answer.

```python
import json, re
ok = re.compile(r"^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgba?|hsla?|oklch|oklab|lch|lab)\([^()]*\))$", re.I)
for name, m in json.load(open(".interface/design.json"))["extensions"]["colorMeta"].items():
    for v in [m["canonical"], *m["tonalRamp"]]:
        if not ok.match(v.strip()): print("bad color:", name, v)
```

4. Values match DESIGN.md. The `colorMeta` keys must equal the frontmatter `colors` keys, each `canonical` must equal its frontmatter value, `typographyMeta` keys must all exist under `typography`, and each `refersTo` must be a frontmatter component key or `null`. With a YAML parser available (`python3 -c "import yaml"` succeeds), load the block between the first two `---` lines and compare key sets; without one, compare against the frontmatter by reading it. Then confirm that the copied text is really in DESIGN.md:

```python
import json, re
norm = lambda t: re.sub(r"\s+", " ", t).strip()
md = norm(re.sub(r"(?m)^\s*([-*]|\d+\.)\s+", "", open("DESIGN.md").read()))
d = json.load(open(".interface/design.json")); s, n = d["strategic"], d["narrative"]
texts = [s[k] for k in ("users", "purpose", "personality", "accessibility")] + s["principles"] + s["antiReferences"]
texts += [n["northStar"], *n["overview"].split("\n\n"), *n["keyCharacteristics"], *n["dos"], *n["donts"]] + [r["body"] for r in n["rules"]]
print([t[:60] for t in texts if norm(t) not in md])
```

   The printed list must be empty, and `strategic.register` must equal the Register value in Overview.

5. Components follow the rendering rules:

```python
import json, re
for c in json.load(open(".interface/design.json"))["components"]:
    bad = [k for a in re.findall(r'class="([^"]*)"', c["html"]) for k in a.split() if not k.startswith("ds-")]
    ext = re.findall(r'<img|<link|src="http|url\(http', c["html"] + c["css"])
    print(c["name"], bad, ext, ":hover" in c["css"], ":focus-visible" in c["css"])
```

   Each line must show two empty lists and `True True`.

## Done when

- `.interface/design.json` exists with `schemaVersion` 2, or the run summary says why it was skipped.
- All five checks pass with empty output where output is expected.
- Every `colorMeta` key matches a frontmatter color key, and every synthesized ramp has 8 steps that convert into sRGB.
- Every strategic and narrative string appears word for word in DESIGN.md.
- Every component renders in a shadow root with a non-zero size, and synthesized components are labeled in `description`.
- Nothing under `.interface/live/` changed, and DESIGN.md is untouched when the run was a companion-only refresh.
