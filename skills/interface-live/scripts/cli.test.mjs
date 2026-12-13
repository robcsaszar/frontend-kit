import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { fixture, makeProject, pickedElement, writeOptions } from './fixture-kit.mjs';
import { statePaths } from './project.mjs';

const LIVE = join(dirname(fileURLToPath(import.meta.url)), 'live.mjs');
const PAGE = fixture('page.html');
const ELEMENT = pickedElement({ classes: ['card', 'featured'], text: 'Pro plan Everything in the free plan, plus history.', path: 'main > section > div' });

function live(dir, ...args) {
  const result = spawnSync(process.execPath, [LIVE, ...args], { cwd: dir, encoding: 'utf8', timeout: 20000 });
  const parse = (text) => (text.trim() ? JSON.parse(text) : null);
  return { code: result.status, out: parse(result.stdout), err: parse(result.stderr) };
}

function browser(dir) {
  const { origin, token } = JSON.parse(readFileSync(statePaths(dir).helper, 'utf8'));
  return (body) => fetch(`${origin}/signal?t=${token}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function startSession(t) {
  const dir = makeProject({ 'index.html': PAGE });
  spawnSync('git', ['init', '-q'], { cwd: dir });
  const started = live(dir, 'start');
  t.after(() => live(dir, 'stop'));
  return { dir, started };
}

test('start injects the tag, reuses a live helper, and stop cleans everything', async (t) => {
  const { dir, started } = startSession(t);
  assert.equal(started.code, 0, JSON.stringify(started.err));
  assert.equal(started.out.config.source, 'detected');
  assert.equal(started.out.injected[0].injected, true);
  assert.equal(started.out.stateDir.gitIgnored, false);
  assert.ok(started.out.stateDir.advice);
  assert.ok(readFileSync(join(dir, 'index.html'), 'utf8').includes(`${started.out.helper.origin}/overlay.js?t=`));

  const again = live(dir, 'start');
  assert.equal(again.out.helper.reused, true);
  assert.equal(again.out.helper.pid, started.out.helper.pid);
  assert.equal(again.out.injected[0].changed, false);

  const signal = browser(dir);
  const sent = await signal({ type: 'request', prompt: 'Make it calmer', count: 2, element: ELEMENT, page: { url: 'http://localhost:8000/', title: 'Fixture' } });
  const waited = live(dir, 'wait', '--seconds', '5');
  assert.equal(waited.out.result, 'event');
  assert.equal(waited.out.event.type, 'request');
  assert.equal(waited.out.event.id, sent.session.id);
  assert.match(waited.out.next[0], /wrap --id/);
  assert.equal(live(dir, 'wait', '--seconds', '1').out.result, 'timeout');

  const wrapped = live(dir, 'wrap', '--id', sent.session.id);
  assert.equal(wrapped.code, 0, JSON.stringify(wrapped.err));
  assert.equal(wrapped.out.file, 'index.html');
  const early = live(dir, 'ready', '--id', sent.session.id);
  assert.equal(early.code, 2);
  assert.equal(early.err.error, 'options_incomplete');

  const stopped = live(dir, 'stop');
  assert.equal(stopped.code, 0, JSON.stringify(stopped));
  assert.deepEqual(stopped.out.removedTags, ['index.html']);
  assert.deepEqual(stopped.out.restored.map((item) => item.verified), ['file']);
  assert.equal(stopped.out.helper, 'stopped');
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), PAGE);
  assert.equal(existsSync(statePaths(dir).helper), false);
  assert.equal(alive(started.out.helper.pid), false);
});

test('a round through the CLI: wrap, ready, keep, cleanup', async (t) => {
  const { dir } = startSession(t);
  const signal = browser(dir);
  const id = (await signal({ type: 'request', prompt: 'Two takes', count: 2, element: ELEMENT, page: { url: 'http://localhost:8000/', title: '' } })).session.id;
  live(dir, 'wait', '--seconds', '5');
  const wrapped = live(dir, 'wrap', '--id', id).out;
  const file = join(dir, 'index.html');
  writeFileSync(file, writeOptions(readFileSync(file, 'utf8'), id, wrapped, [
    { markup: '<div class="card featured">One</div>' },
    { css: '.card { padding: 4px; }', markup: '<div class="card featured">Two</div>' },
  ]));
  const ready = live(dir, 'ready', '--id', id);
  assert.equal(ready.out.browserTold, true);
  assert.equal((await signal({ type: 'accept', id, option: 2 })).session.phase, 'closing');
  const event = live(dir, 'wait', '--seconds', '5').out;
  assert.deepEqual([event.event.type, event.event.option], ['accept', 2]);
  const kept = live(dir, 'accept', '--id', id, '--option', '2');
  assert.equal(kept.code, 0, JSON.stringify(kept.err));
  assert.equal(kept.out.cleanup.length, 1);
  assert.equal(live(dir, 'status').out.session, null);
  live(dir, 'stop');
  const text = readFileSync(file, 'utf8');
  assert.doesNotMatch(text, /data-live-|live-set:|live-overlay:/);
  assert.ok(text.includes('<div class="card featured">Two</div>'));
});

test('an agent error restores the source and closes the session', async (t) => {
  const { dir } = startSession(t);
  const id = (await browser(dir)({ type: 'request', prompt: 'Try', count: 1, element: ELEMENT, page: { url: 'http://localhost:8000/', title: '' } })).session.id;
  live(dir, 'wait', '--seconds', '5');
  live(dir, 'wrap', '--id', id);
  const failed = live(dir, 'fail', '--id', id, '--message', 'The element is rendered by a library');
  assert.equal(failed.out.restored.verified, 'file');
  assert.equal(live(dir, 'status').out.session, null);
});

test('usage and helper errors exit with their own codes', () => {
  const dir = makeProject({ 'index.html': PAGE });
  assert.equal(live(dir, 'wrap', '--id', 'zz').code, 1);
  assert.equal(live(dir, 'launch').code, 1);
  assert.equal(live(dir, 'wait', '--colour', 'red').code, 1);
  const waited = live(dir, 'wait');
  assert.equal(waited.code, 3);
  assert.equal(waited.err.error, 'helper_not_running');
  const stopped = live(dir, 'stop');
  assert.equal(stopped.out.helper, 'not_running');
});
