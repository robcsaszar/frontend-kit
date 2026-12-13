# Errors and what to do

Load this file when a command exits non-zero, when `stop` reports items in `left`, or when the person relays a message the page showed. It lists every error code the CLI prints or passes on from the helper, grouped by exit code, with its meaning and the fix. Everything else about the session is in `references/session.md`.

Errors arrive on stderr as one JSON object: `{"error": "<code>", "message": "..."}`, plus extra fields when the code has them (`candidates`, `injected`, `tried`, `problems`, `missing`). The message names the file, flag or part involved; read it before choosing the fix.

| Exit | Meaning |
|---|---|
| 0 | success; stdout holds the result |
| 1 | usage: a command, flag or flag value is wrong |
| 2 | source problem, or `stop` left something behind |
| 3 | the helper is not running, does not answer, or refused the call |
| 4 | project or session state does not allow the command |
| 5 | internal error in the tool |

## Exit 1: command line

| Error | Meaning | Do |
|---|---|---|
| `usage` | unknown command or flag, a missing `--id`, or a value out of range; the message names it | fix the command as the message says and run it again |
| `file_not_found` | a path given with `--entry` or `--file` does not exist | pass an existing path |
| `path_outside_project` | a path points outside the project root | pass a path inside the project |
| `knob_value_invalid` | `accept` got control values that do not fit the option's declaration; `problems` lists option, control and reason | run `accept` again with `--knobs` holding values that fit, or `--knobs '{}'` to bake the declared defaults; tell the person which values were kept |

Flag ranges the `usage` message refers to: `--id` is the 8-character session id; `--option` is 1 to 6; `--seconds` is 1 to 280; `--tail` is 1 to 1000; `--message` is 1 to 500 characters; `--knobs` is a JSON object such as `{"gap":16,"tone":"bold","badge":true}`. `--line` needs `--file`. `--before` and `--after` need `--entry`, and only one of them may be given.

## Exit 2: source

Finding the element (`wrap`):

| Error | Meaning | Do |
|---|---|---|
| `element_ambiguous` | several places in source match the picked element; `candidates` lists file, line and opening tag | choose using the event's `element.text`, `element.html`, `element.path` and `page.url`; run `LIVE wrap --id ID --file F --line L` |
| `element_not_found` | no opening tag matches; the element is probably built from a loop, a prop or a library component | find the template yourself and pass `--file` and `--line`; if it has no single source location, `fail` and ask for a different element |
| `file_generated` | the `--file` given is git-ignored or has a generated-file header | find the source that produces it and pass that with `--file` and `--line` |
| `only_in_generated` | every match is in generated or ignored files; `files` lists them | find the file they are built from and pass `--file` and `--line`, or `fail` |
| `file_unsupported` | `--file` is not a markup or component file the tool edits | point `--file` at the template that renders the element |
| `element_unwrappable` | the element cannot sit inside a wrapper (table part, `option`, `summary`, `legend` and similar) | `fail` and ask the person to pick the parent |
| `element_in_vue_chain` | the element carries `v-if`, `v-else-if` or `v-else` | `fail` and ask for the element that holds the whole chain |
| `already_wrapped` | this session's set is already in the file | write the options into the slot; do not wrap again |

Options, controls and the set (`ready`, `accept`, `discard`, `fail`):

| Error | Meaning | Do |
|---|---|---|
| `not_wrapped` | `ready` or `accept` ran before `wrap` | run `LIVE wrap --id ID` first |
| `options_incomplete` | wrong numbering or empty options; `missing`, `extra`, `empty` and `duplicates` say which | fix the file, run `ready` again |
| `knobs_invalid` | a `data-live-knobs` declaration does not parse; `problems` lists option, control (`*` for the whole list) and reason | fix the declaration as `references/extras.md` describes, then run the command again |
| `option_missing` | `accept` names an option that is not in the file | check the option number in the event; fix the file if the option was lost |
| `option_empty` | the chosen option holds no markup | fix that option, run `accept` again |
| `option_nested` | the chosen option contains another option or wrapper | fix that option, run `accept` again |
| `option_not_single_root` | in JSX, the chosen option has more than one root element | wrap its content in one element or a fragment, run `accept` again |
| `set_damaged` | a marker or tag of the set is missing; the message names the part | if the part belongs to an option you wrote, fix it and run again; otherwise restore the file from the saved original the message names, or from git, and report it |
| `set_missing` | the set is gone from the file, usually after a hand edit | `LIVE status`; if the saved original exists, `LIVE stop` restores it |
| `restore_unverified` | `discard` or `fail` wrote the original back but cannot prove the file matches the saved copy | read the diff against `.interface/live/originals/ID.json`, restore by hand from git if needed, and report it |

## Exit 3: helper

| Error | Meaning | Do |
|---|---|---|
| `helper_not_running` | no helper is recorded for this project | `LIVE start`; it reuses the open session |
| `helper_unreachable` | the recorded helper does not answer | `LIVE start`; it reuses the open session |
| `helper_boot_failed` | the helper did not start within 5 seconds | read `.interface/live/helper.log`, run `start` once more, and report the log line if it fails again |
| `token_required`, `not_found`, `invalid_report`, `invalid_ack`, `body_too_large`, `body_not_json`, `body_unreadable`, `helper_error` | the helper refused a call from the CLI, so the CLI and the running helper are out of step | `LIVE status`, then `LIVE start`; if the code repeats, report it with the command that raised it |

## Exit 4: project and session state

| Error | Meaning | Do |
|---|---|---|
| `entry_not_found` | no entry file with a known anchor; `tried` lists the paths checked | `LIVE start --entry <file> --before "</body>"`, or `--after <text>` when the file has no `</body>` |
| `config_invalid` | `.interface/live/config.json` is not a valid config; the message gives the reason | fix it, or delete it and run `LIVE start --entry <file>` |
| `state_corrupt` | a file under `.interface/live/` is not valid JSON; the message names it | fix or delete that file and run the command again; before deleting a file under `originals/`, restore its element from git, because it holds the only saved original |
| `inject_failed` | the overlay tag could not be added to any entry file; `injected` gives each file's own error | fix the error listed for the entry file (see below), or pass a different file with `--entry` |
| `session_unknown` | the `--id` is not the open session | `LIVE status`; use the id it shows, or `wait` when no session is open |
| `session_phase` | `wrap` ran while the session was not writing a new request | `LIVE status` and follow its `next` |
| `not_writing` | `ready` ran while the session was not writing or refining, for example a second `ready` or after a discard from the page | `LIVE status` and follow its `next`; do not run `ready` again |
| `journal_missing` | `status --id` or `log --id` named a session with no journal; journals of the newest 8 sessions are kept | check the id with `LIVE status`; an older session's history is gone |

Codes listed inside `injected` (and, for the marker, inside `stop`'s `left`):

| Error | Meaning | Do |
|---|---|---|
| `file_not_found` | a configured entry file is gone | `LIVE start --entry <file>` |
| `anchor_not_found` | the `--before` or `--after` text is not in the entry file | run `start --entry <file>` with an anchor that occurs in that file |
| `overlay_marker_broken` | a `live-overlay:begin` comment has no end comment | delete the lines from that comment to the script tag by hand, then run the command again |

## Exit 5

| Error | Meaning | Do |
|---|---|---|
| `internal` | a bug in the tool; the message holds a stack trace | report the command and the first line of the trace; run `LIVE status` before going on |

## Results that are not errors

- `discard` prints `restored: false` with `reason: "not_wrapped"` when the person discarded before `wrap` ran, so nothing was in source. Check with `git status --short` that no file from this session changed, then run `wait`.
- `fail` prints `restored: null` when nothing was wrapped, and `restored` with `file` and `verified` when it put the original back during writing.
- `ready`, `fail`, `accept` or `discard` print `browserTold: false` when the helper did not answer; the tool saved the change in the session file. Run `LIVE status`; when the helper is not running, run `LIVE start` and ask the person to reload the page.

## `stop` with exit 2

`stop` prints `ok: false` and lists each problem in `left` with `file` and `reason` (and `id` and `line` for a set). Fix every item, then run `stop` again.

| Reason in `left` | Do |
|---|---|
| a set could not be restored (the message of `set_missing`, `set_damaged` or `restore_unverified`) | restore the element by hand from `.interface/live/originals/ID.json` or from git |
| an overlay marker is broken | delete the overlay lines by hand |
| the patched Content-Security-Policy tag was edited, so it was not restored | the reason quotes the original tag after `Put back:`; put it back by hand |
| the file holding a patched Content-Security-Policy is gone | tell the person; nothing is left to restore |
| the helper process did not exit | stop the process by the `helper.pid` that `start` printed, or tell the person |

Each item in `restored` carries `verified`. `file` means the whole file matches the saved copy; `element` means the restored element matches. `verified: null` means the tool found a scaffold with no saved copy and rebuilt the element from the original inside the scaffold, so nothing could prove the result. Read that file's diff and confirm by hand that the element matches what was there before the session.

## Messages the page shows

The helper refuses some calls from the page and the page shows a message; the CLI never prints these. When the person relays one, use this table.

| Code | Meaning | Do |
|---|---|---|
| `busy` | a session is still open | ask the person to keep a variant or discard; run `LIVE status` if no event arrives |
| `session_unknown` | the page acted on a session that has ended | ask the person to reload |
| `not_comparing` | the page asked to refine or keep before the options were ready | finish the current step and run `ready` |
| `closing` | a keep or discard is already queued | run `wait` and handle it |
| `option_unknown` | the page named an option beyond the count | ask the person to reload |
| `token_required` | the page holds an old token | run `LIVE start`, then ask the person to reload |
| `invalid_signal` | the page sent a body the helper rejects | ask the person to reload; report the message if it repeats |
| `invalid_upload_id`, `image_empty`, `image_too_large`, `image_not_png`, `body_unreadable` | the helper refused the notes picture | nothing to fix: the request arrives with `notes.image` set to null; work from the text notes as `references/extras.md` describes |

## Done when

- Every non-zero exit was matched to a row here and its fix was applied, or the code and message were reported to the person.
- After `stop`, `left` is empty, and each `verified: null` item was checked by hand.
