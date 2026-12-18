# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/).

## [Unreleased]

### Added

- `with-web-platform`: Baseline-aware choice of CSS, HTML, JavaScript and Web API features. A four-phase procedure (find the target, look up every feature, choose and write, report a support ledger), references for CSS, HTML, JavaScript, Web APIs and fallbacks chosen by consequence, and generated status tables from the `web-features` dataset.
- `with-web-platform`: eval suite in `evals/with-web-platform/` (three scenarios from baseline probes).
- `with-web-platform`: `scripts/baseline.mjs`, a zero-dependency `lookup` over the bundled data and a `regen` command that rebuilds it from the `web-features` npm package with integrity checking, and its test file.

### Changed

- `README.md`, `AGENTS.md`, `SAFETY.md`: the new skill, its script and its test command.
- `with-web-platform`: from the first eval, a rule for features newly available less than three months ago (ship bare or fall back, never both), a fixed five-column ledger with every cell filled and rejected swaps as rows, and no assumed target before checking browserslist and policy files.
- `with-web-platform`: `lookup` also matches browser-compat-data sub-feature names (`arrow-functions`, `getBoundingClientRect`, `inset`) and names the feature that owns them; the index gains an `aka` column. A no-match no longer licenses rewriting code into older syntax. The ledger leaves out features widely available for five years or more. Eval suite gains one assertion per scenario for the ledger and fallback rules.

## [0.8.0] - 2026-12-13

### Added

- `interface`: designs, builds, reviews and fixes web interfaces. Ten topic references (build, direction, layout, type, color, states, motion, copy, review, inspect) behind a routing table, a floor table applied to every change (contrast, focus, target size, 320 px width, text size, states, motion, entrances, color-only meaning, content, token values, template marks), and a report format that labels each claim measured, seen or read.
- `interface`: `scripts/scan.mjs`, a zero-dependency style scanner for CSS and markup with a `contrast` subcommand, and its test file (67 tests).
- `interface-init`: a discovery interview (register, users, brand personality, anti-references, accessibility) that writes DESIGN.md and a `.interface/design.json` sidecar, with an unattended mode that records inferences as unverified. The DESIGN.md format comes from the `ai-design-dot-md` skill in `robcsaszar/scaffold`, installed or read once from GitHub only after the person chooses.
- `interface-live`: live variant sessions in the running app. `scripts/live.mjs` wraps the picked element in source, a helper server on `127.0.0.1` relays events between the page and the agent, and a browser overlay picks elements, takes notes and switches options; `accept`, `discard` and `stop` restore the source from a saved copy (66 tests).
- `SAFETY.md`: what each shipped script reads, writes, runs and listens on, and the defaults to know about.
- Eval suites at `evals/interface/`, `evals/interface-init/` and `evals/interface-live/`.

### Changed

- `README.md`: the three skills in the table, a Requirements section and a Safety section.
- `AGENTS.md`: scripts, tests and eval layout described; script changes need a `SAFETY.md` update and a test run.

## [0.7.0] - 2026-09-22

### Added

- `with-svelte`: `references/motion.md` — `Spring`, `Tween`, `transition:`, `animate:flip`, easing, and `prefersReducedMotion`, with a routing-table entry and description triggers (`svelte/motion`, `svelte transitions`, `animate flip`).
- `with-svelte`: `references/runes-props.md` gains a section on the reactive built-ins from `svelte/reactivity`. Native `Map`, `Set`, `Date`, and `URL` are **not** made reactive by `$state` — the proxy cannot see through their internal slots, so `map.set(k, v)` updates nothing. Documents `SvelteMap`, `SvelteSet`, `SvelteDate`, `SvelteURL`, and `MediaQuery`.
- `with-svelte`: eval suite at `evals/with-svelte/`.

### Changed

- `with-svelte`: prefer the `Spring`/`Tween` classes over the deprecated `spring()`/`tweened()` stores, in the modern-syntax list.
- `with-svelte`: new NEVER against using an `$effect` to mirror a value into a `Spring`/`Tween` — with a stated exception for a set needing per-call options `.of()` cannot pass, where an effect is the correct tool.
- `with-svelte`: description gains a negative trigger (visual design critique, component-library selection, non-Svelte frameworks, Spring Boot).
- `with-svelte`: `references/runes-props.md` re-verified 2026-09-15.
## [0.6.0] - 2026-08-14

### Changed

- `with-svg-animation`: rewritten from a technique tutorial into a pre-flight trap-surfacing router, 145 lines down to 58. Seven baseline probes (agents given SVG animation tasks without the skill) showed the model already knows every technique the old body explained, and on two points the old body was worse than no skill — its `transform-origin` entry omitted `transform-box: fill-box`, and its `<use>` warning gave no mechanism. What the probes did establish is that the model does not raise these conditions when the request is vague, so the body now asks what the request leaves unstated (root vs inner element, subpath count, stroked vs filled, how many elements animate) and documents only traps that a naive prompt provably misses.
- `with-svg-animation`: added the CSS-first escalation ladder to SMIL, WAAPI, and libraries, with the note that GSAP DrawSVG and MorphSVG are paid Club plugins and need licence confirmation before use.
- `with-svg-animation`: `references/techniques.md` gained a contents table with anchors for all 15 techniques, replacing the fragile "items 8-10" pointer in the body.

- `with-svelte`: split the seven oversized reference files into 25 topic files of roughly 50–270 lines each. References load whole, so a question about `$effect` previously pulled all 933 lines of `runes-reactivity.md`, including Svelte 4 migration and every anti-pattern; it now loads `runes-core.md` alone. No content was removed — all section headings are preserved verbatim.
- `with-svelte`: each reference now opens with a title, a one-line scope statement, and a contents list of its own sections, so a file's fit can be judged before reading it.
- `with-svelte`: the routing table now has one row per topic file, grouped by area (Runes, Template, Components, Routing, Data, Remote, Deploy, Tooling), replacing seven broad rows that each mapped several unrelated tasks onto one large file.

## [0.5.0] - 2026-07-10

### Added

- Initial release: with-canvas, with-drag-drop, with-svelte, and with-svg-animation skills.

[0.8.0]: https://github.com/robcsaszar/frontend-kit/releases/tag/v0.8.0
[0.7.0]: https://github.com/robcsaszar/frontend-kit/releases/tag/v0.7.0
[0.6.0]: https://github.com/robcsaszar/frontend-kit/releases/tag/v0.6.0
[0.5.0]: https://github.com/robcsaszar/frontend-kit/releases/tag/v0.5.0
