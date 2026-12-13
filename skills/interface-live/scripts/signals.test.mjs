import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { makeProject, pickedElement } from './fixture-kit.mjs';
import { MAX_IMAGE_BYTES, checkPng } from './notes.mjs';
import { startHelper } from './server.mjs';
import { BRIEF_IDS } from './validate.mjs';

const TOKEN = 'f'.repeat(48);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const NOTES = {
  pins: [{ n: 1, x: 0.25, y: 0.5, text: 'Make this bigger', target: 'span.price "$12"' }],
  strokes: [{ points: [[0.1, 0.1], [0.5, 0.2], [0.9, 0.3]] }],
  upload: null,
};
const REQUEST = {
  type: 'request', prompt: 'Calmer', brief: null, count: 2,
  element: pickedElement({ classes: ['price'], text: '$12', path: 'main > div.price' }),
  page: { url: 'http://localhost:5173/', title: 'Plans' },
  notes: NOTES,
  checks: [{ rule: 'contrast', target: 'span.price "$12"', detail: '2.9:1, needs 4.5:1' }],
};

async function helper(t) {
  const project = makeProject({});
  const running = await startHelper({ project, token: TOKEN });
  t.after(running.stop);
  const url = (path) => `${running.origin}${path}${path.includes('?') ? '&' : '?'}t=${TOKEN}`;
  const post = (path, body) => fetch(url(path), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(async (response) => ({ status: response.status, body: await response.json() }));
  const next = () => fetch(url('/next')).then((response) => response.json()).then((data) => data.event);
  const image = (upload, bytes, type = 'image/png') => fetch(url(`/notes-image?upload=${upload}`), { method: 'POST', headers: { 'content-type': type }, body: bytes })
    .then(async (response) => ({ status: response.status, body: await response.json() }));
  return { project, post, next, image };
}

test('a request may carry a brief, text, or both, and the brief id is checked', async (t) => {
  const { post, next } = await helper(t);
  assert.equal(BRIEF_IDS.length, 6);
  for (const brief of ['bold', 'Wide', '', 7]) assert.equal((await post('/signal', { ...REQUEST, brief })).status, 400, String(brief));
  assert.equal((await post('/signal', { ...REQUEST, prompt: '  ', brief: null })).status, 400, 'neither a brief nor text');
  const sent = await post('/signal', { ...REQUEST, prompt: '', brief: 'phone' });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.session.brief, 'phone');
  const event = await next();
  assert.equal(event.brief, 'phone');
  assert.equal(event.prompt, '');
  assert.deepEqual(event.checks, REQUEST.checks);
  assert.deepEqual(event.notes, { pins: NOTES.pins, strokes: NOTES.strokes, image: null });
});

test('an older request without brief, notes or checks still works', async (t) => {
  const { post, next } = await helper(t);
  const { brief, notes, checks, ...older } = REQUEST;
  assert.equal((await post('/signal', older)).status, 200);
  const event = await next();
  assert.equal(event.brief, null);
  assert.deepEqual(event.notes, { pins: [], strokes: [], image: null });
  assert.deepEqual(event.checks, []);
});

test('notes are validated strictly', async (t) => {
  const { post } = await helper(t);
  const pin = NOTES.pins[0];
  const bad = [
    { ...NOTES, pins: [{ ...pin, x: 1.5 }] },
    { ...NOTES, pins: [{ ...pin, n: 0 }] },
    { ...NOTES, pins: [pin, { ...pin }] },
    { ...NOTES, pins: [{ ...pin, text: 'x'.repeat(201) }] },
    { ...NOTES, pins: [{ ...pin, extra: true }] },
    { ...NOTES, strokes: [{ points: [[0.1, 0.1]] }] },
    { ...NOTES, strokes: [{ points: [[0.1, 0.1, 0.2], [0.2, 0.2]] }] },
    { ...NOTES, strokes: Array.from({ length: 2 }, () => ({ points: Array.from({ length: 200 }, () => [0.5, 0.5]) })) },
    { ...NOTES, upload: 'not-hex!' },
    { pins: [], strokes: [] },
  ];
  for (const notes of bad) assert.equal((await post('/signal', { ...REQUEST, notes })).status, 400, JSON.stringify(notes).slice(0, 90));
  assert.equal((await post('/signal', { ...REQUEST, checks: [{ rule: 'Contrast!', target: '', detail: '' }] })).status, 400);
});

test('the notes image is saved only as a valid PNG and attached to the request', async (t) => {
  const { project, post, next, image } = await helper(t);
  assert.equal((await image('0badc0de', Buffer.from('GIF89a not a png at all, really'))).body.error, 'image_not_png');
  assert.equal((await image('0badc0de', PNG, 'text/plain')).status, 415);
  assert.equal((await image('BAD', PNG)).body.error, 'invalid_upload_id');
  assert.equal((await image('0badc0de', Buffer.alloc(MAX_IMAGE_BYTES + 1, 1))).status, 413);
  assert.equal(checkPng('0badc0de', Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)])).error, 'image_too_large');
  const saved = await image('a0b1c2d3', PNG);
  assert.equal(saved.status, 200);
  const sent = await post('/signal', { ...REQUEST, notes: { ...NOTES, upload: 'a0b1c2d3' } });
  const id = sent.body.session.id;
  const event = await next();
  assert.equal(event.notes.image, `.interface/live/notes/${id}.png`);
  assert.deepEqual(readFileSync(join(project, event.notes.image)), PNG);
  assert.equal(existsSync(join(project, '.interface/live/notes/upload-a0b1c2d3.png')), false);
});

test('refine and accept carry the control values; ready carries the declarations to the page', async (t) => {
  const { post, next } = await helper(t);
  const id = (await post('/signal', REQUEST)).body.session.id;
  await next();
  const knobs = { 1: [{ name: 'gap', label: 'Gap', kind: 'range', min: 0, max: 32, step: 4, unit: 'px', default: 8 }, { name: 'bold', label: 'Bold', kind: 'switch', default: false }] };
  assert.equal((await post('/report', { type: 'ready', id, knobs: { 1: [{ name: 'gap', kind: 'dial' }] } })).status, 400);
  const ready = await post('/report', { type: 'ready', id, knobs });
  assert.equal(ready.status, 200);
  assert.equal((await post('/signal', { type: 'refine', id, option: 1, prompt: 'Tighter', knobs: { gap: { deep: 1 } } })).status, 400);
  const refined = await post('/signal', { type: 'refine', id, option: 1, prompt: 'Tighter', knobs: { gap: 16, bold: true } });
  assert.deepEqual(refined.body.session.knobs, knobs);
  const refine = await next();
  assert.deepEqual(refine.knobs, { gap: 16, bold: true });
  await post('/report', { type: 'ready', id, knobs });
  const kept = await post('/signal', { type: 'accept', id, option: 1, knobs: { gap: 20 } });
  assert.equal(kept.status, 200);
  const accept = (await next());
  assert.deepEqual([accept.type, accept.knobs], ['accept', { gap: 20 }]);
});

test('the served overlay joins every browser part into one script that compiles', async (t) => {
  const project = makeProject({});
  const running = await startHelper({ project, token: TOKEN });
  t.after(running.stop);
  const text = await (await fetch(`${running.origin}/overlay.js?t=${TOKEN}`)).text();
  for (const name of ['liveOverlayText', 'liveOverlayCss', 'createLiveDom', 'createLiveChecks', 'createLiveCheckView', 'createLiveNotes', 'createLivePanels', 'live-variants-overlay']) assert.ok(text.includes(name), name);
  assert.doesNotThrow(() => new Function(text));
});
