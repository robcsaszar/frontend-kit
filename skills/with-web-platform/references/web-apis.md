# Web APIs

Platform APIs that retire libraries and polling patterns. Each entry gives the feature-detect expression; look the id up (`node scripts/baseline.mjs lookup <id>`) to decide whether the detect is needed.

## Contents

- [Navigation and transitions](#navigation-and-transitions)
- [Observing instead of polling](#observing-instead-of-polling)
- [Scheduling and responsiveness](#scheduling-and-responsiveness)
- [Network, URLs, cancellation](#network-urls-cancellation)
- [Security: HTML and script sinks](#security-html-and-script-sinks)
- [DOM and components](#dom-and-components)
- [Storage, files, clipboard, sharing](#storage-files-clipboard-sharing)
- [Measuring Core Web Vitals](#measuring-core-web-vitals)
- [Chromium-only: enhancement at most](#chromium-only-enhancement-at-most)

## Navigation and transitions

**View Transitions** — `view-transitions`. Detect: `document.startViewTransition`.

```js
function swap(update) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  document.startViewTransition(update);
}
```

`update` may return a promise; the old state stays frozen on screen until it settles, so keep it short. Never call `startViewTransition` without the no-support branch: it throws `TypeError` where missing.

**Navigation API** — `navigation`. Detect: `"navigation" in window`. Retires `history.pushState` + `popstate` + link-click interception.

```js
navigation.addEventListener("navigate", (e) => {
  if (!e.canIntercept || e.hashChange || e.downloadRequest) return;
  const url = new URL(e.destination.url);
  if (url.origin !== location.origin) return;
  e.intercept({ handler: () => render(url) });
});
```

Frameworks with their own router (SvelteKit, Next, Nuxt, Remix) already own navigation; do not add a second interceptor. Below target, keep the History API router.

**CloseWatcher** — `closewatcher`. Esc and the Android back gesture for custom overlays. `dialog` and `popover` already get this; only a custom overlay needs it.

## Observing instead of polling

**IntersectionObserver, ResizeObserver, MutationObserver** — `intersection-observer`, `resize-observer`. Retire scroll/resize listeners with `getBoundingClientRect()`. For component layout, prefer container queries (`css.md`); ResizeObserver is for JS that needs the size (canvas, virtualization).

**scrollend** — `scrollend`. Detect: `"onscrollend" in window`. Retires debounced `scroll` + timeout. Below target, fall back to a 100 ms debounce of `scroll`.

**checkVisibility** — `check-visibility`. `el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })` replaces walking ancestors for `display: none`.

**Web Animations** — `web-animations`. `el.animate(keyframes, { duration, easing, fill })` returns an `Animation` with `finished` (a promise), `cancel()`, `reverse()`, and `commitStyles()` to keep the end state. Retires most animation libraries for DOM tweening. Respect `prefers-reduced-motion` in JS too; CSS media queries do not reach `animate()`.

## Scheduling and responsiveness

**scheduler.yield / postTask** — `scheduler`. Detect: `globalThis.scheduler?.yield`. Limited. Break long loops so input stays responsive:

```js
const yieldToMain = () =>
  globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0));

async function processAll(items, fn) {
  let last = performance.now();
  for (const item of items) {
    fn(item);
    if (performance.now() - last > 40) { await yieldToMain(); last = performance.now(); }
  }
}
```

A function that yields becomes async: every caller must await it. Say so when changing a sync API.

**requestIdleCallback** — `requestidlecallback`. Limited (missing in Safari). Use `setTimeout` as the fallback, never as the only path for work that must happen.

**Web Workers** — module workers (`new Worker(url, { type: "module" })`) for CPU work that does not touch the DOM; yielding does not make heavy work cheaper, a worker moves it off the main thread.

## Network, URLs, cancellation

**AbortSignal.timeout / any** — `abortsignal-timeout`, `abortsignal-any`.

```js
const signal = AbortSignal.any([userController.signal, AbortSignal.timeout(5000)]);
const res = await fetch(url, { signal });
```

A timeout rejects with `TimeoutError`, a manual abort with `AbortError` (or the reason given to `abort()`).

**URL.canParse / URL.parse** — `url-canparse`. `URL.canParse(input, base)` replaces try/catch around `new URL()`; `URL.parse()` returns `null` instead of throwing. `URL.parse` is newer than `canParse`; look it up.

**URLPattern** — `urlpattern`. Detect: `"URLPattern" in globalThis`. `new URLPattern({ pathname: "/posts/:slug" }).exec(url)?.pathname.groups.slug` replaces path-to-regexp in client routers and service workers.

**Compression Streams** — `compression-streams`. `blob.stream().pipeThrough(new CompressionStream("gzip"))` retires pako for gzip/deflate.

**BroadcastChannel, Web Locks** — `broadcast-channel`, `web-locks`. Cross-tab messages, and `navigator.locks.request("sync", async () => …)` so one tab runs a job at a time. Retires localStorage-event hacks.

## Security: HTML and script sinks

**Sanitizer / setHTML** — `sanitizer`. Detect: `typeof Element.prototype.setHTML === "function"`. Limited. Until it is at the project's target:

- Keep or add a maintained sanitizer library (DOMPurify) for untrusted HTML. Do not write an allowlist, a regex, or a `DOMParser` walk for the task: sanitizers fail on parser differentials and mutation XSS that a one-off cannot anticipate.
- Where `setHTML` exists it is safe by default (it strips script-capable markup even with a permissive config); it can be used as the primary path with the library as the fallback.
- When the output is text, not HTML, use `textContent` and skip sanitizing entirely.

**Trusted Types** — `trusted-types`. A CSP (`require-trusted-types-for 'script'`) that makes `innerHTML`, `eval` and script URL sinks refuse plain strings. Roll out with `Content-Security-Policy-Report-Only` first; it breaks third-party scripts that assign strings to sinks.

## DOM and components

**moveBefore** — `move-before`. Detect: `"moveBefore" in Element.prototype`. Moves a node without resetting iframes, focus, animations or video playback. Limited; fall back to `insertBefore`.

**Custom elements** — `autonomous-custom-elements`, `form-associated-custom-elements`, `state`, `aria-attribute-reflection`, `scoped-custom-element-registries`. `static formAssociated = true` + `attachInternals()` makes a custom element take part in forms and validation; `internals.states.add("checked")` exposes `:state(checked)` for styling; `internals.role`/`ariaChecked` set default semantics without sprouting attributes. Scoped registries (two versions of a tag on one page) are new; check.

**Declarative shadow DOM** — see `html.md`.

## Storage, files, clipboard, sharing

**Async Clipboard** — `async-clipboard`. `navigator.clipboard.writeText(s)` in a user gesture, on a secure origin. Reading needs a permission prompt; rich `ClipboardItem` types beyond text and PNG vary by engine.

**Web Share** — `share`. Detect: `navigator.canShare?.(data)`. Limited (desktop gaps). Always keep a copy-link fallback button.

**OPFS** — `origin-private-file-system`. `navigator.storage.getDirectory()` for fast private files (SQLite-in-the-browser). Not user-visible. `file-system-access` (pickers that write user files) is Chromium-only: use `<input type="file">` and a download link as the fallback.

**Storage persistence** — `navigator.storage.persist()` before storing data the user would miss; browsers can evict otherwise.

## Measuring Core Web Vitals

- Use the `web-vitals` library (`onLCP`, `onINP`, `onCLS`) rather than raw `PerformanceObserver` code: it handles bfcache restores, prerendering and visibility edge cases. FID is gone; INP replaced it.
- `layout-shift` entries (CLS) and Long Animation Frames (`long-animation-frames`) are not in every engine. A missing metric in some browsers is expected; do not treat it as zero.
- Attribution builds (`web-vitals/attribution`) identify the slow interaction or element; ship them only in sampled sessions.

## Chromium-only: enhancement at most

Look up before use, and keep a path that works without them: `file-system-access`, `eyedropper`, `document-picture-in-picture` (not in Safari), `long-animation-frames`, Compute Pressure, Storage Buckets, FedCM, Observable, `webgpu` (check: engine support is uneven by platform). `webtransport` and `webcodecs` have gaps on some platforms; check the missing column.
