import { appendFileSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadDesign } from './design.mjs';
import { appendJournal, journalWatch, loadState } from './journal.mjs';
import { MAX_IMAGE_BYTES, claimUpload, dropUpload, saveUpload } from './notes.mjs';
import { SCRIPTS_DIR, readJson, statePaths, writeJson } from './project.mjs';
import { agentEvent, applyReport, applySignal, attachNotesImage, browserView } from './session.mjs';
import { validateAck, validateReport, validateSignal } from './validate.mjs';

export const HOST = '127.0.0.1';
export const LEASE_MS = 30_000;
export const MAX_WAIT_MS = 290_000;
const KEEPALIVE_MS = 20_000;
const MAX_BODY_BYTES = 38 * 1024;
const RECONNECT_MS = 2000;
const OVERLAY_PARTS = ['overlay-text.js', 'overlay-style.js', 'overlay-dom.js', 'overlay-checks.js', 'overlay-notes.js', 'overlay-panels.js', 'overlay-loader.js', 'overlay.js'].map((name) => join(SCRIPTS_DIR, name));

export function overlayScript() {
  return `(() => {\n${OVERLAY_PARTS.map((file) => readFileSync(file, 'utf8')).join('\n')}\n})();\n`;
}

function tokenMatches(expected, given) {
  if (typeof given !== 'string' || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

function allowOrigin(req, res) {
  res.setHeader('access-control-allow-origin', req.headers.origin ?? '*');
  res.setHeader('vary', 'origin');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-private-network', 'true');
  res.setHeader('cross-origin-resource-policy', 'cross-origin');
}

function sendJson(res, status, body) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', connection: 'close' });
  res.end(JSON.stringify(body));
}

function readRaw(req, limit) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) tooLarge = true;
      else chunks.push(chunk);
    });
    req.on('end', () => resolve(tooLarge ? { tooLarge } : { bytes: Buffer.concat(chunks) }));
    req.on('error', () => resolve({ failed: true }));
  });
}

async function readBody(req) {
  const raw = await readRaw(req, MAX_BODY_BYTES);
  if (raw.failed) return { status: 400, error: 'body_unreadable' };
  if (raw.tooLarge) return { status: 413, error: 'body_too_large' };
  try { return { body: JSON.parse(raw.bytes.toString('utf8')) }; } catch { return { status: 400, error: 'body_not_json' }; }
}

export function startHelper({ project, token, port = 0, leaseMs = LEASE_MS, onStop = () => {} }) {
  const paths = statePaths(project);
  const state = loadState(project);
  const streams = new Set();
  const waiters = new Set();

  const persist = () => writeJson(paths.session, state);
  if (state.session) persist();
  const broadcast = () => {
    const frame = `event: state\ndata: ${JSON.stringify(browserView(state))}\n\n`;
    for (const stream of streams) stream.write(frame);
  };
  const due = () => state.queue.find((item) => item.leaseUntil <= Date.now());

  const deliver = (res) => {
    const item = due();
    if (!item) return false;
    item.leaseUntil = Date.now() + leaseMs;
    item.deliveries += 1;
    persist();
    appendJournal(project, item.id, 'delivered', { uid: item.uid, deliveries: item.deliveries });
    setTimeout(wake, leaseMs + 5).unref();
    sendJson(res, 200, { event: agentEvent(item), browsers: streams.size });
    return true;
  };
  function wake() {
    for (const waiter of [...waiters]) {
      if (!due()) return;
      clearTimeout(waiter.timer);
      waiters.delete(waiter);
      deliver(waiter.res);
    }
  }
  const posted = (validate, invalid, apply, cause) => async (req, res) => {
    const { body, status, error } = await readBody(req);
    if (error) return sendJson(res, status, { error });
    const checked = validate(body);
    if (checked.error) return sendJson(res, 400, { error: invalid, message: checked.error });
    const watch = journalWatch(project, state);
    const reason = cause(checked.value);
    const reply = apply(checked.value);
    if (reply.error) return sendJson(res, reply.status, { error: reply.error, message: reply.message });
    watch(reason);
    persist();
    broadcast();
    wake();
    sendJson(res, 200, reply);
  };

  const signalCause = (value) => ({ kind: 'signal', id: value.id, data: { type: value.type, option: value.option ?? null } });
  const reportCause = (value) => ({ kind: 'report', id: value.id, data: { type: value.type, outcome: value.outcome ?? null, message: value.message ?? null } });
  const ackCause = ({ uid }) => ({ kind: 'ack', id: state.queue.find((item) => item.uid === uid)?.id, data: { uid } });

  const routes = {
    'GET /overlay.js': (req, res) => {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
      res.end(overlayScript());
    },
    'POST /notes-image': async (req, res, url) => {
      if (!/^image\/png\b/.test(req.headers['content-type'] ?? '')) return sendJson(res, 415, { error: 'image_not_png', message: 'content-type must be image/png' });
      const raw = await readRaw(req, MAX_IMAGE_BYTES);
      if (raw.failed) return sendJson(res, 400, { error: 'body_unreadable' });
      if (raw.tooLarge) return sendJson(res, 413, { error: 'image_too_large', message: `the image is larger than ${MAX_IMAGE_BYTES} bytes` });
      const saved = saveUpload(project, url.searchParams.get('upload'), raw.bytes);
      if (saved.error) return sendJson(res, saved.status, { error: saved.error, message: saved.message });
      sendJson(res, 200, saved);
    },
    'GET /design': (req, res) => sendJson(res, 200, loadDesign(project)),
    'GET /stream': (req, res) => {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: ${RECONNECT_MS}\n\nevent: state\ndata: ${JSON.stringify(browserView(state))}\n\n`);
      const keepalive = setInterval(() => res.write(': keepalive\n\n'), KEEPALIVE_MS);
      streams.add(res);
      req.on('close', () => {
        clearInterval(keepalive);
        streams.delete(res);
      });
    },
    'POST /signal': posted(validateSignal, 'invalid_signal', (value) => {
      const result = applySignal(state, value);
      const upload = value.type === 'request' ? value.notes?.upload : null;
      if (result.error) {
        dropUpload(project, upload);
        return result;
      }
      if (upload) attachNotesImage(state, result.id, claimUpload(project, upload, result.id));
      return { ok: true, ...browserView(state) };
    }, signalCause),
    'GET /next': (req, res, url) => {
      const wait = Math.min(Math.max(Number.parseInt(url.searchParams.get('wait') ?? '0', 10) || 0, 0), MAX_WAIT_MS);
      if (deliver(res)) return;
      if (!wait) return sendJson(res, 200, { event: null, browsers: streams.size });
      const waiter = { res };
      waiter.timer = setTimeout(() => {
        waiters.delete(waiter);
        sendJson(res, 200, { event: null, browsers: streams.size });
      }, wait);
      waiters.add(waiter);
      res.on('close', () => {
        clearTimeout(waiter.timer);
        waiters.delete(waiter);
      });
    },
    'POST /ack': posted(validateAck, 'invalid_ack', ({ uid }) => {
      const before = state.queue.length;
      state.queue = state.queue.filter((item) => item.uid !== uid);
      return { ok: true, removed: state.queue.length < before };
    }, ackCause),
    'POST /report': posted(validateReport, 'invalid_report', (value) => {
      const result = applyReport(state, value);
      return result.error ? result : { ok: true, browsers: streams.size };
    }, reportCause),
    'GET /state': (req, res) => {
      sendJson(res, 200, {
        session: state.session,
        queue: state.queue.map(({ uid, type, id, option, deliveries, leaseUntil }) => ({ uid, type, id, option, deliveries, leased: leaseUntil > Date.now() })),
        browsers: streams.size,
        note: state.note,
      });
    },
    'POST /halt': (req, res) => {
      res.on('finish', stop);
      sendJson(res, 200, { ok: true });
    },
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${HOST}`);
    allowOrigin(req, res);
    if (!tokenMatches(token, url.searchParams.get('t'))) return sendJson(res, 401, { error: 'token_required' });
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    const route = routes[`${req.method} ${url.pathname}`];
    if (!route) return sendJson(res, 404, { error: 'not_found' });
    await route(req, res, url);
  });

  let stopping = null;
  function stop() {
    stopping ??= new Promise((resolve) => {
      for (const waiter of waiters) {
        clearTimeout(waiter.timer);
        sendJson(waiter.res, 200, { event: null, stopping: true });
      }
      waiters.clear();
      for (const stream of streams) stream.end();
      server.close(() => {
        onStop();
        resolve();
      });
      server.closeAllConnections();
    });
    return stopping;
  }

  return new Promise((resolve, reject) => {
    const listening = () => resolve({ port: server.address().port, origin: `http://${HOST}:${server.address().port}`, stop });
    server.once('error', (error) => (error.code === 'EADDRINUSE' && port ? server.listen(0, HOST, listening) : reject(error)));
    server.listen(port, HOST, listening);
  });
}

async function main() {
  const project = process.argv[2];
  const token = process.env.LIVE_TOKEN;
  const paths = statePaths(project);
  const log = (message) => appendFileSync(paths.log, `${new Date().toISOString()} ${message}\n`);
  process.on('uncaughtException', (error) => {
    log(error.stack ?? String(error));
    process.exit(1);
  });
  if (!project || !token) throw new Error('server.mjs needs a project path argument and LIVE_TOKEN');
  const onStop = () => {
    if (readJson(paths.helper)?.pid === process.pid) rmSync(paths.helper, { force: true });
    process.exit(0);
  };
  const helper = await startHelper({ project, token, port: Number.parseInt(process.env.LIVE_PORT ?? '0', 10) || 0, onStop });
  writeJson(paths.helper, { pid: process.pid, port: helper.port, origin: helper.origin, token, startedAt: new Date().toISOString() });
  process.on('SIGTERM', helper.stop);
  process.on('SIGINT', helper.stop);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
