<p align="center"><img src=".github/frontend-kit.png" width="400" alt="frontend-kit banner"/></p>

# frontend-kit

8 skills: UI design rules, design context, live variants, SvelteKit, canvas, drag-drop, SVG anim, web platform. Build UI right first try.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![skills.sh](https://skills.sh/b/robcsaszar/frontend-kit)](https://skills.sh/robcsaszar/frontend-kit)

Frontend implementation and review skills for interface design, canvas, drag-and-drop, Svelte 5 / SvelteKit, and SVG animation work.

These skills follow the [Agent Skills specification](https://agentskills.io/specification) so they can be used by any skills-compatible agent.

## Installation

### npx skills

```
npx skills add robcsaszar/frontend-kit
```

### Marketplace

```
/plugin marketplace add robcsaszar/frontend-kit
/plugin install robcsaszar-frontend-kit@frontend-kit
```

### Manually

Copy the `skills/` directory into your project's `.claude/skills/`.

## Installing a single skill

```
npx skills add robcsaszar/frontend-kit --skill with-canvas
```

Or manually copy just that skill's directory.

`interface`, `interface-init` and `interface-live` form an interface suite. Each works alone and hands off to the others when they are installed, so install all three, or the whole collection, to get the hand-offs.

## Requirements

- `interface` and `interface-live` run their scripts with Node 20 or later. The scripts use Node's built-in modules only and install nothing. Without Node, `interface` falls back to grep checks and says so.
- `interface-live` needs the app's own dev server running; it does not start one.
- `interface-init` writes DESIGN.md through the [`ai-design-dot-md`](https://github.com/robcsaszar/scaffold/tree/main/skills/ai-design-dot-md) skill. When that skill is missing it asks whether to install it (`npx skills add robcsaszar/scaffold --skill ai-design-dot-md`) or read it once from GitHub.

## Skills

| Skill | Description |
|-------|-------------|
| [interface](skills/interface) | Designs, builds, reviews and fixes web interfaces with measurable rules for layout, type, color, states, forms, motion and copy, a floor applied to every change, and a zero-dependency style scanner |
| [interface-init](skills/interface-init) | Interviews the person about register, users, brand personality, anti-references and accessibility, then writes DESIGN.md and a `.interface/design.json` sidecar |
| [interface-live](skills/interface-live) | Live variant sessions in the running app: pick an element in the browser, compare alternatives in place, keep one or discard them all |
| [with-canvas](skills/with-canvas) | Canvas implementation and review guidance for vanilla JS/TS, Web Workers, OffscreenCanvas, and libraries such as Konva, p5.js, Paper.js, and Three.js |
| [with-drag-drop](skills/with-drag-drop) | Guidance for building drag-and-drop from scratch: free-dragging, sortable lists, resizable panels, and drop zones, no third-party dependency required |
| [with-svelte](skills/with-svelte) | Modern Svelte 5 and SvelteKit guidance: runes, template directives, routing, data flow, remote functions, and deployment |
| [with-web-platform](skills/with-web-platform) | Baseline-aware choice of CSS, HTML, JavaScript and Web API features: looks up each feature's tier in bundled web-features data, retires legacy patterns and libraries, and picks a fallback by what breaks without the feature |
| [with-svg-animation](skills/with-svg-animation) | Pre-flight checks for SVG animation — the traps a vague request hides (subpath dash restarts, `pathLength`, `transform-box`), CSS-first escalation to SMIL, WAAPI and libraries, and 15 worked examples |

## Safety

`interface` ships a read-only style scanner. `with-web-platform` ships a Baseline lookup that reads its bundled data, and a `regen` command that downloads the `web-features` package from registry.npmjs.org when a maintainer refreshes the data. `interface-live` ships a command that edits project files during a session, a helper server bound to `127.0.0.1`, and a browser overlay. Read [SAFETY.md](SAFETY.md) for what each one reads, writes and runs.

The rest of my skills and agents are listed at [nhg.design/skills](https://nhg.design/skills).

## License

[MIT](LICENSE) © Rob Csaszar
