#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { configuredFiles, resolveConfig } from './config.mjs';
import { detectCsp, patchCsp, restoreCsp } from './csp.mjs';
import { hasOverlay, insertOverlay, overlaySource, removeOverlay } from './inject.mjs';
import { appendJournal, loadState, pruneJournals, readJournal, summarize } from './journal.mjs';
import { removeNotes } from './notes.mjs';
import { EXIT, LiveError, SCRIPTS_DIR, gitIgnored, insideGitRepo, listFiles, readJson, statePaths, writeJson } from './project.mjs';
import { applyReport } from './session.mjs';
import { acceptOption, checkOptions, discardSet, listBackups, readBackup, restoreFromScaffold, strayScaffolds, wrapElement } from './surgery.mjs';
import { MAX_OPTIONS, SESSION_ID, validateKnobValues } from './validate.mjs';

const CLI = `node ${fileURLToPath(import.meta.url)}`;
const SERVER_SCRIPT = join(SCRIPTS_DIR, 'server.mjs');
const DEFAULT_WAIT_SECONDS = 100;
const MAX_WAIT_SECONDS = 280;
const HELPER_BOOT_MS = 5000;
const HELPER_POLL_MS = 50;
const HELPER_EXIT_MS = 2000;
const PING_TIMEOUT_MS = 1000;
const REQUEST_TIMEOUT_MS = 5000;
const MESSAGE_LIMIT = 500;
const DEFAULT_LOG_TAIL = 50;
const MAX_LOG_TAIL = 1000;
const SKILL_DIR = dirname(SCRIPTS_DIR);
const TAG_FILE_EXTENSIONS = ['.html', '.htm', '.jsx', '.tsx', '.js', '.mjs', '.ts', '.vue', '.astro', '.svelte'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function emit(output) {
  return new Promise((resolve) => process.stdout.write(`${JSON.stringify(output)}\n`, resolve));
}

function usage(message) {
  return new LiveError('usage', message, EXIT.usage);
}

function sessionIdFlag(value) {
  if (!value || !SESSION_ID.test(value)) throw usage('--id must be the 8-character session id from the event.');
  return value;
}

function integerFlag(value, name, low, high) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < low || number > high) throw usage(`${name} must be an integer from ${low} to ${high}.`);
  return number;
}

function processAlive(pid) {
  try { return process.kill(pid, 0); } catch (error) { return error.code === 'EPERM'; }
}

async function callHelper(project, method, path, body, timeoutMs = REQUEST_TIMEOUT_MS) {
  const info = readJson(statePaths(project).helper);
  if (!info) throw new LiveError('helper_not_running', `The helper is not running. Run: ${CLI} start`, EXIT.helper);
  const glue = path.includes('?') ? '&' : '?';
  const response = await fetch(`${info.origin}${path}${glue}t=${info.token}`, {
    method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => {
    throw new LiveError('helper_unreachable', `The helper at ${info.origin} does not answer. Run: ${CLI} start`, EXIT.helper);
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new LiveError(data.error ?? 'helper_error', data.message ?? `The helper answered ${response.status}.`, response.status === 409 ? EXIT.project : EXIT.helper);
  }
  return data;
}

async function report(project, body) {
  try {
    const reply = await callHelper(project, 'POST', '/report', body);
    return { delivered: true, browsers: reply.browsers };
  } catch (error) {
    if (error.code === 'session_unknown') return { delivered: false, browsers: 0 };
    if (error.code !== 'helper_unreachable' && error.code !== 'helper_not_running') throw error;
    const paths = statePaths(project);
    const state = loadState(project);
    const result = applyReport(state, body);
    if (result.error === 'session_unknown') return { delivered: false, browsers: 0 };
    if (result.error) throw new LiveError(result.error, result.message, EXIT.project);
    writeJson(paths.session, state);
    return { delivered: false, browsers: 0 };
  }
}

function pingHelper(info) {
  return fetch(`${info.origin}/state?t=${info.token}`, { signal: AbortSignal.timeout(PING_TIMEOUT_MS) }).then((response) => response.ok, () => false);
}

async function ensureHelper(project) {
  const paths = statePaths(project);
  const known = readJson(paths.helper);
  if (known && (await pingHelper(known))) return { ...known, reused: true };
  const token = known?.token ?? randomBytes(24).toString('hex');
  const env = { ...process.env, LIVE_TOKEN: token, LIVE_PORT: String(known?.port ?? 0) };
  const child = spawn(process.execPath, [SERVER_SCRIPT, project], { detached: true, stdio: 'ignore', env });
  child.unref();
  const deadline = Date.now() + HELPER_BOOT_MS;
  while (Date.now() < deadline) {
    await sleep(HELPER_POLL_MS);
    const info = readJson(paths.helper);
    if (info?.pid === child.pid && (await pingHelper(info))) return { ...info, reused: false };
  }
  throw new LiveError('helper_boot_failed', `The helper did not start within ${HELPER_BOOT_MS} ms. See ${paths.log}.`, EXIT.helper);
}

function injectEntry(project, entry, src) {
  const abs = join(project, entry.file);
  if (!existsSync(abs)) return { file: entry.file, injected: false, error: 'file_not_found', message: `${entry.file} does not exist.` };
  try {
    const result = insertOverlay(readFileSync(abs, 'utf8'), entry, src);
    if (result.changed) writeFileSync(abs, result.text);
    return { file: entry.file, injected: true, changed: result.changed };
  } catch (error) {
    if (!(error instanceof LiveError)) throw error;
    return { file: entry.file, injected: false, error: error.code, message: error.message };
  }
}

function stateDirReport(project) {
  if (!insideGitRepo(project)) return { path: '.interface/live', gitIgnored: null, advice: 'The project is not a git repository.' };
  const ignored = gitIgnored(project, ['.interface/live/config.json']).size > 0;
  const advice = 'Tell the person that .interface/live/ is not git-ignored and suggest adding .interface/ to .gitignore, so helper state and saved originals are not committed.';
  return { path: '.interface/live', gitIgnored: ignored, advice: ignored ? null : advice };
}

async function start(project, flags) {
  const { config, source } = resolveConfig(project, flags);
  const helper = await ensureHelper(project);
  const src = overlaySource(helper.origin, helper.token);
  const injected = config.entries.map((entry) => injectEntry(project, entry, src));
  if (!injected.some((entry) => entry.injected)) {
    throw new LiveError('inject_failed', 'The overlay script tag could not be added to any entry file.', EXIT.project, { injected });
  }
  const patching = !flags['no-csp-patch'];
  const patched = patching ? patchCsp(project, config.entries, helper.origin) : [];
  const session = loadState(project).session;
  return {
    ok: true,
    helper: { origin: helper.origin, pid: helper.pid, reused: helper.reused },
    config: { file: '.interface/live/config.json', source, entries: config.entries },
    injected,
    csp: detectCsp(project, config.entries, helper.origin, patched, patching),
    stateDir: stateDirReport(project),
    session: session ? { id: session.id, phase: session.phase } : null,
    note: 'The entry file now holds the overlay script tag with a private token. stop removes it; do not commit while live mode runs.',
    next: [
      'Ask the person to open or reload the app through its dev server and use the bar at the bottom of the page to pick an element.',
      `${CLI} wait`,
    ],
  };
}

function requestExtras(event) {
  const pins = event.notes?.pins?.length ?? 0;
  const strokes = event.notes?.strokes?.length ?? 0;
  return [
    event.brief && `Apply the starting brief "${event.brief}" as ${join(SKILL_DIR, 'references', 'briefs.md')} describes, together with the prompt.`,
    event.notes?.image && `Look at ${event.notes.image}: the element with the person's ${pins} pins and ${strokes} strokes drawn on it.`,
    !event.notes?.image && (pins || strokes) && `Read notes.pins (text and target per pin) and notes.strokes; no picture was made, so place them by their x and y fractions of the element box.`,
    event.checks?.length && `checks lists ${event.checks.length} rendered floor failures inside the element; fix them in every option unless the prompt says otherwise.`,
  ].filter(Boolean);
}

function stepsFor(event) {
  const failLine = `If it cannot be done: ${CLI} fail --id ${event.id} --message '<short reason>'`;
  if (event.type === 'request') {
    return [`${CLI} wrap --id ${event.id}`, ...requestExtras(event), `Write options 1 to ${event.count} into the slot that wrap reports.`, `${CLI} ready --id ${event.id}`, failLine];
  }
  if (event.type === 'refine') {
    const tuned = Object.keys(event.knobs ?? {}).length
      ? [`Make the values in knobs the new defaults in the data-live-knobs declaration of option ${event.option}, then apply the prompt.`]
      : [];
    return [...tuned, `Change only option ${event.option} of session ${event.id} as the prompt asks; leave option 0 and the other options byte-identical.`, `${CLI} ready --id ${event.id}`, failLine];
  }
  if (event.type === 'accept') return [`${CLI} accept --id ${event.id} --option ${event.option}`, 'Do each step in the cleanup list of its output.', `${CLI} wait`];
  if (event.type === 'discard') return [`${CLI} discard --id ${event.id}`, `${CLI} wait`];
  return [`${CLI} stop`];
}

async function wait(project, flags) {
  const seconds = flags.seconds ? integerFlag(flags.seconds, '--seconds', 1, MAX_WAIT_SECONDS) : DEFAULT_WAIT_SECONDS;
  const reply = await callHelper(project, 'GET', `/next?wait=${seconds * 1000}`, null, seconds * 1000 + REQUEST_TIMEOUT_MS);
  if (reply.stopping) return { result: 'stopped', next: [`${CLI} stop`] };
  if (!reply.event) return { result: 'timeout', browsers: reply.browsers, next: [`${CLI} wait`] };
  await emit({ result: 'event', event: reply.event, browsers: reply.browsers, next: stepsFor(reply.event) });
  await callHelper(project, 'POST', '/ack', { uid: reply.event.uid });
  return null;
}

function openSession(project, id) {
  const session = loadState(project).session;
  if (!session || session.id !== id) throw new LiveError('session_unknown', `Session ${id} is not the open session. Run: ${CLI} status`, EXIT.project);
  return session;
}

async function wrap(project, flags) {
  const id = sessionIdFlag(flags.id);
  if (flags.line && !flags.file) throw usage('--line needs --file.');
  const session = openSession(project, id);
  if (session.phase !== 'writing') throw new LiveError('session_phase', `Session ${id} is ${session.phase}; wrap runs only for a new request.`, EXIT.project);
  const line = flags.line ? integerFlag(flags.line, '--line', 1, Number.MAX_SAFE_INTEGER) : undefined;
  const result = wrapElement(project, session, { file: flags.file, line });
  const write = `In ${result.file}, below line ${result.slotLine}, write ${session.count} option containers numbered 1 to ${session.count}, each indented by optionIndent and shaped like option.open / option.close, with option.style as its first child when it needs CSS.`;
  return { ok: true, id, count: session.count, ...result, next: [write, `${CLI} ready --id ${id}`] };
}

async function ready(project, flags) {
  const id = sessionIdFlag(flags.id);
  const checked = checkOptions(project, id);
  const knobs = checked.knobs ?? {};
  const told = await report(project, { type: 'ready', id, knobs });
  const controls = Object.fromEntries(Object.entries(knobs).map(([option, list]) => [option, list.map((control) => control.name)]));
  return { ok: true, id, file: checked.file, options: checked.count, controls, browserTold: told.delivered, browsers: told.browsers, next: [`${CLI} wait`] };
}

async function fail(project, flags) {
  const id = sessionIdFlag(flags.id);
  const message = (flags.message ?? '').trim();
  if (!message || message.length > MESSAGE_LIMIT) throw usage(`--message must be 1 to ${MESSAGE_LIMIT} characters.`);
  const session = loadState(project).session;
  const restored = session?.id === id && session.phase === 'writing' && readBackup(project, id) ? discardSet(project, id) : null;
  const told = await report(project, { type: 'failed', id, message });
  return { ok: true, id, restored: restored && { file: restored.file, verified: restored.verified }, browserTold: told.delivered, next: [`${CLI} wait`] };
}

async function settleWith(project, id, surgery, outcome) {
  const result = await Promise.resolve().then(surgery).catch(async (error) => {
    if (error instanceof LiveError) await report(project, { type: 'failed', id, message: error.message.slice(0, MESSAGE_LIMIT) }).catch(() => null);
    throw error;
  });
  const told = await report(project, { type: 'settled', id, ...outcome });
  return { result, told };
}

function knobsFlag(value) {
  let parsed;
  try { parsed = JSON.parse(value); } catch { throw usage('--knobs must be a JSON object such as {"gap":16,"tone":"bold","badge":true}.'); }
  const checked = validateKnobValues(parsed);
  if (checked.error) throw usage(`--knobs: ${checked.error}`);
  return parsed;
}

function acceptedKnobs(project, id, flags) {
  if (flags.knobs) return knobsFlag(flags.knobs);
  const session = loadState(project).session;
  return session?.id === id ? session.acceptedKnobs ?? {} : {};
}

async function accept(project, flags) {
  const id = sessionIdFlag(flags.id);
  const option = integerFlag(flags.option, '--option', 1, MAX_OPTIONS);
  const knobs = acceptedKnobs(project, id, flags);
  const { result, told } = await settleWith(project, id, () => acceptOption(project, id, option, knobs), { outcome: 'kept', option });
  return { ok: true, ...result, browserTold: told.delivered, next: [...result.cleanup, `${CLI} wait`] };
}

async function discard(project, flags) {
  const id = sessionIdFlag(flags.id);
  const { result, told } = await settleWith(project, id, () => discardSet(project, id), { outcome: 'restored' });
  return { ok: true, ...result, browserTold: told.delivered, next: [`${CLI} wait`] };
}

async function status(project, flags) {
  const paths = statePaths(project);
  const info = readJson(paths.helper);
  const live = info ? await callHelper(project, 'GET', '/state').catch(() => null) : null;
  const saved = loadState(project);
  const history = flags.id ? historyOf(project, sessionIdFlag(flags.id)) : undefined;
  return {
    ...(history === undefined ? {} : { history }),
    helper: { running: Boolean(live), origin: info?.origin ?? null, pid: info?.pid ?? null, browsers: live?.browsers ?? 0 },
    session: live ? live.session : saved.session,
    queue: live ? live.queue : saved.queue.map(({ uid, type, id, option, deliveries }) => ({ uid, type, id, option, deliveries, leased: false })),
    wraps: listBackups(project).map(({ id, file, count }) => ({ id, file, count })),
    entries: configuredFiles(project).map((file) => ({ file, injected: existsSync(join(project, file)) && hasOverlay(readFileSync(join(project, file), 'utf8')) })),
    next: live ? [`${CLI} wait`] : [`${CLI} start`],
  };
}

function historyOf(project, id) {
  const summary = summarize(project, id);
  if (!summary) throw new LiveError('journal_missing', `No journal exists for session ${id}. Run: ${CLI} status`, EXIT.project);
  return summary;
}

async function log(project, flags) {
  const id = sessionIdFlag(flags.id);
  const tail = flags.tail ? integerFlag(flags.tail, '--tail', 1, MAX_LOG_TAIL) : DEFAULT_LOG_TAIL;
  const { entries, corrupt, exists } = readJournal(project, id);
  if (!exists) throw new LiveError('journal_missing', `No journal exists for session ${id}. Run: ${CLI} status`, EXIT.project);
  return { id, total: entries.length, shown: Math.min(tail, entries.length), corrupt, entries: entries.slice(-tail), next: [`${CLI} status --id ${id}`] };
}

async function haltHelper(project) {
  const paths = statePaths(project);
  const info = readJson(paths.helper);
  if (!info) return 'not_running';
  const halted = await callHelper(project, 'POST', '/halt').then(() => true, () => false);
  const deadline = Date.now() + HELPER_EXIT_MS;
  while (halted && processAlive(info.pid) && Date.now() < deadline) await sleep(HELPER_POLL_MS);
  if (halted && processAlive(info.pid)) {
    process.kill(info.pid, 'SIGTERM');
    await sleep(HELPER_POLL_MS * 4);
  }
  rmSync(paths.helper, { force: true });
  if (halted && processAlive(info.pid)) return 'still_running';
  return halted ? 'stopped' : 'not_running';
}

async function stop(project) {
  const paths = statePaths(project);
  const restored = [];
  const left = [];
  const attempt = (item, run) => {
    try {
      restored.push({ id: item.id, file: item.file, verified: run().verified });
    } catch (error) {
      left.push({ id: item.id, file: item.file, line: item.line, reason: error.message });
    }
  };
  for (const backup of listBackups(project)) attempt(backup, () => discardSet(project, backup.id));
  for (const stray of strayScaffolds(project)) if (!left.some((item) => item.id === stray.id)) attempt(stray, () => restoreFromScaffold(project, stray));
  const removedTags = [];
  const tagFiles = new Set([
    ...configuredFiles(project).filter((file) => existsSync(join(project, file))),
    ...listFiles(project, (rel) => TAG_FILE_EXTENSIONS.includes(extname(rel))),
  ]);
  for (const file of tagFiles) {
    const abs = join(project, file);
    const text = readFileSync(abs, 'utf8');
    if (!hasOverlay(text)) continue;
    try {
      writeFileSync(abs, removeOverlay(text).text);
      removedTags.push(file);
    } catch (error) {
      left.push({ file, reason: error.message });
    }
  }
  const csp = restoreCsp(project);
  left.push(...csp.left);
  const open = loadState(project).session;
  const helper = await haltHelper(project);
  if (helper === 'still_running') left.push({ reason: 'The helper process did not exit.' });
  if (open) appendJournal(project, open.id, 'closed', { outcome: 'stopped' });
  rmSync(paths.session, { force: true });
  if (existsSync(paths.originals) && !readdirSync(paths.originals).length) rmSync(paths.originals, { recursive: true });
  const notes = removeNotes(project);
  const pruned = pruneJournals(project);
  if (left.length) process.exitCode = EXIT.source;
  const next = left.length ? ['Fix each file in left by hand: put back its original content or remove the leftover live markup, then run stop again.'] : [];
  return { ok: !left.length, restored, removedTags, restoredCsp: csp.restored, helper, notesRemoved: notes, journalsPruned: pruned, left, next };
}

const id = { type: 'string' };
const COMMANDS = {
  start: { run: start, options: { entry: { type: 'string' }, before: { type: 'string' }, after: { type: 'string' }, 'no-csp-patch': { type: 'boolean' } } },
  wait: { run: wait, options: { seconds: { type: 'string' } } },
  wrap: { run: wrap, options: { id, file: { type: 'string' }, line: { type: 'string' } } },
  ready: { run: ready, options: { id } },
  fail: { run: fail, options: { id, message: { type: 'string' } } },
  accept: { run: accept, options: { id, option: { type: 'string' }, knobs: { type: 'string' } } },
  discard: { run: discard, options: { id } },
  status: { run: status, options: { id } },
  log: { run: log, options: { id, tail: { type: 'string' } } },
  stop: { run: stop, options: {} },
};

const JOURNALED = new Set(['wrap', 'ready', 'fail', 'accept', 'discard']);

function commandRecord(output) {
  const { ok = true, file, option, line, slotLine, restored, verified, options, controls, knobs } = output ?? {};
  return { ok, file, option, line, slotLine, restored, verified, options, controls, knobs: knobs ?? undefined };
}

function journalCommand(name, values, record) {
  if (!JOURNALED.has(name) || !SESSION_ID.test(values.id ?? '')) return;
  try {
    appendJournal(process.cwd(), values.id, 'command', { name, ...record });
  } catch {
    return;
  }
}

async function main() {
  const [name, ...args] = process.argv.slice(2);
  try {
    const command = Object.hasOwn(COMMANDS, name ?? '') ? COMMANDS[name] : null;
    if (!command) throw usage(`Usage: ${CLI} <${Object.keys(COMMANDS).join('|')}> [options]`);
    const values = (() => {
      try { return parseArgs({ args, options: command.options, strict: true, allowPositionals: false }).values; } catch (error) { throw usage(error.message); }
    })();
    const output = await command.run(process.cwd(), values).catch((error) => {
      journalCommand(name, values, { ok: false, error: error.code ?? 'internal' });
      throw error;
    });
    journalCommand(name, values, commandRecord(output));
    if (output) await emit(output);
  } catch (error) {
    const known = error instanceof LiveError;
    const body = known ? { error: error.code, message: error.message, ...error.details } : { error: 'internal', message: error.stack ?? String(error) };
    process.stderr.write(`${JSON.stringify(body)}\n`);
    process.exitCode = known ? error.exit : EXIT.internal;
  }
}

main();
