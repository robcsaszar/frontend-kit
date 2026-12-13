export const MAX_OPTIONS = 6;
export const SESSION_ID = /^[0-9a-f]{8}$/;
export const EVENT_UID = /^ev-[0-9a-f]{12}$/;
const TAG = /^[a-z][a-z0-9-]{0,63}$/;
const ATTRIBUTE_NAME = /^[A-Za-z_:][-A-Za-z0-9_:.]{0,63}$/;
const CLASS_NAME = /^\S{1,256}$/;
const KNOB_NAME = /^[a-z][a-z0-9-]{0,23}$/;
const KNOB_WORD = /^[a-z0-9-]{1,20}$/;
const CHECK_RULE = /^[a-z][a-z-]{0,31}$/;
export const BRIEF_IDS = ['wide', 'glance', 'fewer', 'content', 'phone', 'states'];
export const NOTE_LIMITS = { pins: 12, pinText: 200, target: 160, strokes: 24, points: 300 };
export const CHECK_LIMITS = { count: 16, target: 160, detail: 160 };
export const MAX_KNOB_VALUES = 4;
const LIMIT = {
  prompt: 2000, text: 400, html: 8000, path: 1000, elementId: 256, classes: 64, attrs: 16, attrValue: 300,
  url: 2048, title: 300, message: 500, size: 100000,
};

class Invalid extends Error {}

const fail = (message) => {
  throw new Invalid(message);
};

function record(value, where, allowed, required = allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where} must be an object`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${where}.${key} is not allowed`);
  for (const key of required) if (!(key in value)) fail(`${where}.${key} is required`);
  return value;
}

function text(value, where, max, { min = 0, pattern, blankAllowed = true } = {}) {
  if (typeof value !== 'string') fail(`${where} must be a string`);
  if (value.length < min || value.length > max) fail(`${where} must be ${min} to ${max} characters`);
  if (!blankAllowed && !value.trim()) fail(`${where} must not be blank`);
  if (pattern && !pattern.test(value)) fail(`${where} has an invalid format`);
  return value;
}

function integer(value, where, low, high) {
  if (!Number.isInteger(value) || value < low || value > high) fail(`${where} must be an integer from ${low} to ${high}`);
  return value;
}

function element(value) {
  const keys = ['tag', 'id', 'classes', 'text', 'html', 'path', 'attrs', 'size'];
  record(value, 'element', keys);
  text(value.tag, 'element.tag', 64, { pattern: TAG });
  text(value.id, 'element.id', LIMIT.elementId);
  if (!Array.isArray(value.classes) || value.classes.length > LIMIT.classes) fail(`element.classes must be a list of at most ${LIMIT.classes}`);
  value.classes.forEach((name, i) => text(name, `element.classes[${i}]`, 256, { pattern: CLASS_NAME }));
  text(value.text, 'element.text', LIMIT.text);
  text(value.html, 'element.html', LIMIT.html);
  text(value.path, 'element.path', LIMIT.path, { min: 1 });
  record(value.attrs, 'element.attrs', Object.keys(value.attrs ?? {}), []);
  const names = Object.keys(value.attrs);
  if (names.length > LIMIT.attrs) fail(`element.attrs must have at most ${LIMIT.attrs} entries`);
  for (const name of names) {
    if (!ATTRIBUTE_NAME.test(name)) fail('element.attrs has an invalid attribute name');
    text(value.attrs[name], `element.attrs.${name}`, LIMIT.attrValue);
  }
  record(value.size, 'element.size', ['w', 'h']);
  integer(value.size.w, 'element.size.w', 0, LIMIT.size);
  integer(value.size.h, 'element.size.h', 0, LIMIT.size);
  return value;
}

function page(value) {
  record(value, 'page', ['url', 'title']);
  text(value.url, 'page.url', LIMIT.url, { min: 1 });
  text(value.title, 'page.title', LIMIT.title);
  return value;
}

function list(value, where, max) {
  if (!Array.isArray(value) || value.length > max) fail(`${where} must be a list of at most ${max}`);
  return value;
}

function fraction(value, where) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) fail(`${where} must be a number from 0 to 1`);
  return value;
}

function pin(value, i) {
  const where = `notes.pins[${i}]`;
  record(value, where, ['n', 'x', 'y', 'text', 'target']);
  integer(value.n, `${where}.n`, 1, NOTE_LIMITS.pins);
  fraction(value.x, `${where}.x`);
  fraction(value.y, `${where}.y`);
  text(value.text, `${where}.text`, NOTE_LIMITS.pinText);
  text(value.target, `${where}.target`, NOTE_LIMITS.target);
}

function stroke(value, i) {
  const where = `notes.strokes[${i}]`;
  record(value, where, ['points']);
  list(value.points, `${where}.points`, NOTE_LIMITS.points);
  if (value.points.length < 2) fail(`${where}.points must hold at least 2 points`);
  value.points.forEach((point, j) => {
    if (!Array.isArray(point) || point.length !== 2) fail(`${where}.points[${j}] must be [x, y]`);
    point.forEach((part) => fraction(part, `${where}.points[${j}]`));
  });
  return value.points.length;
}

function notes(value) {
  record(value, 'notes', ['pins', 'strokes', 'upload']);
  list(value.pins, 'notes.pins', NOTE_LIMITS.pins).forEach(pin);
  const numbers = value.pins.map((item) => item.n);
  if (new Set(numbers).size !== numbers.length) fail('notes.pins numbers must be unique');
  const points = list(value.strokes, 'notes.strokes', NOTE_LIMITS.strokes).reduce((sum, item, i) => sum + stroke(item, i), 0);
  if (points > NOTE_LIMITS.points) fail(`notes.strokes may hold at most ${NOTE_LIMITS.points} points in all`);
  if (value.upload !== null) text(value.upload, 'notes.upload', 8, { pattern: SESSION_ID });
  return value;
}

function checks(value) {
  list(value, 'checks', CHECK_LIMITS.count).forEach((item, i) => {
    record(item, `checks[${i}]`, ['rule', 'target', 'detail']);
    text(item.rule, `checks[${i}].rule`, 32, { pattern: CHECK_RULE });
    text(item.target, `checks[${i}].target`, CHECK_LIMITS.target);
    text(item.detail, `checks[${i}].detail`, CHECK_LIMITS.detail);
  });
  return value;
}

function knobValues(value) {
  record(value, 'knobs', Object.keys(value ?? {}), []);
  const names = Object.keys(value);
  if (names.length > MAX_KNOB_VALUES) fail(`knobs must have at most ${MAX_KNOB_VALUES} entries`);
  for (const name of names) {
    if (!KNOB_NAME.test(name)) fail('knobs has an invalid control name');
    const given = value[name];
    const fits = typeof given === 'boolean' || (typeof given === 'number' && Number.isFinite(given)) || (typeof given === 'string' && KNOB_WORD.test(given));
    if (!fits) fail(`knobs.${name} must be a number, a true or false, or a short lowercase word`);
  }
  return value;
}

const KNOB_KINDS = {
  range: ['name', 'label', 'kind', 'min', 'max', 'step', 'unit', 'default'],
  steps: ['name', 'label', 'kind', 'values', 'default'],
  switch: ['name', 'label', 'kind', 'default'],
};

function knobControl(value, where) {
  if (!value || typeof value !== 'object' || !Object.hasOwn(KNOB_KINDS, value.kind)) fail(`${where}.kind must be range, steps or switch`);
  record(value, where, KNOB_KINDS[value.kind]);
  text(value.name, `${where}.name`, 24, { pattern: KNOB_NAME });
  text(value.label, `${where}.label`, 40);
  if (value.kind === 'range') {
    for (const key of ['min', 'max', 'step', 'default']) if (typeof value[key] !== 'number' || !Number.isFinite(value[key])) fail(`${where}.${key} must be a number`);
    text(value.unit, `${where}.unit`, 4);
  } else if (value.kind === 'steps') {
    list(value.values, `${where}.values`, 6).forEach((word, i) => text(word, `${where}.values[${i}]`, 20, { pattern: KNOB_WORD }));
    text(value.default, `${where}.default`, 20, { pattern: KNOB_WORD });
  } else if (typeof value.default !== 'boolean') fail(`${where}.default must be true or false`);
}

function knobDeclarations(value) {
  record(value, 'knobs', Object.keys(value ?? {}), []);
  for (const [key, controls] of Object.entries(value)) {
    if (!/^[1-6]$/.test(key)) fail('knobs keys must be option numbers');
    list(controls, `knobs.${key}`, MAX_KNOB_VALUES).forEach((control, i) => knobControl(control, `knobs.${key}[${i}]`));
  }
  return value;
}

function brief(value) {
  if (value !== null && !BRIEF_IDS.includes(value)) fail(`brief must be null or one of ${BRIEF_IDS.join(', ')}`);
  return value;
}

const sessionId = (value) => text(value, 'id', 8, { pattern: SESSION_ID });
const option = (value) => integer(value, 'option', 1, MAX_OPTIONS);
const prompt = (value) => text(value, 'prompt', LIMIT.prompt, { min: 1, blankAllowed: false });
const optional = (body, key, check) => key in body && check(body[key]);

const fields = (body, keys, required) => record(body, 'body', ['type', ...keys], required && ['type', ...required]);

const SIGNALS = {
  request: (body) => {
    fields(body, ['prompt', 'brief', 'count', 'element', 'page', 'notes', 'checks'], ['prompt', 'count', 'element', 'page']);
    text(body.prompt, 'prompt', LIMIT.prompt);
    optional(body, 'brief', brief);
    if (!body.prompt.trim() && !body.brief) fail('prompt must not be blank unless a brief is chosen');
    integer(body.count, 'count', 1, MAX_OPTIONS);
    element(body.element);
    page(body.page);
    optional(body, 'notes', notes);
    optional(body, 'checks', checks);
  },
  refine: (body) => {
    fields(body, ['id', 'option', 'prompt', 'knobs'], ['id', 'option', 'prompt']);
    sessionId(body.id);
    option(body.option);
    prompt(body.prompt);
    optional(body, 'knobs', knobValues);
  },
  accept: (body) => (fields(body, ['id', 'option', 'knobs'], ['id', 'option']), sessionId(body.id), option(body.option), optional(body, 'knobs', knobValues)),
  discard: (body) => (fields(body, ['id']), sessionId(body.id)),
  exit: (body) => fields(body, []),
};

const REPORTS = {
  ready: (body) => (fields(body, ['id', 'knobs'], ['id']), sessionId(body.id), optional(body, 'knobs', knobDeclarations)),
  failed: (body) => (fields(body, ['id', 'message']), sessionId(body.id), text(body.message, 'message', LIMIT.message, { min: 1, blankAllowed: false })),
  settled: (body) => {
    fields(body, ['id', 'outcome', 'option'], ['id', 'outcome']);
    sessionId(body.id);
    if (body.outcome === 'kept') option(body.option);
    else if (body.outcome !== 'restored' || 'option' in body) fail('outcome must be "kept" with an option, or "restored" without one');
  },
};

function guard(run) {
  try {
    return { value: run() };
  } catch (error) {
    if (error instanceof Invalid) return { error: error.message };
    throw error;
  }
}

function typed(schemas, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('body must be an object');
  const schema = Object.hasOwn(schemas, body.type) ? schemas[body.type] : fail(`type must be one of ${Object.keys(schemas).join(', ')}`);
  schema(body);
  return body;
}

export const validateSignal = (body) => guard(() => typed(SIGNALS, body));
export const validateReport = (body) => guard(() => typed(REPORTS, body));
export const validateKnobValues = (value) => guard(() => knobValues(value));
export const validateAck = (body) => guard(() => (record(body, 'body', ['uid']), text(body.uid, 'uid', 15, { pattern: EVENT_UID }), body));
