# JavaScript

Built-ins that retire lodash, moment, date-fns helpers and hand-rolled utilities, and the semantic differences that make a swap not identical. Look each id up (`node scripts/baseline.mjs lookup <id>`) before relying on it.

TypeScript: `lib` adds types only, it never polyfills. Set `lib` to match the project's browser target, not the newest available, or the compiler will accept calls that throw at run time.

## Contents

- [Arrays and objects](#arrays-and-objects)
- [Sets, maps and iterators](#sets-maps-and-iterators)
- [Promises and async](#promises-and-async)
- [Dates and Intl](#dates-and-intl)
- [Strings, regex, binary](#strings-regex-binary)
- [Language](#language)
- [Not available: do not write](#not-available-do-not-write)

## Arrays and objects

| Instead of | Use | id | Not identical because |
|---|---|---|---|
| `arr[arr.length - 1]` | `arr.at(-1)` | `array-at` | — |
| `arr.slice().reverse().find(f)` | `arr.findLast(f)` | `array-findlast` | — |
| `arr.slice().sort(f)` | `arr.toSorted(f)` | `array-by-copy` | Also `toReversed`, `toSpliced`, `with(i, v)`. Holes become `undefined`. |
| `_.groupBy(arr, key)` | `Object.groupBy(arr, (x) => x.key)` | `array-group` | Returns a null-prototype object: no `hasOwnProperty`, `toString`, and JSON output is the same. Takes a callback, not a property name. Throws on `null`/`undefined` input where lodash returns `{}`. `Map.groupBy` for non-string keys. |
| `Object.prototype.hasOwnProperty.call(o, k)` | `Object.hasOwn(o, k)` | `object-hasown` | Works on null-prototype objects. |
| `JSON.parse(JSON.stringify(x))`, `_.cloneDeep` | `structuredClone(x)` | `structured-clone` | Keeps `Date`, `Map`, `Set`, `undefined`, cycles; throws on functions and DOM nodes; class instances come back as plain objects. Not a drop-in when callers rely on JSON flattening. |
| `await Promise.all([...asyncIterable])` style collectors | `await Array.fromAsync(iterable)` | `array-fromasync` | Awaits items sequentially, not in parallel. |

## Sets, maps and iterators

**Set methods** — `set-methods`. `a.union(b)`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`, `isSupersetOf`, `isDisjointFrom`. Retire `_.union`, `_.intersection`, `_.difference`. Result order follows the receiver for most methods, but `intersection` may iterate the smaller set: when order matters, filter instead (`[...a].filter((x) => b.has(x))`). The argument may be any set-like (`size`, `has`, `keys`); a plain array is not set-like.

**Map upsert** — `getorinsert`. `map.getOrInsert(key, [])` and `getOrInsertComputed(key, () => …)` replace `if (!m.has(k)) m.set(k, …)`.

**Iterator helpers** — `iterator-methods`. `iter.map`, `filter`, `take`, `drop`, `flatMap`, `reduce`, `toArray`, `some`, `every`, `find`, and `Iterator.from()`. Lazy: nothing runs until consumed. Use them on generators and `map.entries()` without materializing arrays. Arrays have their own eager methods; `arr.values().map(…)` returns an iterator, not an array.

## Promises and async

**Promise.withResolvers** — `promise-withresolvers`. `const { promise, resolve, reject } = Promise.withResolvers();` retires the deferred pattern.

**Promise.try** — `promise-try`. Wraps a function that might throw synchronously or return a promise into one promise.

**AbortSignal.timeout / any** — `abortsignal-timeout`, `abortsignal-any` (`web-apis.md`). `AbortSignal.timeout(ms)` rejects with a `TimeoutError` `DOMException`, not `AbortError`; callers that check `err.name === "AbortError"` must accept both.

**Top-level await** — `top-level-await`. Modules only. A slow top-level await blocks every module that imports it, so keep it out of shared modules.

## Dates and Intl

**Temporal** — `temporal`. Retires moment, Luxon and most date-fns. `Temporal.PlainDate.from("2026-01-05").add({ days: 7 }).toString()` is a calendar date with no time zone trap. Until it is at the project's target, use a polyfill (`temporal-polyfill` or `@js-temporal/polyfill`) or keep the library; do not hand-write date math. `Date` parses `"2026-01-05"` as UTC midnight but `"2026-01-05T00:00"` as local: moment-compatible code must preserve which one it used.

**Intl** — `intl-segmenter`, `intl-list-format`, `intl-relative-time-format`, `intl-duration-format`. `Intl.Segmenter` for grapheme-safe truncation and word counts (emoji and combined characters), `ListFormat` for "a, b, and c", `RelativeTimeFormat` for "3 days ago", `DurationFormat` for "1 hr 5 min". Retire hand-rolled pluralization and the `timeago` family. `Intl.NumberFormat` and `DateTimeFormat` retire `numeral`/`accounting`.

## Strings, regex, binary

**RegExp.escape** — `regexp-escape`. Escapes user input for `new RegExp()`; retires `_.escapeRegExp`.

**The `v` flag** — set notation and properties of strings in character classes (`/[\p{Emoji}--\p{ASCII}]/v`). Part of `regexp` in the data; it is older than the rest of this section.

**Well-formed strings** — `string-wellformed`. `str.toWellFormed()` before `encodeURIComponent` stops it throwing on lone surrogates.

**Base64 and hex** — `uint8array-base64-hex`. `bytes.toBase64({ alphabet: "base64url" })`, `Uint8Array.fromBase64(s)`. Retires `btoa(String.fromCharCode(...bytes))`, which overflows the stack on large arrays, has no base64url alphabet, and throws `InvalidCharacterError` when given text above U+00FF.

**Float16Array, Math.sumPrecise, resizable buffers** — `float16array`, `math-sum-precise`, `resizable-buffers`. Niche; check status before use.

## Language

**Class fields, private members, static blocks** — `class-syntax`. `#x in obj` is a brand check that does not throw.

**Explicit resource management** — `explicit-resource-management`. `using res = open();` calls `res[Symbol.dispose]()` at scope exit; `await using` for async; `DisposableStack` to collect several. New: below target it is a syntax error, not a missing function, so it needs a transpiler, not a polyfill.

**JSON modules** — `json-modules`. `import data from "./data.json" with { type: "json" };` The `with` keyword replaced the earlier `assert`; never write `assert`.

**Error cause** — `error-cause`. `throw new Error("Save failed", { cause: err })` keeps the chain.

**Error.isError** — `is-error`. Limited; `err instanceof Error` fails across realms (iframes), which is the only case it solves.

## Not available: do not write

- **Decorators** (`@decorator` on classes and members): no engine ships standard decorators; transpile or avoid. Not in web-features. TypeScript's `experimentalDecorators` emit is compiled code, not the platform feature.
- **Hand-rolled HTML sanitizers**: see `web-apis.md` (Sanitizer). A regex or allowlist written for the task is not a sanitizer.
