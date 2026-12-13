---
name: interface-live
description: "Runs a live variant session in a running web app, where the person picks an element in the browser and compares alternative designs of it in place. Use when the user asks for live mode, a live design session, picking or clicking an element to redesign it, trying or comparing versions of a component in the browser, or resuming or stopping such a session, even when they do not say variants. Trigger phrases include start live mode, live variants, pick an element, try three versions of this in the browser, compare designs side by side in the running app, resume the live session, stop live mode. Don't use for ordinary UI edits or reviews without a picking session (that is the interface skill), for creating DESIGN.md (interface-init), for opening the app only to check that a change works, for image or logo variants, or for native mobile apps."
compatibility: "Needs Node 20 or later and the app's own dev server."
---

# Live variant session

A person looks at their running app, picks one element, and says what should change. The agent writes alternatives into the source next to the original, the page shows them in place, and the person keeps one or discards them all. The person can see and the agent cannot, so the person judges and the agent keeps every option working, comparable and removable.

`references/` and `scripts/` paths are relative to the directory this `SKILL.md` was loaded from (the skill directory). Every other path is relative to the project root: the directory that holds the app's `package.json` and entry file (in a monorepo, the app's package, not the repository root). Run every command from there, because the tool treats the current directory as the project and keeps its state in `.interface/live/` under it. `LIVE` below stands for `node <skill directory>/scripts/live.mjs`. Type the full command each time; a shell variable holding it does not split into words under zsh. Run `wait` in the foreground, because its output is the next event and a background call hides it.

## What to load

| When | MANDATORY READ | Do NOT load |
|---|---|---|
| Before the first `start` | `references/session.md` | `references/variants.md`, `references/interaction.md` until a `request` arrives |
| A command exits non-zero | `references/errors.md` | |
| A `request` event arrives | `references/variants.md` | `references/refine.md` |
| The request has `brief` set | `references/briefs.md` | |
| The request has `notes` or `checks`, or an option would be easier to judge with a live control (spacing, size, an on/off treatment) | `references/extras.md` | |
| The picked element starts work or reports a result (save, submit, toggle, delete), or a variant's main difference is its feedback | `references/interaction.md` | |
| A `refine` event arrives | `references/refine.md`, and `references/variants.md` if not yet loaded; `references/extras.md` when `knobs` is not empty | `references/session.md`, `references/briefs.md` |

Design rules for the variants themselves (contrast, targets, states, motion) come from the `interface` skill when it is installed: follow the floor table ("Hold the floor on every change") in its `SKILL.md`. Without it, the quality check in `references/variants.md` is the minimum.

## Before starting

1. Confirm the dev server is running and get its URL from the person or the project scripts. The tool does not start the app, because it cannot know the right command or port.
2. Check `git status --short` for the files the session may touch. If the entry file or the likely component has uncommitted changes, say so and continue only when the person agrees, because accept and discard rewrite those files. In a project without git, say that the tool's saved copy under `.interface/live/` is the only way back.
3. Read the project design context if present (`DESIGN.md` at the root, then `docs/DESIGN.md`). When there is none, say once that variants will follow the existing code only, and offer `interface-init` if installed.

## The loop

Every command prints one JSON object on stdout with a `next` array of literal commands. Follow `next`; do not guess commands from memory.

1. `LIVE start`. Relay three things from its output: the page to open or reload, `stateDir.advice` when `.interface/live/` is not git-ignored, and the policy result when `csp` is not null. `csp.patched` lists a meta tag the tool changed for the session and `stop` restores; tell the person it happened. When `csp.blocking` is still not `false`, the tool could not or was told not to change the policy (it is set in framework config or headers, or patching was turned off): relay `csp.advice` and let the person decide. A `patched` item with `added: null` is a tag whose saved original was lost; `references/session.md` covers it. Never edit such a policy yourself, because the change is for development only and `stop` cannot revert an edit the tool did not make.
2. `LIVE wait`. It returns `event`, `timeout` or `stopped`. It blocks for up to 100 seconds, so give the shell call a timeout of at least 120 seconds; `--seconds N` (maximum 280) changes the wait, and the shell timeout must stay above it.
   - `timeout`: run `wait` again. Waiting is the normal state, so do not report it as a problem. Keep waiting while a session is open; the turn ends only through Ending below. After 2 timeouts in a row with `browsers: 0`, tell the person the page has not connected and name the URL to open. After 10 more, run `LIVE stop` and report that no page connected.
   - `stopped`: go to Ending.
   - `event`: handle it by type, then `wait` again.
3. Handle the event. Before writing anything for a `request`, answer in one line each: what is this element for, what did the person ask to change, and what must stay the same. If the three lines cannot be written from the event and the source, `fail` with the question.

| Event | Do | Then |
|---|---|---|
| `request` (prompt, brief, count, element, page, notes, checks) | `LIVE wrap --id ID`; read `references/variants.md`; write options 1 to `count` at `slotLine` in one edit | `LIVE ready --id ID` |
| `refine` (option, prompt, knobs) | Read `references/refine.md`; change only that option | `LIVE ready --id ID` |
| `accept` (option, knobs) | `LIVE accept --id ID --option K`; do every item in `cleanup` | report what was kept, then `wait` |
| `discard` | `LIVE discard --id ID`; confirm `verified` is `file` or `element`. `restored: false` with reason `not_wrapped` means nothing was in source yet, which is fine | `wait` |
| `exit` | go to Ending | |

4. When the request cannot be met (element not in source, generated file, the change needs a decision the person has not made), run `LIVE fail --id ID --message '<one sentence the person can act on>'`. Quote the message and keep quotes, backticks and `$` out of it, so the shell passes it unchanged. Quote the skill directory too when its path contains a space; the commands in `next` print it unquoted. The page removes its loader and shows the message. Never leave a request unanswered: the page keeps its waiting state until `ready` or `fail` arrives.

## Rules that hold in every session

- Write all options in one edit, and only between the slot comment and the end marker. Hot reload fires per save, so several saves show the person half-built options.
- `ready` verifies that options 1 to N exist and are non-empty. If it returns `options_incomplete`, fix the file and run it again; do not tell the person the variants are ready until `ready` returns `ok`.
- Before `ready`, run the project's checker on the edited file when one exists (for example the framework's type or template check). A compile error blanks the page the person is looking at.
- Change nothing outside the wrapped element during a session unless the person asks, because the comparison is only fair when everything else stays the same.
- `wrap` reports `element_ambiguous` with candidate files and lines when it finds more than one match. Choose with evidence from the event (`element.text`, `element.path`, `page.url`), then run `wrap` again with `--file` and `--line`. If the evidence does not single one out, `fail` and ask the person to pick a more specific element.
- After `accept`, the kept option's CSS sits in a style element beside the markup. Move it into the project's stylesheet or component styles as `cleanup` says, replace raw values with project tokens, and run the checker. The session is not finished until the file has no `data-live-` attributes and no `live-set` comments: `grep -rn -e "data-live-" -e "live-set:" -e "--knob-" -e "data-knob-" <file>` prints nothing.

## Ending

Run `LIVE stop` when the person exits, says they are done, or the turn must end for any other reason. It restores unfinished wraps and a patched policy tag, removes the overlay tag, deletes note images, prunes old session journals and halts the helper. Exit code 2 means something was left: `left` lists each file and reason; fix or report every item. A restore reported with `verified: null` could not be compared with a saved copy: read that file's diff and confirm it by hand. Then confirm with `git status --short` and `git diff --stat` (without git: read the entry file and each file `wrap` named during the session) that the only remaining changes are the options the person kept, and say so.

The one exception: the person asks to keep the session open across turns. Then skip `stop`, say that the entry file still holds the overlay tag, and start the next turn with `LIVE status`.

## Report format

While a session is open, a reply after `ready` holds the per-option lines that `references/variants.md` and `references/refine.md` define, whatever `references/briefs.md` and `references/extras.md` ask to state (ranking, assumptions, pins answered, checks fixed), and anything unverified. Nothing else. Use the block below once, when the session ends.

```
Session: <ended | still open>
Kept: <file:lines, what the kept option changes> | none
Discarded: <count of sessions restored, verified how>
Cleanup: <CSS moved to <file>, tokens used> | none needed
Left behind: <items from stop, or "nothing">
Unverified: <what was not checked in a browser, and the check that settles it>
```

## NEVER

- **NEVER edit or delete the scaffold by hand** (the `data-live-set` wrapper, the `data-live-option="0"` original, the marker comments).
  **Instead:** use `accept`, `discard`, `fail` or `stop`.
  **Why:** the tool compares against a saved original to prove the restore; a hand edit makes that proof fail or, worse, pass on the wrong content.

- **NEVER commit while a session is open.**
  **Instead:** run `stop` first, then check `git status`.
  **Why:** the entry file holds a script tag with a private token and a local port, and wrapped files hold hidden options.

- **NEVER tell the person an option is on screen because the file was saved.**
  **Instead:** say it is in source and ask them to confirm, or check with a browser tool when one is available.
  **Why:** a page without hot reload shows nothing until it is reloaded, and the agent cannot see the page.

- **NEVER answer a `refine` by rewriting the other options or the original.**
  **Instead:** change the named option only; fork shared code if the change would alter the others.
  **Why:** the person is comparing; an option that changes while they look away destroys the comparison.
