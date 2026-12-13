import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { patchPolicy } from './csp.mjs';
import { makeProject } from './fixture-kit.mjs';

const LIVE = join(dirname(fileURLToPath(import.meta.url)), 'live.mjs');
const ORIGIN = 'http://127.0.0.1:4100';
const PAGE = `<!doctype html>\n<html>\n  <head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; img-src 'self'">\n  </head>\n  <body>\n    <main><p>Hi</p></main>\n  </body>\n</html>\n`;

function live(dir, ...args) {
  const result = spawnSync(process.execPath, [LIVE, ...args], { cwd: dir, encoding: 'utf8', timeout: 20000 });
  return { code: result.status, out: result.stdout.trim() ? JSON.parse(result.stdout) : null, err: result.stderr.trim() ? JSON.parse(result.stderr) : null };
}

test('a policy is extended with only what the overlay needs', () => {
  assert.deepEqual(patchPolicy("default-src 'self'; script-src 'self'; img-src 'self'", ORIGIN), {
    policy: `default-src 'self'; script-src 'self' ${ORIGIN}; img-src 'self' data:; connect-src 'self' ${ORIGIN}`,
    added: { 'script-src': [ORIGIN], 'connect-src': [ORIGIN], 'img-src': ['data:'] },
  });
  assert.equal(patchPolicy(`script-src 'self' ${ORIGIN}; connect-src *; img-src data:`, ORIGIN), null);
  assert.equal(patchPolicy("style-src 'self'", ORIGIN), null, 'no fetch directive restricts the overlay');
  assert.equal(patchPolicy("script-src 'none'", ORIGIN).policy, `script-src ${ORIGIN}`);
  assert.deepEqual(Object.keys(patchPolicy(`script-src *; script-src-elem 'self'`, ORIGIN).added), ['script-src-elem']);
});

test('start patches a blocking meta tag and stop restores it byte for byte', (t) => {
  const dir = makeProject({ 'index.html': PAGE });
  t.after(() => live(dir, 'stop'));
  const started = live(dir, 'start');
  assert.equal(started.code, 0, JSON.stringify(started.err));
  const origin = started.out.helper.origin;
  assert.equal(started.out.csp.patching, true);
  assert.equal(started.out.csp.blocking, false);
  assert.deepEqual(started.out.csp.patched[0].added, { 'script-src': [origin], 'img-src': ['data:'], 'connect-src': [origin] });
  assert.match(started.out.csp.advice, /stop restores/);
  const patched = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.ok(patched.includes(`script-src 'self' ${origin}; img-src 'self' data:; connect-src 'self' ${origin}`));
  const again = live(dir, 'start');
  assert.equal(again.out.csp.patched.length, 1);
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), patched, 'a second start keeps one patch');
  const stopped = live(dir, 'stop');
  assert.equal(stopped.code, 0, JSON.stringify(stopped.out));
  assert.deepEqual(stopped.out.restoredCsp, ['index.html']);
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), PAGE);
});

test('--no-csp-patch leaves the policy alone and says how to allow the helper', (t) => {
  const dir = makeProject({ 'index.html': PAGE });
  t.after(() => live(dir, 'stop'));
  const started = live(dir, 'start', '--no-csp-patch');
  assert.equal(started.out.csp.patching, false);
  assert.equal(started.out.csp.blocking, true);
  assert.deepEqual(started.out.csp.patched, []);
  assert.match(started.out.csp.advice, /--no-csp-patch/);
  assert.ok(readFileSync(join(dir, 'index.html'), 'utf8').includes(`content="default-src 'self'; script-src 'self'; img-src 'self'"`));
  live(dir, 'stop');
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), PAGE);
});

test('a patched tag edited during the session is reported by stop, not overwritten', (t) => {
  const dir = makeProject({ 'index.html': PAGE });
  t.after(() => live(dir, 'stop'));
  live(dir, 'start');
  const file = join(dir, 'index.html');
  writeFileSync(file, readFileSync(file, 'utf8').replace("img-src 'self' data:", "img-src 'self' data: https://cdn.example"));
  const stopped = live(dir, 'stop');
  assert.equal(stopped.code, 2);
  assert.match(stopped.out.left.at(-1).reason, /was edited/);
});
