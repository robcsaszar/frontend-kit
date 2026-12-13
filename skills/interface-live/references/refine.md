# Handle `refine`

Load this file when a `refine` event arrives. It is the only home of the refinement rules.

Event: `{id, option, prompt, knobs}`. The person is comparing the options of session `id`, has option `option` on screen, and typed `prompt` as a change to **that option only**. `knobs` holds the current values of that option's live controls by name, for example `{"gap": 16, "tone": "bold", "badge": false}`; it is `{}` when the option declares none. The page shows its loader over the element until `ready` or `fail` arrives.

## Steps

1. **Read the set.** Open the file that holds `live-set:begin ID` (`LIVE status` lists it under `wraps`). Locate the element with `data-live-option="K"`, the style element at its top, and anything it renders that lives elsewhere (snippets, helpers, state written for this session). Copy the original and the other options aside so you can compare them after the edit.
2. **Make the control values the defaults.** When `knobs` is not empty, write each value as the default in option K's `data-live-knobs` declaration (a range keeps its unit, `true` and `false` become `on` and `off`, a steps value is the word), and change each matching `var(--knob-NAME, ...)` fallback to the same value. Do this before the prompt, because the person tuned the option to where the prompt starts from. The grammar is in `references/extras.md`. Check: the option rendered at its new defaults matches what the person had on screen.
3. **Apply the prompt to this option.** Keep the option's primary axis and change what the prompt asks. Keep the lock line, identity and token rules from `references/variants.md`, because a refinement prompt carries no permission to change behavior. A prompt that asks for something another option has is fine: rewrite the idea inside option K, and do not copy markup or style rules across options, because shared code makes the next refinement leak. When the prompt changes a property a control drives, update or remove that control so it still does something visible.
4. **Leave the rest alone.** Do not touch option 0 (the original), the other options, or their style elements. Code or styles shared by several options (a snippet, a helper, script state, a style rule several options use) may change only if every other option renders the same afterwards; otherwise fork a copy for option K and change the copy. Check: the original and every other option are byte-identical to the copies from step 1, and no rule written for this session is used by both option K and another option.
5. **Watch for convergence.** Run the distinctness test in `references/variants.md` on option K against each other option. If the edited K matches another option on arrangement and on primary axis and direction, say so in the reply and ask whether to keep both, because two equal options leave the person nothing to compare.
6. **One edit where you can.** Hot reload re-renders the page on each save, and the overlay puts the same option back on screen itself.
7. **Check it.** Run the quality check in `references/variants.md` on option K, then the framework's checker on the file when the project has one, then signal:

```bash
LIVE ready --id ID
```

The bar returns to comparing on the same option, with its controls at the new defaults. Tell the person in one or two sentences what changed in option K and that the others were not touched. Use the form of the per-option line: number, what changed, where to look. Example: "Variant 2: the action button sits beside the value from 600 px up and stays full width below that; the other variants are unchanged." Describe only changes that take effect (the specificity check in `references/variants.md`), and add any check that failed or ran unverified. Run `wait` again at once.

## If it can't be done

Report it with one sentence the person can act on. Quote the message and keep quotes, backticks and `$` out of it, so the shell passes it unchanged. The page returns to comparing and shows the message; the options stay as they were:

```bash
LIVE fail --id ID --message 'Short reason the person can act on'
```

## Done when

- Only option K differs from the file before the event: `git diff` on the file shows changes inside that option and nowhere else, and the original and the other options match the step 1 copies byte for byte.
- When `knobs` was not empty, option K's declaration holds those values as its defaults, and its fallbacks match.
- Option K passed the distinctness test against each other option, or the convergence was named and the person was asked.
- Option K passed the quality check, or each failed or unverified check is named in the reply.
- `ready` returned `ok` and the change was restated in one or two sentences, or `fail` was sent with a reason.
