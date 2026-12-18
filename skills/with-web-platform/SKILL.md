---
name: with-web-platform
description: "Checks web platform features against Baseline (Widely, Newly, Limited availability) using bundled web-features data, and picks the modern CSS, HTML, JavaScript or Web API that replaces a legacy pattern or library, with the right fallback when a feature is below the project's browser target. Use whenever writing, reviewing or modernizing frontend code that relies on a platform feature, when asked whether something is safe to use, supported, Baseline, or needs a polyfill or fallback, when replacing Sass, lodash, moment, Popper, focus-trap or scroll listeners with built-ins, or when choosing between a native element (dialog, popover, details, select) and a widget script, even if browser support is never mentioned. Also for caniuse questions, @supports, feature detection, modern CSS, container queries, anchor positioning, view transitions, Temporal. Don't use for visual design and UI review (interface), Svelte or framework APIs (with-svelte), or canvas and SVG animation."
license: MIT
---

# with-web-platform

Support status recalled from memory is wrong in both directions: agents keep Sass and lodash for features every browser has had for years, and ship features one engine still lacks as if they were universal. This skill replaces recall with a **ledger**: every platform feature the work relies on gets a row whose tier comes from the bundled data, never from memory.

**Use the full procedure when** the work adds, reviews or replaces platform features (CSS properties and functions, HTML elements and attributes, JS built-ins, Web APIs).
**Not for** edits that use only features already in the code; there, keep their existing fallbacks and skip the ledger.

`scripts/baseline.mjs` and every path below are relative to this skill's directory.

## Phase 1 — Find the target

The target is the lowest tier the project promises to support. Find it in this order and stop at the first hit:

1. `browserslist` in `package.json`, or `.browserslistrc`. `baseline widely available` → target **widely**. `baseline newly available` → **newly**. `baseline 2024` (a year) → features newly available in or before that year. Any other query (`defaults`, `last 2 versions`, `> 0.5%`, `not dead`, explicit versions) → **widely**, noted in the ledger as "approximated from `<query>`". A query that includes IE 11 or other browsers older than Baseline → treat every feature as **limited** and check MDN compatibility data.
2. A stated support policy in `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` or the README.
3. Nothing found → **widely**, and say in the ledger that it was assumed and which files were checked. Never assume before checking 1 and 2; a target stated in the request overrides all three.

Completion criterion: one target tier named, with where it came from.

## Phase 2 — Look up every feature

List each platform feature the change uses or proposes, including the ones it would remove a library for. Leave out features widely available for five years or more (grid, custom properties, `fetch`, `setTimeout`) unless the change replaces one or the user asks about it; listing them pads the ledger without changing a decision. Then run one lookup for all of them:

```sh
node scripts/baseline.mjs lookup container-queries popover temporal overscroll
```

Output is one line per match: `id`, tier (`widely`, `newly`, `limited`), dates, and for limited features which engines are missing or partial. A sub-feature (`arrow-functions`, `getBoundingClientRect`, `inset`) matches the feature that owns it, marked `(… is part of this feature)`; that feature's tier is the answer. Exit `0` all matched, `2` some term matched nothing (try the feature's name or a shorter word; the tsv has every id), `1` usage or data error. `--json` for structured output. For a quick scan of the common features, read `references/baseline-status.md` instead; it is the same data, curated and grouped by area.

The first output line names the web-features version and the date it was regenerated. If that date is more than three months old, say so in the ledger: later releases usually raise tiers, but data corrections can lower one. When a tier decides the fallback, say the data is stale, or run `regen` if the user allows it.

Check these by lookup even when sure; memory is most often wrong about them: `nesting`, `color-mix`, `light-dark`, `has`, `overscroll-behavior`, `accent-color`, `text-wrap-pretty`, `registered-custom-properties` (`@property`), `popover`, `dialog-closedby`, `anchor-positioning`, `view-transitions`, `scroll-driven-animations`, `array-group` (`Object.groupBy`), `set-methods`, `temporal`, `explicit-resource-management` (`using`), `scheduler` (`scheduler.yield()`), `sanitizer` (`setHTML()`), decorators (not shipped anywhere and not tracked; never write them as platform code).

Completion criterion: every listed feature has a tier from the lookup, or is marked "not tracked".

## Phase 3 — Choose and write

MANDATORY READ the reference for each area the change touches, and only those: [`references/css.md`](references/css.md), [`references/html.md`](references/html.md), [`references/javascript.md`](references/javascript.md), [`references/web-apis.md`](references/web-apis.md). Each entry names what the feature retires, the trap that makes a naive use wrong, and what to do below target.

For each feature, compare its tier with the target:

- **At or above target** → (for a year target, a **newly** feature counts only when its newly date falls in or before that year) use it with no fallback, and delete the old fallback or library it makes unnecessary when the change already touches that code.
- **Newly since less than three months ago**, at a newly target → treat it as below target, with the reason "newly since <date>": browsers that have not updated still lack it. Either it ships bare or it gets a fallback, never both; a ledger row that says "none needed" and then adds a polyfill or handler is a contradiction.
- **Below target** → MANDATORY READ [`references/fallbacks.md`](references/fallbacks.md) and classify what a user without the feature loses: cosmetic, layout, functional, correctness, or security. The class decides the fallback; the file gives the idiom.

When replacing a library with a built-in, compare behavior on edge inputs before claiming it is identical. `javascript.md` lists the known differences (`Object.groupBy` null prototype, `structuredClone` vs JSON, `AbortSignal.timeout` error name, `Set` intersection order, date-only string parsing).

Completion criterion: every feature below target has a fallback that matches its class, and every library or fallback the change made dead is removed or named as a follow-up.

## Phase 4 — Report the ledger

End the answer with the ledger. It is required whenever Phase 2 ran.

```markdown
Target: widely (assumed: no browserslist or policy found). Data: web-features 3.51.0, regenerated 2026-12-18.

| Feature | id | Tier | Used | Fallback and why |
|---|---|---|---|---|
| Container queries | `container-queries` | widely | yes | none needed |
| Anchor positioning | `anchor-positioning` | newly | yes | functional: `@supports` + JS positioner |
| text-wrap: pretty | `text-wrap-pretty` | limited | yes | cosmetic: ships bare |
| Sanitizer | `sanitizer` | limited | yes | security: DOMPurify stays, `setHTML` when present |
| color-mix() | `color-mix` | widely | no | not support: shades differ from the Sass output |
```

One table, these five columns, every cell filled. A swap considered and rejected gets a row with `Used: no` and its reason, so a reader can tell a support decision from a design one. Put notes about a feature in its row, not in bullets around the table.

Completion criterion: one row per feature from Phase 2, no empty cell, the target line names its source, and no tier in the answer disagrees with the lookup.

## Error handling

- `node` unavailable or the script fails twice: search `assets/baseline-index.tsv` for the id or name (tab-separated, one feature per line, same columns), and note `lookup by hand` in the ledger.
- A feature the data does not track: say "not tracked" in the ledger, give MDN's compatibility table as the source to check, and treat it as **limited** until shown otherwise. A no-match is not evidence a feature is new: never rewrite working code into older syntax or APIs (arrow functions to `function`, `const` to `var`) because a lookup came back empty.
- The user insists a feature is supported and the data disagrees: show the lookup line, then follow the user's call and record it in the ledger.

## Maintaining the data

`node scripts/baseline.mjs regen` downloads the latest `web-features` package from registry.npmjs.org, verifies its sha512 integrity, and rewrites `assets/baseline-index.tsv` and `references/baseline-status.md`. `--version x.y.z` pins a release; `--data path/to/data.json` uses a local copy with no network. It prints curated features whose tier changed: re-read the reference entries that mention them. The curated list is `assets/curated.json`. Run regen only when asked to update the data; lookups never need the network.

## NEVER

- **NEVER state a tier, support level or "safe in all browsers" from memory**
  **Instead:** Run the lookup and quote its tier in the ledger.
  **Why:** Tiers move every month, and recall lags by a year or more; both test runs of this skill's baseline got features wrong in both directions with confident version numbers.

- **NEVER write a one-off HTML sanitizer (regex, allowlist walk, DOMParser filter) for untrusted input**
  **Instead:** Keep or add a maintained library such as DOMPurify, and use `setHTML()` where it exists.
  **Why:** Hand-written sanitizers miss parser differentials and mutation XSS; the failure is silent until it is exploited.

- **NEVER present a library-to-built-in swap as behavior-identical without checking edge inputs**
  **Instead:** Compare outputs on empty, null, ordering and time-zone cases, then keep the library for the calls that differ or state the difference.
  **Why:** The built-ins differ from lodash and moment in small ways (prototypes, error names, ordering, parsing) that break callers far from the change.
