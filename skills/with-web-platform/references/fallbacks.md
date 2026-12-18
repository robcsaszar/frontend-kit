# Fallbacks

How to ship a feature that is below the project's target. Pick the row by what happens to a user whose browser lacks the feature, then use the idiom for the language.

## Pick by consequence

| Without the feature, the user… | Class | Do |
|---|---|---|
| sees a slightly plainer page (no balance, no entry animation, default accent) | cosmetic | Ship it bare. No `@supports`, no JS. Say it is cosmetic in the ledger. |
| gets a broken or unreadable layout | layout | Write a working layout first, the modern one after it or inside `@supports`. |
| cannot complete a task (control does not open, overlay at 0,0, cannot close) | functional | Feature-detect and provide a working path: a small JS fallback, a polyfill, or the library the feature would retire. |
| gets wrong data (dates, sets, ordering) | correctness | Polyfill with an exact-semantics polyfill, or keep the library. Never approximate. |
| is exposed to injection or data leaks | security | Never depend on it. Keep the tested library as the guarantee; the platform API may be an extra layer. |

When unsure between two rows, take the stricter one.

## CSS idioms

**Cascade fallback** — the parser drops a declaration it cannot read and keeps the previous one. Plain value first, modern value second:

```css
.panel {
  background: #e8ecfb;
  background: color-mix(in oklab, var(--brand) 12%, white);
  block-size: 100vh;
  block-size: 100dvh;
}
```

This only works within one declaration block. It does not work for a value that is valid at parse time but invalid at computed-value time (a custom property holding an unsupported function): the property becomes `unset`, not the earlier value. Put the unsupported function directly in the declaration, or use `@supports`.

**@supports for blocks** — when several declarations only make sense together:

```css
.tip { position: absolute; inset-block-start: 100%; inset-inline-start: 0; }
@supports (anchor-name: --a) {
  .tip { position: fixed; position-anchor: --info; position-area: block-end; inset: auto; }
}
```

- Selector support: `@supports selector(:has(a))`.
- At-rule support: `@supports at-rule(@scope)` is itself new; prefer testing a property that ships with the at-rule.
- Never put an unsupported selector in a shared selector list (`.a:has(b), .c`): the whole rule is dropped.

**Fail-closed features** — `@scope`, `@container`, `@layer` rules are ignored entirely by engines without them. Their contents must be enhancements over unscoped, unqueried base styles.

## HTML idioms

**Unknown attributes are inert** — `closedby`, `command`/`commandfor`, `name` on `details`, `fetchpriority`, `loading` are ignored where unsupported. Decide per row above whether ignoring is acceptable; when it is not, add the JS equivalent behind a detect. `popover="hint"` is the exception: it becomes a manual popover, hidden until shown and never light-dismissed.

**Detect attributes through properties**:

```js
const has = {
  popover: HTMLElement.prototype.hasOwnProperty("popover"),
  closedBy: "closedBy" in HTMLDialogElement.prototype,
  commands: "command" in HTMLButtonElement.prototype,
  detailsName: "name" in HTMLDetailsElement.prototype,
};
```

**Unknown elements render their children** — `<geolocation>`, `<model>` and similar new elements: put a working `<button>` (or image) inside; engines that support the element use it, the rest show the child.

## JavaScript idioms

**Detect, do not sniff** — `if ("navigation" in window)`, `typeof Element.prototype.setHTML === "function"`, `globalThis.scheduler?.yield`. Never branch on the user-agent string.

**Polyfill vs transpile** — missing functions (`Object.groupBy`, `Set.prototype.union`, `Temporal`) can be polyfilled; missing syntax (`using`, decorators, top-level await in classic scripts) cannot, and needs a build step or must be avoided. A syntax error in a module stops the whole module, not one line.

**Load polyfills conditionally**:

```js
if (!("groupBy" in Object)) await import("./polyfills/group-by.js");
```

Keep polyfills out of the bundle when the target already has the feature.

**Same behavior, or say so** — when swapping a library for a built-in, compare outputs on edge inputs (empty, `null`, ordering, time zones). If any differ, either keep the library for that call or state the difference to the user.

## Removing old fallbacks

When a feature has reached the project's target, delete the fallback it no longer needs, and the library if nothing else uses it: `-webkit-` prefixes for unprefixed properties, Sass used only for nesting and color functions, focus-trap libraries around `showModal()`, `smoothscroll-polyfill`, `intersection-observer` polyfills, `array.prototype.at` shims, `core-js` entries for Widely features. Check the lockfile and imports before removing a dependency.
