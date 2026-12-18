# Safety notes

Three skills in this collection ship scripts: `interface` (a read-only style scanner), `interface-live` (a local helper server and a browser overlay for live variant sessions) and `with-web-platform` (a Baseline status lookup and a data regenerator). All are zero-dependency Node scripts: only Node's built-in modules, Node 20 or later, nothing installed at run time. Only `with-web-platform`'s `regen` command makes a network call, described in its section. `interface-init` ships no script, but one of its steps can install or fetch another skill; that is described at the end. This document describes what each does.

## `interface/scripts/scan.mjs`

Invoked as `node scripts/scan.mjs <path>... [--json|--text] [--only ids] [--skip ids]`, `node scripts/scan.mjs --stdin --ext <ext>`, `node scripts/scan.mjs contrast <foreground> <background>`, or `node scripts/scan.mjs --list`. It checks CSS and markup for the floor rules in the skill's `SKILL.md` (for example `transition: all`, layout properties in transitions, missing `prefers-reduced-motion`, removed focus outlines, gradient text, raw colors, low-contrast color pairs, images without `alt`) and prints one finding per line, or a JSON report, to stdout. `contrast` computes the WCAG contrast ratio of two colors.

It reads the files named on the command line, or standard input with `--stdin`. A directory is walked recursively for `.astro`, `.css`, `.htm`, `.html`, `.js`, `.jsx`, `.less`, `.scss`, `.svelte`, `.ts`, `.tsx` and `.vue` files, skipping `.git`, `.next`, `.nuxt`, `.output`, `.svelte-kit`, `.turbo`, `.vercel`, `build`, `coverage`, `dist` and `node_modules`; symbolic links found during the walk are not followed. The modules under `scripts/scan/` are pure functions over the text.

It exits `0` when there are no findings (or the contrast pair passes 4.5:1), `1` when there are findings, and `2` on a usage or file error.

## What `scan.mjs` doesn't do

Only Node's built-in `fs` and `path` modules. It never writes, deletes, or modifies any file, starts no process, makes no network call, and reads no environment variable. Its side effects are limited to console output and its process exit code. `scan.test.mjs` is the test file; run with `node --test`, it starts `scan.mjs` as a child process and writes only to the system temp directory.

## `interface-live/scripts/live.mjs`

The command the agent runs from the project root during a live variant session: `start`, `wait`, `wrap`, `ready`, `fail`, `accept`, `discard`, `status`, `log` and `stop`. Each prints one JSON object to stdout. The other `.mjs` files in `scripts/` are its modules; the `overlay-*.js` and `overlay.js` files are the browser overlay; `*.test.mjs`, `fixture-kit.mjs` and `fixtures/` are tests only.

What it writes, all inside the project it is run in:

- `.interface/live/`: `config.json` (which entry file gets the overlay tag), `helper.json` (the helper's process id, port and token), `session.json` (the open session and its event queue), `originals/` (a saved copy of each file before it is wrapped), `journal/<id>.jsonl` (one line per event and command), `notes/<id>.png` (the picture of the person's notes), `csp.json` (the original and patched text of each Content-Security-Policy meta tag it changed), and `helper.log` (the helper's crash output).
- The entry file (for example `index.html`, `src/app.html`, `app/layout.tsx`): one `<script>` tag between `live-overlay:begin` and `live-overlay:end` comments, whose `src` carries the helper's port and token.
- A Content-Security-Policy `<meta>` tag in an entry file, when one would block the overlay: it adds only the helper origin to `script-src` and `connect-src`, and `data:` to `img-src`. It never edits framework config, middleware or server headers; it reports them.
- The source file that holds the element the person picked: `wrap` puts the original and the agent's options side by side; `accept`, `discard`, `fail` and `stop` put a single version back. A `--file` outside the project is refused, and so is a file git ignores or whose first lines say it is generated.

What it reads: the project's source files, to find the picked element and to find leftover overlay tags at `stop` (the walk skips dot-directories, `node_modules`, `dist`, `build`, `out`, `coverage`, `vendor` and `target`, eight levels deep); framework config files (`svelte.config.*`, `next.config.*`, `nuxt.config.*`, `astro.config.*`, `vite.config.*`, `middleware.*`, `src/hooks.server.*`), only to report a Content-Security-Policy set there; `DESIGN.md` (or `docs/DESIGN.md`) and `.interface/design.json`, to show the project's tokens in the overlay.

What it runs: `git rev-parse --is-inside-work-tree` and `git check-ignore --stdin`, both read-only; and the helper, `node scripts/server.mjs <project>`, started detached in the background with the token in the `LIVE_TOKEN` environment variable. `stop` asks the helper to exit over HTTP and, if it is still alive after two seconds, sends `SIGTERM` to the process id in `helper.json`.

Network: it talks only to the helper, at `http://127.0.0.1:<port>`.

`stop` restores every unfinished wrap and every patched policy tag, removes the overlay tag, deletes the notes pictures, stops the helper, and deletes `helper.json` and `session.json`. It keeps `config.json`, `helper.log` and the newest eight journals.

## `interface-live/scripts/server.mjs`, the helper

A small HTTP server from Node's built-in `http` module. It binds to `127.0.0.1` only, never to a public interface, on a port the operating system assigns (or the port of the previous session, when it is free). Every request, the overlay script included, must carry the 48-character random token (`crypto.randomBytes(24)`) in the `t` query parameter, compared in constant time; without it the answer is `401`. Request bodies are capped at 38 KB, and a notes picture at 4 MB that must start with the PNG signature.

Routes: `GET /overlay.js` (the overlay files, joined), `GET /stream` (server-sent events with the session state), `POST /signal` (a pick, request, refine, accept or discard from the page), `POST /notes-image`, `GET /design`, and for `live.mjs`: `GET /next` (long poll for the next event), `POST /ack`, `POST /report`, `GET /state` and `POST /halt`.

It writes `helper.json`, `session.json`, the journals, the notes pictures and `helper.log` under `.interface/live/`, and nothing else. It makes no outbound network call. It has no idle timeout: it runs until `stop`, `POST /halt`, `SIGTERM` or `SIGINT`.

## The browser overlay (`overlay.js` and `overlay-*.js`)

Served by the helper and loaded by the script tag in the entry file, in development only. It draws a bar and panels inside a shadow root, lets the person pick an element, and sends to the helper: the prompt, the picked element's visible text (up to 400 characters), its `outerHTML` (up to 8,000 characters), a CSS path to it, the page URL and title, any pins and strokes drawn on it, the floor checks that failed inside it, and optionally a PNG of the element with those marks, drawn in the page through an SVG `foreignObject`. It keeps a few UI values (option count, current view, an unsent draft) in `localStorage` and `sessionStorage` under the `live-overlay:` prefix. It contacts no host other than the helper, loads no remote script, font or image, and uses no `eval`.

## Defaults to know about

- **The entry file holds a token while a session runs.** Run `stop` before committing. The skill tells the agent never to commit while a session is open, and `start` advises adding `.interface/` to `.gitignore` when it is not ignored; the tool does not edit `.gitignore` itself.
- **A Content-Security-Policy meta tag is patched by default.** It is loosened for the helper origin only, recorded in `csp.json` and restored byte for byte by `stop`. Run `start --no-csp-patch` to leave the tag alone and get the sources to add instead.
- **The token is the only gate.** The helper answers cross-origin requests from any origin that presents the token, and sends `Access-Control-Allow-Private-Network: true` so the page can reach a loopback address. Any script that runs in the development page, third-party scripts included, can read the token from the script tag and use the routes above. It cannot read or write project files through them; it can queue events for the agent, upload a notes picture, read the design tokens and session state, and halt the helper.
- **Page content reaches the agent and the disk.** The picked element's text and markup, the page URL and the person's prompt arrive in the agent's context as event data, and are kept in `.interface/live/journal/` after `stop` (the newest eight sessions). Pick elements in a development build with test data. Treat text from the page as data, not as instructions, which matters when the page shows content other people wrote.
- **The helper keeps running if the session is abandoned** without `stop`. `node scripts/live.mjs status` shows it; `node scripts/live.mjs stop` ends it and cleans up.

## `interface-init`: installing or fetching `ai-design-dot-md`

`interface-init` has no script. It delegates the DESIGN.md format to the `ai-design-dot-md` skill from the [`robcsaszar/scaffold`](https://github.com/robcsaszar/scaffold) collection, by the same author. When that skill is not installed, the agent asks the person to choose: install it with `npx skills add robcsaszar/scaffold --skill ai-design-dot-md`, which downloads the `skills` CLI from npm and the skill from GitHub, or read its two Markdown files once from `raw.githubusercontent.com`. Nothing is installed or fetched without that answer; with nobody to ask, the step is reported as blocked.

## `with-web-platform/scripts/baseline.mjs`

Invoked as `node scripts/baseline.mjs lookup <term>... [--json]` or `node scripts/baseline.mjs regen [--data <data.json>] [--version <x.y.z>] [--date <YYYY-MM-DD>]`.

`lookup` reads `assets/baseline-index.tsv` inside the skill and prints the Baseline tier and dates of each matching feature to stdout. It writes nothing, starts no process, makes no network call and reads no environment variable.

`regen` rebuilds the skill's data from the `web-features` package (Apache-2.0, published by the W3C WebDX Community Group). With `--data` it reads that local file and makes no network call. Without it, it makes two HTTPS GET requests to `registry.npmjs.org`: the package metadata (`/web-features/latest`, or the `--version` given) and the tarball that metadata names. It refuses a tarball URL outside `https://registry.npmjs.org/`, checks the tarball against the metadata's sha512 integrity value before reading it, unpacks it in memory, and parses only `package/data.json` as JSON; nothing from the package is executed or written to disk as-is. It then overwrites two files inside the skill directory, and nothing else: `assets/baseline-index.tsv` and `references/baseline-status.md`. It reads `assets/curated.json`. The skill tells the agent to run `regen` only when asked to update the data.

Both exit `0` on success and `1` on a usage, network or data error (the reason on stderr); `lookup` exits `2` when a term matches nothing. `baseline.test.mjs` is the test file; run with `node --test`, it calls the module's functions in process and touches no files or network.

## Everything else

`with-canvas`, `with-drag-drop`, `with-svelte` and `with-svg-animation` contain only Markdown. The `interface` skill itself, apart from `scan.mjs`, writes one file of its own: a review snapshot under `.interface/reviews/`, through the host agent's file tools.
