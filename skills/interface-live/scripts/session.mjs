import { randomBytes } from 'node:crypto';

export const PHASE = { writing: 'writing', comparing: 'comparing', refining: 'refining', closing: 'closing' };

export function emptyState() {
  return { session: null, queue: [], note: null, noteSeq: 0 };
}

export function restoreState(saved) {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.queue)) return emptyState();
  const noteSeq = Number.isInteger(saved.noteSeq) ? saved.noteSeq : 0;
  return { session: saved.session ?? null, queue: saved.queue.map((item) => ({ ...item, leaseUntil: 0 })), note: saved.note ?? null, noteSeq };
}

const now = () => new Date().toISOString();
const refuse = (error, message) => ({ error, message, status: 409 });

function enqueue(state, event) {
  const same = state.queue.find((item) => item.type === event.type && item.id === event.id && item.option === event.option);
  if (same) return;
  state.queue.push({ uid: `ev-${randomBytes(6).toString('hex')}`, ...event, at: now(), deliveries: 0, leaseUntil: 0 });
}

function setNote(state, kind, extra = {}) {
  state.noteSeq += 1;
  state.note = { seq: state.noteSeq, kind, at: Date.now(), ...extra };
}

function setPhase(session, phase, extra = {}) {
  Object.assign(session, { phase, since: now() }, extra);
}

function endSession(state) {
  const id = state.session?.id;
  state.queue = state.queue.filter((item) => item.type === 'exit' || item.id !== id);
  state.session = null;
}

function activeSession(state, id) {
  if (!state.session || state.session.id !== id) return refuse('session_unknown', `No active session ${id}.`);
  return null;
}

export function applySignal(state, signal) {
  if (signal.type === 'request') {
    if (state.session) return refuse('busy', `Session ${state.session.id} is still open. Keep a variant or discard it first.`);
    const id = randomBytes(4).toString('hex');
    const brief = signal.brief ?? null;
    state.session = { id, phase: PHASE.writing, since: now(), prompt: signal.prompt, brief, count: signal.count, element: signal.element, page: signal.page, option: null };
    const notes = signal.notes ? { pins: signal.notes.pins, strokes: signal.notes.strokes, image: null } : { pins: [], strokes: [], image: null };
    enqueue(state, { type: 'request', id, prompt: signal.prompt, brief, count: signal.count, element: signal.element, page: signal.page, notes, checks: signal.checks ?? [] });
    return { ok: true, id };
  }
  if (signal.type === 'exit') {
    enqueue(state, { type: 'exit', id: state.session?.id ?? null });
    return { ok: true };
  }
  const unknown = activeSession(state, signal.id);
  if (unknown) return unknown;
  const session = state.session;
  if (signal.option && signal.option > session.count) return refuse('option_unknown', `Session ${session.id} has ${session.count} options.`);
  if (signal.type === 'refine') {
    if (session.phase !== PHASE.comparing) return refuse('not_comparing', 'Refine is possible only while comparing variants.');
    setPhase(session, PHASE.refining, { option: signal.option });
    enqueue(state, { type: 'refine', id: session.id, option: signal.option, prompt: signal.prompt, knobs: signal.knobs ?? {} });
    return { ok: true };
  }
  if (signal.type === 'accept') {
    if (session.phase !== PHASE.comparing) return refuse('not_comparing', 'Keep is possible only while comparing variants.');
    setPhase(session, PHASE.closing, { option: signal.option, acceptedKnobs: signal.knobs ?? {} });
    enqueue(state, { type: 'accept', id: session.id, option: signal.option, knobs: signal.knobs ?? {} });
    return { ok: true };
  }
  if (session.phase === PHASE.closing) return refuse('closing', 'The agent is already saving a choice for this session.');
  const unsent = state.queue.find((item) => item.type === 'request' && item.id === session.id && item.deliveries === 0);
  if (unsent) {
    endSession(state);
    setNote(state, 'restored');
    return { ok: true };
  }
  setPhase(session, PHASE.closing, { option: null });
  enqueue(state, { type: 'discard', id: session.id });
  return { ok: true };
}

export function applyReport(state, report) {
  const unknown = activeSession(state, report.id);
  if (unknown) return unknown;
  const session = state.session;
  if (report.type === 'ready') {
    if (session.phase !== PHASE.refining && session.phase !== PHASE.writing) return refuse('not_writing', `Session ${session.id} is ${session.phase}, so there is nothing to announce.`);
    const refined = session.phase === PHASE.refining ? { option: session.option } : null;
    setPhase(session, PHASE.comparing, { option: null, knobs: report.knobs ?? {} });
    setNote(state, refined ? 'refined' : 'ready', refined ?? {});
    return { ok: true };
  }
  if (report.type === 'failed') {
    if (session.phase === PHASE.writing) endSession(state);
    else setPhase(session, PHASE.comparing, { option: null });
    setNote(state, 'failed', { message: report.message });
    return { ok: true };
  }
  endSession(state);
  setNote(state, report.outcome, report.outcome === 'kept' ? { option: report.option } : {});
  return { ok: true };
}

export function browserView(state) {
  const session = state.session;
  if (!session) return { session: null, note: state.note };
  const { id, phase, since, count, option, prompt, brief = null, knobs = {}, element } = session;
  const shown = { tag: element.tag, id: element.id, classes: element.classes, path: element.path };
  return { session: { id, phase, since, count, option, prompt, brief, knobs, element: shown }, note: state.note };
}

export function attachNotesImage(state, id, image) {
  if (!image || state.session?.id !== id) return;
  state.session.notesImage = image;
  const item = state.queue.find((queued) => queued.type === 'request' && queued.id === id);
  if (item) item.notes = { ...item.notes, image };
}

export function agentEvent(item) {
  const { leaseUntil, ...event } = item;
  return event;
}
