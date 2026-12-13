import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, statePaths } from './project.mjs';
import { emptyState, restoreState } from './session.mjs';

export const JOURNAL_KEEP = 8;
const ID = /^[0-9a-f]{8}$/;
const SUFFIX = '.jsonl';
const RECENT_COMMANDS = 10;

export function journalDir(project) {
  return join(statePaths(project).dir, 'journal');
}

export function journalPath(project, id) {
  return join(journalDir(project), `${id}${SUFFIX}`);
}

export function readJournal(project, id) {
  const path = journalPath(project, id);
  if (!existsSync(path)) return { entries: [], corrupt: [], exists: false };
  const entries = [];
  const corrupt = [];
  readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const entry = JSON.parse(line);
      if (entry && typeof entry === 'object' && Number.isInteger(entry.seq) && typeof entry.kind === 'string') entries.push(entry);
      else corrupt.push(i + 1);
    } catch {
      corrupt.push(i + 1);
    }
  });
  return { entries, corrupt, exists: true };
}

export function appendJournal(project, id, kind, data = {}) {
  if (!id || !ID.test(id)) return null;
  mkdirSync(journalDir(project), { recursive: true });
  const { entries } = readJournal(project, id);
  const seq = entries.reduce((high, entry) => Math.max(high, entry.seq), 0) + 1;
  const entry = { seq, at: new Date().toISOString(), kind, ...data };
  appendFileSync(journalPath(project, id), `${JSON.stringify(entry)}\n`);
  return entry;
}

function snapshot(state) {
  const session = state.session;
  return {
    id: session?.id ?? null,
    phase: session?.phase ?? null,
    option: session?.option ?? null,
    knobs: session?.knobs ?? null,
    acceptedKnobs: session?.acceptedKnobs ?? null,
    uids: new Set(state.queue.map((item) => item.uid)),
  };
}

export function journalWatch(project, state) {
  const before = snapshot(state);
  return (cause) => {
    const after = snapshot(state);
    const write = (id, kind, data) => appendJournal(project, id, kind, data);
    if (cause) write(cause.id ?? before.id ?? after.id, cause.kind, cause.data);
    for (const item of state.queue) {
      if (!before.uids.has(item.uid) && item.id) {
        const { leaseUntil, deliveries, ...event } = item;
        write(item.id, 'event', { event });
      }
    }
    if (before.id && before.id !== after.id) write(before.id, 'closed', { outcome: state.note?.kind ?? 'ended' });
    const changed = after.id && (after.id !== before.id || after.phase !== before.phase || after.option !== before.option
      || JSON.stringify(after.knobs) !== JSON.stringify(before.knobs) || JSON.stringify(after.acceptedKnobs) !== JSON.stringify(before.acceptedKnobs));
    if (changed) write(after.id, 'phase', { phase: after.phase, option: after.option, since: state.session.since, knobs: after.knobs, acceptedKnobs: after.acceptedKnobs });
  };
}

function sessionFromRequest(event) {
  const { uid, type, at, ...fields } = event;
  const { notes, checks, ...session } = fields;
  return { ...session, phase: 'writing', since: at, option: null };
}

export function replay(entries) {
  let session = null;
  let queue = [];
  let closed = false;
  for (const entry of entries) {
    if (entry.kind === 'event' && entry.event?.uid) {
      if (entry.event.type === 'request') {
        session = sessionFromRequest(entry.event);
        closed = false;
      }
      queue.push({ ...entry.event, deliveries: 0, leaseUntil: 0 });
    } else if (entry.kind === 'delivered') {
      const item = queue.find((queued) => queued.uid === entry.uid);
      if (item) item.deliveries += 1;
    } else if (entry.kind === 'ack') {
      queue = queue.filter((item) => item.uid !== entry.uid);
    } else if (entry.kind === 'phase' && session) {
      Object.assign(session, { phase: entry.phase, option: entry.option ?? null, since: entry.since ?? session.since });
      if (entry.knobs) session.knobs = entry.knobs;
      if (entry.acceptedKnobs) session.acceptedKnobs = entry.acceptedKnobs;
    } else if (entry.kind === 'closed') {
      closed = true;
    }
  }
  if (!session || closed) return null;
  return { session, queue };
}

function journalIds(project) {
  const dir = journalDir(project);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(SUFFIX) && ID.test(name.slice(0, -SUFFIX.length)))
    .map((name) => ({ id: name.slice(0, -SUFFIX.length), mtime: statSync(join(dir, name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
}

export function rebuildFromJournal(project) {
  for (const { id } of journalIds(project)) {
    const rebuilt = replay(readJournal(project, id).entries);
    if (rebuilt) return { ...emptyState(), ...rebuilt, rebuiltFrom: id };
  }
  return null;
}

export function loadState(project) {
  let saved = null;
  try {
    saved = readJson(statePaths(project).session);
  } catch {
    saved = null;
  }
  if (saved) return restoreState(saved);
  const rebuilt = rebuildFromJournal(project);
  if (!rebuilt) return emptyState();
  const { rebuiltFrom, ...state } = rebuilt;
  return restoreState(state);
}

export function pruneJournals(project, keep = JOURNAL_KEEP) {
  const removed = journalIds(project).slice(keep).map(({ id }) => id);
  for (const id of removed) rmSync(journalPath(project, id), { force: true });
  return removed;
}

export function summarize(project, id) {
  const { entries, corrupt, exists } = readJournal(project, id);
  if (!exists) return null;
  const counts = {};
  for (const entry of entries) if (entry.kind === 'event') counts[entry.event.type] = (counts[entry.event.type] ?? 0) + 1;
  const phases = entries.filter((entry) => entry.kind === 'phase');
  const closed = entries.findLast((entry) => entry.kind === 'closed');
  const commands = entries.filter((entry) => entry.kind === 'command').slice(-RECENT_COMMANDS).map(({ seq, at, name, ok, error }) => ({ seq, at, name, ok, error }));
  return {
    id,
    entries: entries.length,
    corrupt: corrupt.length,
    first: entries[0]?.at ?? null,
    last: entries.at(-1)?.at ?? null,
    phase: closed ? 'closed' : phases.at(-1)?.phase ?? (counts.request ? 'writing' : null),
    outcome: closed?.outcome ?? null,
    events: counts,
    commands,
  };
}
