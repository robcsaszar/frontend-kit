# HTML

Elements and attributes that replace widget scripts and hand-wired ARIA. Look each id up (`node scripts/baseline.mjs lookup <id>`) before relying on it; the fallback line applies when the tier is below the project's target.

## Contents

- [Dialogs](#dialogs)
- [Popovers, menus and tooltips](#popovers-menus-and-tooltips)
- [Disclosure and accordions](#disclosure-and-accordions)
- [Forms and inputs](#forms-and-inputs)
- [Loading and performance](#loading-and-performance)
- [Components and modules](#components-and-modules)
- [Semantics](#semantics)

## Dialogs

**dialog + showModal()** — `dialog`. Retires focus-trap libraries and hand-built modals. `showModal()` puts the dialog in the top layer, makes the rest of the page inert, closes on Esc, and returns focus to the opener on close.

```html
<button commandfor="confirm" command="show-modal">Delete account</button>
<dialog id="confirm" closedby="any" aria-labelledby="confirm-title">
  <h2 id="confirm-title">Delete your account?</h2>
  <form method="dialog">
    <button value="cancel" autofocus>Cancel</button>
    <button value="delete">Delete</button>
  </form>
</dialog>
```

- `dialog.returnValue` holds the `value` of the button that closed it; listen for `close`.
- `autofocus` inside the dialog decides initial focus. Put it on the safe action for destructive confirmations.
- `show()` (non-modal) does not trap focus or block the page. Use `showModal()` for anything that needs an answer.
- Older Safari restored focus inconsistently. When the target includes it, store `document.activeElement` before opening and refocus it on `close`.

**closedby** — `dialog-closedby`. `closedby="any"` adds light dismiss (click outside), `"closerequest"` keeps Esc only, `"none"` blocks both. Fallback for light dismiss when below target:

```js
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close(); // the backdrop click lands on the dialog element itself
});
```

Give the dialog's content a wrapper with padding so clicks on the padding do not count as backdrop clicks.

**requestClose()** — `requestclose`. Fires `cancel` first, so an "unsaved changes" guard can call `preventDefault()`. `close()` skips the guard.

## Popovers, menus and tooltips

**popover** — `popover`. Retires dropdown and toggletip scripts. `popover` (auto) gives top layer, light dismiss, Esc, and closes other auto popovers; `popover="manual"` does none of the dismissal.

```html
<button popovertarget="tip" aria-label="About email notifications">i</button>
<div id="tip" popover>Sent at most once a day.</div>
```

- `popovertarget` wires `aria-expanded` and the accessibility relation; do not add them by hand.
- Popover is not modal: focus is not trapped and the page stays interactive. A confirmation is a `dialog`, not a popover.
- Position it with CSS anchor positioning (`css.md`); a popover is centered in the viewport by default.
- Below target, hide `[popover]:not(:popover-open)` yourself and toggle with JS; check `HTMLElement.prototype.hasOwnProperty("popover")`.

**popover="hint"** — `popover-hint`. Hover/focus hints that do not close an open auto popover (a tooltip over an open menu). Engines without it treat the unknown value as `manual`, so it never light-dismisses; add a close path.

**Invoker commands** — `invoker-commands`. `commandfor` + `command` (`show-modal`, `close`, `request-close`, `toggle-popover`, `show-popover`, `hide-popover`, or a custom `--name`) wire buttons to dialogs and popovers without JS. Custom commands arrive as a `command` event on the target. Below target, a click listener on `[commandfor]` that calls the method is the fallback.

**Interest invokers** — `interest-invokers`. `interestfor` opens on hover, focus or long-press. Limited; never the only way to reach content. Use a click-triggered popover as the baseline.

## Disclosure and accordions

**details / summary** — `details`. Retires accordion scripts; content is in the DOM, findable with find-in-page, and keyboard-operable.

**Exclusive accordion** — `details-name`. Same `name` on several `details` makes them one-open-at-a-time. Below target the items open independently; acceptable unless the design depends on it, then close siblings on `toggle`.

**Animating the body** — `::details-content` (`css.md`). Never animate by toggling `open` with a timeout; the content's accessibility state changes immediately.

**hidden="until-found"** — `hidden-until-found`. Collapsed content that find-in-page and fragment links can reveal (`beforematch` event). Limited: engines without it treat the attribute as plain `hidden`, so the content is unreachable by search there. Acceptable only when it is also reachable another way.

## Forms and inputs

**Native validation** — `required`, `pattern`, `min`/`max`, `type="email"`, with `:user-invalid` for styling (`css.md`). `setCustomValidity()` for server-side messages; clear it with `""` on the next `input`.

**Input hints** — `inputmode`, `enterkeyhint`, `autocomplete`. `autocomplete="one-time-code"`, `"new-password"`, `"street-address"` get autofill right; `inputmode="numeric"` instead of `type="number"` for codes and card numbers (number inputs drop leading zeros and accept `e`).

**Date and time inputs** — `input-date-time`. Native pickers are fine for single dates. They do not do ranges, and their display format follows the browser locale, not the page.

**Switch** — `switch-control`. `<input type="checkbox" switch>` is limited; a styled checkbox with `role="switch"` is the interoperable choice.

**contenteditable="plaintext-only"** — `contenteditable-plaintextonly`. Editable text without pasted markup. Below target, the fallback is `contenteditable="true"` plus a `paste` handler that inserts `clipboardData.getData("text/plain")`.

## Loading and performance

**Lazy images and iframes** — `loading-lazy`. `loading="lazy"` on below-the-fold media only; never on the LCP image. Give width and height (or `aspect-ratio`) so lazy media do not shift layout.

**fetchpriority** — `fetch-priority`. `fetchpriority="high"` on the LCP image, `"low"` on carousel slides after the first. Unsupported engines ignore it.

**Responsive images** — `srcset`/`sizes`, `picture`, `avif`. Serve AVIF with a WebP or JPEG `source` after it in `picture`; the browser takes the first type it supports.

**modulepreload** — `modulepreload`. Preload an ES module and its parse, without waiting for the import graph.

**Speculation rules** — `speculation-rules`. Prerender or prefetch likely next pages:

```html
<script type="speculationrules">
{ "prerender": [{ "where": { "href_matches": "/*" }, "eagerness": "moderate" }] }
</script>
```

Limited, and support differs by action (some engines prefetch only). Unsupported engines ignore the script. Exclude logout and state-changing URLs, and do not count prerendered page views as visits until `document.prerendering` is false.

## Components and modules

**Declarative shadow DOM** — `declarative-shadow-dom`. `<template shadowrootmode="open">` inside a host renders server-side shadow roots without JS. Parsing it with `innerHTML` does nothing; use `setHTMLUnsafe()` or `Document.parseHTMLUnsafe()` for strings that contain it.

**Import maps** — `import-maps`, `import-maps-multiple`. Bare specifiers in the browser without a bundler. The map must appear before the first module script that needs it; multiple maps are newer — check before splitting.

## Semantics

**search** — `search`. Landmark for search forms; replaces `<form role="search">`.

**inert** — `inert`. Removes a subtree from focus and the accessibility tree; use it for off-canvas navigation when it is closed, instead of `tabindex="-1"` on every link.
