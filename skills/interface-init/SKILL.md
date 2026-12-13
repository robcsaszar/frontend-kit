---
name: interface-init
description: Builds the design context of a project into DESIGN.md — the single context file every interface-suite flow reads. Runs a strategic discovery interview (register, users, brand personality, anti-references, accessibility), then delegates the visual spec generation to the ai-design-dot-md skill (offering to install it via npx or use it one-off from GitHub), and layers the strategic subsections plus a machine-readable .interface/design.json sidecar on top. Also migrates legacy PRODUCT.md files into DESIGN.md. Use once per project, when design context is missing or stale, when the user says "set up design context", "generate DESIGN.md", or when another interface flow reports no DESIGN.md. Don't use for writing only the DESIGN.md token spec with no strategic interview (ai-design-dot-md), for ongoing design work (interface), or for in-browser variant iteration (interface-live).
---

# Interface Init

One flow, one output: a **DESIGN.md** at the project root carrying both layers of design context — the strategic layer (who it's for, brand personality, anti-references) in the Overview and Do's and Don'ts sections, and the visual layer (tokens, colors, typography, components) in the frontmatter and visual sections — plus a `.interface/design.json` sidecar for what the spec's schema can't hold.

DESIGN.md follows the [Google Stitch DESIGN.md open format](https://github.com/google-labs-code/design.md). **This skill does not carry the spec itself** — the `ai-design-dot-md` skill is the single source of truth for the frontmatter schema, section structure, and generation modes, and Phase 4 delegates to it (installing it or referencing it from GitHub on demand). interface-init owns only what that skill doesn't: the strategic interview, the strategic-layer injection, the sidecar, and the legacy migration.

Every other interface-suite flow reads this file before doing work. **Tokens are normative for values; prose is normative for intent.**

## Phase 1 — Load current state

Paths in this skill are relative to the directory this `SKILL.md` was loaded from; project files are relative to the project root.

Look for the three context files, in this order, and note which exist:

1. `DESIGN.md` at the project root, then `docs/DESIGN.md`. The first one found is the design file; every later mention of DESIGN.md, in this file and in the references, means that path.
2. `.interface/design.json` (the sidecar). Read its `schemaVersion`.
3. `PRODUCT.md` at the project root, then `docs/PRODUCT.md` (legacy strategic file).

Decision tree on what exists:

- **No design file, no legacy PRODUCT.md** (no context yet): run Phases 2–6 in full.
- **Design file exists**: STOP and ask the person, with the harness's question tool when it has one, whether to refresh the visual extraction, revise the strategic sections, or both. With nobody to ask, change nothing in the file and report what a refresh would touch. A strategy-only revision skips Phase 4 and still runs Phases 5–6. A visual refresh first copies the existing strategic subsections and anti-reference Don'ts, then restores them after the spec skill rewrites the file. Never silently overwrite; when updating, diff against the existing file and preserve rationale the extraction didn't touch.
- **Legacy PRODUCT.md exists**: run the **Migration** section below — fold it into DESIGN.md — as part of whichever path applies.
- **DESIGN.md exists but lacks the strategic subsections in Overview** (older visual-only file): offer to add them via Phases 2–3, then Phases 5–6, without redoing the visual extraction. This branch takes the place of the question in the branch above.

When another flow called this skill because it found no DESIGN.md, that flow's task waits: finish here, re-read the written files, then return to it. This skill writes project-wide context only; questions about that flow's specific task still belong to that flow.

Completion criterion: you know which of DESIGN.md / legacy PRODUCT.md / sidecar exist and which phases this run needs.

## Phase 2 — Explore the codebase

Read the project before the first question, so the interview asks only what the code cannot answer. Sources, in this order: the README and `docs/` for purpose and audience; `package.json` and build config for the stack and any UI library; the stylesheet entry point for custom properties and theme values; the component directory for the patterns that repeat; `static/` or `public/` for logos and brand colors; any existing style guide.

Form a **register hypothesis**:

| Evidence | Points to |
|---|---|
| Most routes sit behind sign-in; the main views are forms, tables, lists and settings; one persistent navigation frame wraps them | `product` |
| Most routes are public and read top to bottom; a page opens with one large statement and a single call to action; marketing or editorial paths (home, pricing, about, articles) dominate | `brand` |
| Both kinds exist | the register of the surface this DESIGN.md will govern; ask in Phase 3 |

Record the hypothesis with the two strongest pieces of evidence. Phase 3 settles it with the person; do not write it into any file before then, because a register written down early reads as decided and the interview then confirms it without testing it.

Completion criterion: what's discoverable is noted; what remains unclear is a question for Phase 3.

## Phase 3 — Strategic interview

MANDATORY READ [references/discovery.md](references/discovery.md). Do NOT load it when this run is a visual-only refresh of an existing DESIGN.md whose strategic sections the user wants kept.

Run the interview per that reference: interview mode, not confirmation mode; 2–3 questions per round; the person answers one round or more before any draft is written. The only exception: each required answer can be cited to a file in the repo. The interview ends with an assumption list (each item verified or unverified, with its evidence), the goal stated as a change in user behavior, one to three testable hypotheses, and provisional user types, all recorded under Users & Purpose.

No person available to answer (unattended run, or the user says they are away): do not wait and do not invent. Follow the unattended section of that reference: infer only what code and docs show, mark every inference unverified with its source, leave Brand Personality as TBD, add no anti-references, and end the run with the open questions in the order to ask them. The answers land in DESIGN.md's Overview subsections (Register, Users & Purpose, Brand Personality, Design Principles, Accessibility & Inclusion) and its Do's and Don'ts (anti-references), not in a separate file.

Completion criterion: register confirmed; users/purpose, personality, anti-references, accessibility answered or explicitly deferred by the user; or, unattended, each one recorded as unverified or TBD with the open question listed.

## Phase 4 — Generate the visual spec (delegate)

MANDATORY READ [references/generate-design.md](references/generate-design.md) and follow it: locate the `ai-design-dot-md` skill (or, if absent, ask the user whether to install it via `npx skills add robcsaszar/scaffold --skill ai-design-dot-md` or use it one-off from GitHub), then run its Extract mode (code exists) or Create mode (pre-implementation), feeding it what Phases 2–3 already established so it doesn't re-ask.

When the run stops here to ask (skill absent, or answers pending), the message states the rest of the plan so the user knows what the file will hold: the spec skill writes DESIGN.md, the strategic answers go into subsections of its Overview section and never into new top-level sections or a separate file, then the sidecar is derived.

With nobody to ask and the skill absent: install nothing, skip Phases 4–5, and report the visual spec as blocked on that choice.

Completion criterion: a spec-compliant DESIGN.md written by the ai-design-dot-md flow, or the block reported.

## Phase 5 — Strategic post-pass + sidecar

Per [references/generate-design.md](references/generate-design.md) Step 4: inject the strategic subsections into Overview, carry every anti-reference into Do's and Don'ts **verbatim**, then MANDATORY READ [references/sidecar.md](references/sidecar.md) and write `.interface/design.json` (skip the sidecar only when the frontmatter has no colors and no components), then run every validation check that reference lists.

Completion criterion: strategic subsections present in Overview; every anti-reference appears in Do's and Don'ts; section order untouched; sidecar written (when applicable) and its checks pass.

## Phase 6 — Confirm and reload

1. Present the whole DESIGN.md, then name the decisions a reader would not expect from the code alone: how colors were named, the wording chosen for mood, and each Named Rule.
2. Mention the sidecar: other tools can now read this project's actual tokens and components from `.interface/design.json`.
3. Ask which section, if any, they want changed.
4. **Re-read the written DESIGN.md and sidecar** so subsequent flows in this session use the fresh files, not an earlier version held in context.
5. Ask whether the repo's agent instructions file (AGENTS.md or CLAUDE.md) should gain one line that points to DESIGN.md, so agents that never load this skill still find it. Add it only on a yes.

With nobody to ask, skip steps 3 and 5 and list them as open questions.

Completion criterion: both files re-read; steps 3 and 5 answered or listed as open.

## Migration — legacy PRODUCT.md

Older versions of this suite kept the strategic layer in a separate PRODUCT.md. When Phase 1 finds a legacy PRODUCT.md:

1. Read the legacy file. Map its sections into DESIGN.md: `## Register` → Overview ### Register; `## Users` + `## Product Purpose` → Overview ### Users & Purpose; `## Brand Personality` → Overview ### Brand Personality; `## Design Principles` → Overview ### Design Principles; `## Accessibility & Inclusion` → Overview ### Accessibility & Inclusion; `## Anti-references` → Do's and Don'ts Don'ts, **verbatim**.
2. Merge, don't overwrite: where DESIGN.md already carries a strategic subsection, keep the richer of the two and show the user any conflict.
3. Mirror the strategic fields into the sidecar's `strategic` block ([references/sidecar.md](references/sidecar.md)).
4. Ask the user to confirm, then delete PRODUCT.md. Until it's deleted, other suite flows keep reading it as a fallback, so a half-done migration is safe but should be finished.

## NEVER

- **NEVER silently overwrite an existing DESIGN.md**
  **Instead:** Show the user what exists and ask: refresh the visual extraction, revise the strategic sections, or both.
  **Why:** The file may carry hand-written rationale the extraction can't regenerate; losing it silently destroys the user's trust in the whole suite.

- **NEVER synthesize the strategic layer from the task prompt alone**
  **Instead:** Complete at least one real interview round (or cite the repo doc that answers each question). With nobody to ask, record inferences as unverified and leave personality TBD.
  **Why:** An inferred brand personality confirmed by a blanket "looks good" produces confident-sounding context that misdirects every downstream flow.

- **NEVER generate the visual spec without ai-design-dot-md**
  **Instead:** Locate it, or ask the user: install via npx, or one-off from GitHub. If both are refused or impossible, stop and say what's blocked.
  **Why:** That skill is the single source of truth for the spec; a from-memory DESIGN.md format is a second, silently diverging implementation — exactly the staleness this delegation exists to prevent.

- **NEVER let the strategic injection disturb the generated spec structure**
  **Instead:** Subsections go inside Overview; Don'ts append to the existing list; no top-level section added, renamed, or reordered.
  **Why:** DESIGN.md-aware tooling parses sections positionally and by literal header words; an injection that touches structure silently breaks every consumer.

- **NEVER put strategic machine-fields in the YAML frontmatter**
  **Instead:** Strategic prose lives in Overview subsections; the machine-readable copy lives in the sidecar's `strategic` block.
  **Why:** The spec's frontmatter schema is closed (ai-design-dot-md defines it) — custom keys break spec validators.

- **NEVER fabricate tokens or components the project doesn't have**
  **Instead:** Extract what's reused; skip what's absent; mark genuinely unknown areas as TBD with what's needed to complete them.
  **Why:** Consumers assume the file is real; invented values become "on-brand" the moment they're written down.

## Files

- `references/discovery.md` — strategic discovery interview, assumptions, hypotheses, unattended runs (Phase 3)
- `references/generate-design.md` — delegation to ai-design-dot-md + strategic post-pass (Phases 4–5)
- `references/sidecar.md` — `.interface/design.json` schema, derivation rules and validation checks (Phase 5)
