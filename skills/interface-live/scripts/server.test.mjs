import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { makeProject, pickedElement } from './fixture-kit.mjs';
import { startHelper } from './server.mjs';

const TOKEN = 'c'.repeat(48);
const LEASE_MS = 150;

function call(origin, method, path, body, token = TOKEN) {
  const glue = path.includes('?') ? '&' : '?';
  return fetch(`${origin}${path}${token ? `${glue}t=${token}` : ''}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  }).then(async (response) => ({ status: response.status, body: await response.json().catch(() => null) }));
}

function openStream(origin) {
  const frames = [];
  const waiting = [];
  const request = http.get(`${origin}/stream?t=${TOKEN}`, (response) => {
    let buffer = '';
    response.setEncoding('utf8');
    response.on('data', (chunk) => {
      buffer += chunk;
      for (let end = buffer.indexOf('\n\n'); end >= 0; end = buffer.indexOf('\n\n')) {
        const frame = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const data = frame.split('\n').find((line) => line.startsWith('data: '));
        if (!data) continue;
        frames.push(JSON.parse(data.slice(6)));
        waiting.splice(0).forEach((resolve) => resolve());
      }
    });
  });
  return {
    frames,
    close: () => request.destroy(),
    async next(match) {
      for (;;) {
        const found = frames.find(match);
        if (found) return found;
        await new Promise((resolve) => waiting.push(resolve));
      }
    },
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const REQUEST = {
  type: 'request',
  prompt: 'Make the price easier to scan',
  count: 2,
  element: pickedElement({ classes: ['price'], text: '$12 per month', path: 'main > div.price' }),
  page: { url: 'http://localhost:5173/', title: 'Plans' },
};

test('every route requires the token', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN });
  t.after(helper.stop);
  for (const [method, path] of [['GET', '/overlay.js'], ['GET', '/stream'], ['POST', '/signal'], ['GET', '/next'], ['POST', '/ack'], ['POST', '/report'], ['GET', '/state'], ['POST', '/halt'], ['GET', '/'], ['OPTIONS', '/signal']]) {
    assert.equal((await call(helper.origin, method, path, undefined, null)).status, 401, `${method} ${path} without token`);
    assert.equal((await call(helper.origin, method, path, undefined, 'x'.repeat(48))).status, 401, `${method} ${path} with a wrong token`);
  }
  assert.equal((await call(helper.origin, 'GET', '/state')).status, 200);
  assert.equal((await call(helper.origin, 'GET', '/package.json')).status, 404);
});

test('incoming payloads are validated strictly', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN });
  t.after(helper.stop);
  const rejected = [
    { ...REQUEST, count: 7 },
    { ...REQUEST, count: 0 },
    { ...REQUEST, prompt: '   ' },
    { ...REQUEST, prompt: 'x'.repeat(2001) },
    { ...REQUEST, extra: true },
    { ...REQUEST, element: { ...REQUEST.element, tag: 'Div Span' } },
    { ...REQUEST, element: { ...REQUEST.element, classes: ['has space'] } },
    { ...REQUEST, element: { ...REQUEST.element, path: '' } },
    { type: 'accept', id: 'ABCDEFGH', option: 1 },
    { type: 'refine', id: 'a1b2c3d4', option: 1.5, prompt: 'x' },
    { type: 'launch' },
    [],
  ];
  for (const body of rejected) assert.equal((await call(helper.origin, 'POST', '/signal', body)).status, 400, JSON.stringify(body).slice(0, 80));
  assert.equal((await call(helper.origin, 'POST', '/signal', '{not json')).status, 400);
  assert.equal((await call(helper.origin, 'POST', '/signal', JSON.stringify({ ...REQUEST, prompt: 'x'.repeat(40000) }))).status, 413);
  assert.equal((await call(helper.origin, 'POST', '/report', { type: 'ready', id: 'nope' })).status, 400);
  assert.equal((await call(helper.origin, 'POST', '/ack', { uid: 'ev-1' })).status, 400);
});

test('a full round: request, redelivery, ready, refine, accept', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN, leaseMs: LEASE_MS });
  t.after(helper.stop);
  const browser = openStream(helper.origin);
  t.after(browser.close);
  await browser.next((frame) => frame.session === null);

  const waiting = call(helper.origin, 'GET', '/next?wait=3000');
  await sleep(50);
  const sent = await call(helper.origin, 'POST', '/signal', REQUEST);
  assert.equal(sent.status, 200);
  const id = sent.body.session.id;
  assert.match(id, /^[0-9a-f]{8}$/);
  assert.equal((await call(helper.origin, 'POST', '/signal', REQUEST)).status, 409);

  const first = (await waiting).body.event;
  assert.equal(first.type, 'request');
  assert.equal(first.id, id);
  assert.equal(first.deliveries, 1);
  assert.equal((await call(helper.origin, 'GET', '/next')).body.event, null, 'a leased event is not handed out twice');
  await sleep(LEASE_MS + 30);
  const again = (await call(helper.origin, 'GET', '/next')).body.event;
  assert.equal(again.uid, first.uid);
  assert.equal(again.deliveries, 2);
  assert.equal((await call(helper.origin, 'POST', '/ack', { uid: again.uid })).body.removed, true);
  await sleep(LEASE_MS + 30);
  assert.equal((await call(helper.origin, 'GET', '/next')).body.event, null, 'an acknowledged event is gone');

  assert.equal((await call(helper.origin, 'POST', '/signal', { type: 'accept', id, option: 1 })).status, 409, 'nothing to keep before ready');
  assert.equal((await call(helper.origin, 'POST', '/report', { type: 'ready', id })).status, 200);
  const ready = await browser.next((frame) => frame.session?.phase === 'comparing');
  assert.equal(ready.note.kind, 'ready');

  assert.equal((await call(helper.origin, 'POST', '/signal', { type: 'refine', id, option: 3, prompt: 'x' })).status, 409, 'option beyond the count');
  assert.equal((await call(helper.origin, 'POST', '/signal', { type: 'refine', id, option: 2, prompt: 'Tighter spacing' })).status, 200);
  const refine = (await call(helper.origin, 'GET', '/next')).body.event;
  assert.deepEqual([refine.type, refine.option, refine.prompt], ['refine', 2, 'Tighter spacing']);
  await call(helper.origin, 'POST', '/ack', { uid: refine.uid });
  await call(helper.origin, 'POST', '/report', { type: 'ready', id });
  const refined = await browser.next((frame) => frame.note?.kind === 'refined');
  assert.equal(refined.note.option, 2);

  await call(helper.origin, 'POST', '/signal', { type: 'accept', id, option: 2 });
  const accept = (await call(helper.origin, 'GET', '/next')).body.event;
  assert.deepEqual([accept.type, accept.option], ['accept', 2]);
  await call(helper.origin, 'POST', '/ack', { uid: accept.uid });
  await call(helper.origin, 'POST', '/report', { type: 'settled', id, outcome: 'kept', option: 2 });
  const kept = await browser.next((frame) => frame.note?.kind === 'kept');
  assert.equal(kept.session, null);
});

test('an agent error during writing closes the session; during refine it returns to comparing', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN });
  t.after(helper.stop);
  const first = (await call(helper.origin, 'POST', '/signal', REQUEST)).body.session.id;
  await call(helper.origin, 'POST', '/report', { type: 'failed', id: first, message: 'Element is generated' });
  const closed = (await call(helper.origin, 'GET', '/state')).body;
  assert.equal(closed.session, null);
  assert.equal(closed.note.message, 'Element is generated');
  assert.deepEqual(closed.queue, []);

  const second = (await call(helper.origin, 'POST', '/signal', REQUEST)).body.session.id;
  await call(helper.origin, 'POST', '/report', { type: 'ready', id: second });
  await call(helper.origin, 'POST', '/signal', { type: 'refine', id: second, option: 1, prompt: 'Bigger' });
  await call(helper.origin, 'POST', '/report', { type: 'failed', id: second, message: 'Could not compile' });
  assert.equal((await call(helper.origin, 'GET', '/state')).body.session.phase, 'comparing');
});

test('discarding a request the agent has not picked up ends it at once', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN });
  t.after(helper.stop);
  const id = (await call(helper.origin, 'POST', '/signal', REQUEST)).body.session.id;
  await call(helper.origin, 'POST', '/signal', { type: 'discard', id });
  const state = (await call(helper.origin, 'GET', '/state')).body;
  assert.equal(state.session, null);
  assert.deepEqual(state.queue, []);
  await call(helper.origin, 'POST', '/signal', { type: 'exit' });
  assert.equal((await call(helper.origin, 'GET', '/next')).body.event.type, 'exit');
});

test('a restarted helper resumes the session and redelivers unacknowledged events', async () => {
  const project = makeProject({});
  const before = await startHelper({ project, token: TOKEN });
  const id = (await call(before.origin, 'POST', '/signal', REQUEST)).body.session.id;
  await call(before.origin, 'GET', '/next');
  await before.stop();
  const after = await startHelper({ project, token: TOKEN, port: before.port });
  try {
    assert.equal(after.port, before.port);
    const event = (await call(after.origin, 'GET', '/next')).body.event;
    assert.equal(event.id, id);
    assert.equal(event.deliveries, 2);
  } finally {
    await after.stop();
  }
});

test('the overlay script is served without caching', async (t) => {
  const helper = await startHelper({ project: makeProject({}), token: TOKEN });
  t.after(helper.stop);
  const response = await fetch(`${helper.origin}/overlay.js?t=${TOKEN}`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(await response.text(), /live-variants-overlay/);
});
