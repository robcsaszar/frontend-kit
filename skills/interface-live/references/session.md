# Session mechanics

Load this file before the first `start`. It covers what the tool needs, what it writes on disk, the exact shape of the markup the agent writes, the Content-Security-Policy cases, how to resume, and the limits to tell the person about. Error codes and their fixes are in `references/errors.md`; what the variants should look like is in `references/variants.md`.

`LIVE` stands for `node <skill directory>/scripts/live.mjs`, run from the project root.

## Requirements

- Node 20 or later (`node --version`). The tool uses built-in modules only and installs nothing.
- The app's dev server, started by the person or by the project's own script. Hot reload is what puts new options on the page; without it the person must reload after every `ready`, and the overlay tells them so.
- A git repository is optional. With one, the tool refuses files that git ignores, because those are build output.

## What the tool writes

| Path | Content | Removed by |
|---|---|---|
| `.interface/live/config.json` | which entry file gets the overlay tag, and where | kept between sessions |
| `.interface/live/helper.json`, `session.json` | helper address, process id and token; the open session and its event queue | `stop` |
| `.interface/live/originals/ID.json` | a saved copy of each wrapped file | `accept`, `discard`, `fail` during writing, `stop` |
| `.interface/live/journal/ID.jsonl` | one line per event, phase change and command of session `ID` | `stop` keeps the newest 8 journals |
| `.interface/live/notes/ID.png` | the picture of the person's notes for request `ID` | `stop` deletes the directory |
| `.interface/live/csp.json` | the original and patched text of each Content-Security-Policy meta tag `start` changed | `stop`, after it restores the tags |
| `.interface/live/helper.log` | the helper's crash output | kept |
| the entry file | one script tag between `live-overlay:begin` and `live-overlay:end` comments, and a patched policy meta tag when there is one | `stop` |
| the file that holds the picked element | the variant set described below | `accept`, `discard`, `fail`, `stop` |

`start` finds the entry file by looking for the common framework entry points and then `index.html`. When it picks the wrong one or finds none, pass it: `LIVE start --entry <file> --before "</body>"`. An older `config.json` with `files`, `insertBefore` or `insertAfter` is converted once.

## Content-Security-Policy

`start` prints `csp: null` when it finds no policy. Otherwise `csp` holds `findings` (file, line, `kind` of `meta` or `config`), `patched`, `patching`, `blocking`, `allow`, `allowNotes` and `advice`. The overlay needs the helper origin in `script-src` and `connect-src`, and `data:` in `img-src` for the notes picture.

| Case | What the tool does | Tell the person |
|---|---|---|
| A meta tag in an entry file blocks the overlay | `start` adds only the missing sources to that tag and lists the file, line and `added` sources in `patched`; `stop` restores the tag byte for byte | that the tag was patched for the session and `stop` puts it back |
| An item in `patched` has `lost` | a tag patched by an earlier `start` was edited, so its original could not be put back | the file, and that they should compare the tag with git |
| `start --no-csp-patch` and a blocking meta tag | nothing; `blocking` is `true` | `csp.advice`: the sources to add, or run `start` without the flag |
| A policy in framework config, middleware or a server header (`kind: "config"`) | nothing; the tool only reports the file, line and setting (`where`); `blocking` is `null` unless a meta tag also blocks | `csp.advice` and the values in `allow` and `allowNotes`, for development only; they decide |
| `blocking: false` and `patched` empty | nothing; the policy already allows the helper | nothing |

Never edit a policy in config or headers yourself, because `stop` restores only the tags it patched. If the person edits it, remind them to remove the entry after the session.

## The variant set

`wrap` rewrites the picked element into this shape. `box` is `span` when the element is inline text content and `div` otherwise; `wrap` prints the exact tags to use in `option.open`, `option.close` and `option.style`.

```html
<div data-live-set="ID" style="display: contents">
  <!-- live-set:begin ID -->
  <div data-live-option="0" style="display: contents">
    ...the original element, untouched...
  </div>
  <!-- live-set:slot ID: write options 1 to N below -->
  <!-- live-set:end ID -->
</div>
```

Write each option between the slot comment and the end comment, indented by `optionIndent`:

```html
<div data-live-option="1" style="display: none">
  <style>@scope { .price { font-size: var(--text-xl); } }</style>
  ...one complete replacement for the original element...
</div>
```

Rules for an option:

- Number them 1 to N with no gaps or repeats. `ready` rejects anything else and names what is missing, extra, empty or duplicated.
- Each holds one complete element that can replace the original: same bindings, same handlers, same content sources. In JSX it must have a single root, because `accept` puts it where one child stood.
- Keep `display: none` on every option. The overlay shows one at a time; an option written as visible appears stacked under the original.
- CSS for an option goes in a style element as its first child, wrapped in a bare `@scope { ... }` so its rules reach only that option. Do not put variant CSS in the project stylesheet during the session: `discard` would not remove it.
- An option may carry `data-live-knobs` on its opening tag to declare live controls; the grammar is in `references/extras.md`.
- Do not nest a set inside an option.

Per-syntax differences, all printed by `wrap`:

| Syntax | Comments | Display attribute | Style element |
|---|---|---|---|
| HTML, Svelte | `<!-- -->` | `style="display: none"` | `<style>@scope { ... }</style>` |
| Astro | `<!-- -->` | `style="display: none"` | `<style is:inline>@scope { ... }</style>` |
| Vue | `<!-- -->` | `style="display: none"` | `<component is="style">@scope { ... }</component>` |
| JSX, TSX | `{/* */}` | `style={{ display: 'none' }}` | ``<style>{`@scope { ... }`}</style>`` |

## After a page reload or a new agent turn

- `LIVE status` reports the helper, the open session and its phase, the event queue, wrapped files, entry files and the next command.
- `LIVE status --id ID` adds `history`: entry count, first and last time, phase, outcome, event counts and the last 10 commands with their result.
- `LIVE log --id ID --tail N` prints the last N journal entries (default 50, at most 1000). Read it to see what happened before a crash or in an earlier turn.
- When `session.json` is missing or unreadable, the tool rebuilds the open session and its unacknowledged events from the newest journal whose session did not close. `status` then shows that session; continue from its phase.
- `wait` acknowledges an event right after printing it. If the CLI dies between the two, the helper delivers the event again after 30 seconds with `deliveries` above 1. Handle it once: if the set is already in the file, continue from the options.
- The overlay restores itself from the session. On a page that does not contain the picked element it shows a waiting notice and keeps the session, so do not `fail` a session only because the person navigated away.
- Unsent work lives in the tab's session storage and comes back after a reload in the same tab: the picked element, the typed request, the brief, pins and strokes, the refine text, and the tuning values of each variant. A new tab starts empty.
- When the agent fails a request, the overlay puts the sent request and its marks back in the composer, also after a reload.
- The overlay reopens a dropped helper connection itself: after 1 second, doubling to at most 10 seconds, and at once when the browser comes back online or the tab becomes visible. While it waits it shows "Lost contact with the helper" and keeps the person's text and marks.
- `LIVE stop` followed by `LIVE start` gives the helper a new address and token. The open page cannot follow that; ask the person to reload, and their unsent work comes back.

## Limits to tell the person

- Without hot reload, options appear after a manual reload.
- While options are being compared, the element sits inside a `display: contents` wrapper. Parent selectors that depend on direct children or position (`>`, `:first-child`, `:nth-child`) can stop matching until the session ends. If the original looks different inside the set, say so and name the selector.
- Option CSS relies on `@scope`. In a browser without it the options render unstyled; ask which browser they use if they report that.
- One session at a time per project.

## Done when

- `LIVE status` shows no open session and no wraps, or the person chose to keep the session open.
- After `stop`: `left` is empty, the entry file has no `live-overlay` comment, `restoredCsp` lists every file that `patched` named, and `grep -rn -e "data-live-" -e "live-set:" -e "--knob-" -e "data-knob-" <touched files>` prints nothing.
- `git diff --stat` lists only files that hold a kept option or its moved CSS.
