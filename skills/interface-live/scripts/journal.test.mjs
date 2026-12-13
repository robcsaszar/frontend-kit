import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeProject, pickedElement } from './fixture-kit.mjs';
import { JOURNAL_KEEP, appendJournal, journalDir, journalPath, loadState, pruneJournals, readJournal, summarize } from './journal.mjs';
import { statePaths } from './project.mjs';
import { startHelper } from './server.mjs';

const TOKEN = 'e'.repeat(48);
const LIVE = join(dirname(fileURLToPath(import.meta.url)), 'live.mjs');
const REQUEST = {
  type: 'request', prompt: 'Calmer', count: 2,
  element: pickedElement({ classes: ['price'], text: '$12', path: 'main > div.price' }),
  page: { url: 'http://localhost:5173/', title: 'Plans' },
};

const call = (origin, method, path, body) => fetch(`${origin}${path}${path.includes('?') ? '&' : '?'}t=${TOKEN}`, {
  method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined,
}).then(async (response) => ({ status: response.status, body: await response.json() }));

test('entries are appended with rising sequence numbers and corrupt lines are skipped', () => {
  const dir = makeProject({});
  appendJournal(dir, 'a1b2c3d4', 'command', { name: 'wrap' });
  appendFileSync(journalPath(dir, 'a1b2c3d4'), '{not json\n[]\n');
  const third = appendJournal(dir, 'a1b2c3d4', 'command', { name: 'ready' });
  assert.equal(third.seq, 2);
  const { entries, corrupt } = readJournal(dir, 'a1b2c3d4');
  assert.deepEqual(entries.map((entry) => [entry.seq, entry.name]), [[1, 'wrap'], [2, 'ready']]);
  assert.deepEqual(corrupt, [2, 3]);
  assert.equal(appendJournal(dir, '../evil', 'command'), null);
  assert.equal(summarize(dir, 'a1b2c3d4').corrupt, 2);
});

test('the helper journals each step, and a restart without session.json rebuilds undelivered events', async () => {
  const project = makeProject({});
  const first = await startHelper({ project, token: TOKEN });
  const id = (await call(first.origin, 'POST', '/signal', REQUEST)).body.session.id;
  const delivered = (await call(first.origin, 'GET', '/next')).body.event;
  await first.stop();
  const kinds = readJournal(project, id).entries.map((entry) => entry.kind);
  assert.deepEqual(kinds, ['signal', 'event', 'phase', 'delivered']);
  rmSync(statePaths(project).session);
  const second = await startHelper({ project, token: TOKEN });
  try {
    const state = (await call(second.origin, 'GET', '/state')).body;
    assert.equal(state.session.id, id);
    assert.equal(state.session.phase, 'writing');
    const again = (await call(second.origin, 'GET', '/next')).body.event;
    assert.equal(again.uid, delivered.uid);
    assert.equal(again.deliveries, 2);
    assert.deepEqual(again.element, REQUEST.element);
    await call(second.origin, 'POST', '/ack', { uid: again.uid });
    await call(second.origin, 'POST', '/report', { type: 'ready', id });
    await call(second.origin, 'POST', '/signal', { type: 'discard', id });
  } finally {
    await second.stop();
  }
  rmSync(statePaths(project).session);
  const rebuilt = loadState(project);
  assert.equal(rebuilt.session.phase, 'closing');
  assert.deepEqual(rebuilt.queue.map((item) => item.type), ['discard']);
  appendJournal(project, id, 'closed', { outcome: 'restored' });
  assert.equal(loadState(project).session, null, 'a closed journal is not resumed');
});

test('pruning keeps the newest journals', () => {
  const dir = makeProject({});
  const ids = Array.from({ length: JOURNAL_KEEP + 3 }, (_, i) => `0000000${i.toString(16)}`.slice(-8));
  ids.forEach((id, i) => {
    appendJournal(dir, id, 'command', { name: 'wrap' });
    const when = new Date(Date.UTC(2026, 0, 1, 0, i));
    utimesSync(journalPath(dir, id), when, when);
  });
  const removed = pruneJournals(dir);
  assert.deepEqual(removed.sort(), ids.slice(0, 3).sort());
  assert.equal(readdirSync(journalDir(dir)).length, JOURNAL_KEEP);
});

test('status --id summarizes a session and log prints its entries', () => {
  const dir = makeProject({});
  for (const name of ['wrap', 'ready', 'accept']) appendJournal(dir, 'c0ffee00', 'command', { name, ok: true });
  appendJournal(dir, 'c0ffee00', 'closed', { outcome: 'kept' });
  const run = (...args) => {
    const result = spawnSync(process.execPath, [LIVE, ...args], { cwd: dir, encoding: 'utf8' });
    return { code: result.status, out: result.stdout.trim() && JSON.parse(result.stdout), err: result.stderr.trim() && JSON.parse(result.stderr) };
  };
  const status = run('status', '--id', 'c0ffee00');
  assert.equal(status.code, 0);
  assert.equal(status.out.history.entries, 4);
  assert.equal(status.out.history.phase, 'closed');
  assert.equal(status.out.history.outcome, 'kept');
  assert.deepEqual(status.out.history.commands.map((item) => item.name), ['wrap', 'ready', 'accept']);
  const logged = run('log', '--id', 'c0ffee00', '--tail', '2');
  assert.equal(logged.out.total, 4);
  assert.deepEqual(logged.out.entries.map((entry) => entry.seq), [3, 4]);
  assert.equal(run('log', '--id', 'deadbeef').err.error, 'journal_missing');
  assert.equal(run('log', '--id', 'c0ffee00', '--tail', '0').code, 1);
  assert.equal(existsSync(statePaths(dir).session), false);
});
