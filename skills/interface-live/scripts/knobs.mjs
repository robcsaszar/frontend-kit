export const KNOB_ATTRIBUTE = 'data-live-knobs';
export const KNOB_PROPERTY_PREFIX = '--knob-';
export const KNOB_DATA_PREFIX = 'data-knob-';
export const MAX_KNOBS = 4;
const NAME = /^[a-z][a-z0-9-]{0,23}$/;
const WORD = /^[a-z0-9][a-z0-9-]{0,19}$/;
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;
const UNITS = new Set(['px', 'rem', 'em', '%', 'ms', 's', 'deg', 'vw', 'vh', 'ch', 'fr']);
const MIN_STEPS = 2;
const MAX_STEPS = 6;
const DEFAULT_STEP_PARTS = 100;
const SWITCH_WORDS = { on: true, off: false };
const PRECISION = 4;
const NESTING_AT_RULES = /^@(?:media|supports|scope|layer|container|document)\b/i;

const problem = (control, reason) => ({ control, reason });

function labelFor(name) {
  const words = name.split('-').filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function parseRange(name, words, fail) {
  const [min, max, ...rest] = words;
  if (!NUMBER.test(min ?? '') || !NUMBER.test(max ?? '')) return fail('range needs a minimum and a maximum number');
  const low = Number(min);
  const high = Number(max);
  if (!(low < high)) return fail('the minimum must be below the maximum');
  let step = (high - low) / DEFAULT_STEP_PARTS;
  if (rest[0] === 'step') {
    if (!NUMBER.test(rest[1] ?? '') || !(Number(rest[1]) > 0)) return fail('step must be a positive number');
    step = Number(rest[1]);
    rest.splice(0, 2);
  }
  if (rest.length) return fail(`unexpected "${rest.join(' ')}" before =`);
  return { name, label: labelFor(name), kind: 'range', min: low, max: high, step, unit: '' };
}

function parseSteps(name, words, fail) {
  if (words.length < MIN_STEPS || words.length > MAX_STEPS) return fail(`steps needs ${MIN_STEPS} to ${MAX_STEPS} named values`);
  if (!words.every((word) => WORD.test(word))) return fail('each step must be a lowercase word of letters, digits and hyphens');
  if (new Set(words).size !== words.length) return fail('step names must differ');
  return { name, label: labelFor(name), kind: 'steps', values: words };
}

function parseSwitch(name, words, fail) {
  if (words.length) return fail('switch takes no values before =');
  return { name, label: labelFor(name), kind: 'switch' };
}

const KINDS = { range: parseRange, steps: parseSteps, switch: parseSwitch };

function parseDefault(control, words, fail) {
  if (control.kind === 'range') {
    const [value, unit = '', ...extra] = words;
    if (!NUMBER.test(value ?? '') || extra.length) return fail('range default must be a number with an optional unit');
    if (unit && !UNITS.has(unit)) return fail(`unit must be one of ${[...UNITS].join(', ')}`);
    const number = Number(value);
    if (number < control.min || number > control.max) return fail('the default is outside the range');
    return { ...control, unit, default: number };
  }
  if (words.length !== 1) return fail('the default must be one value');
  if (control.kind === 'steps') {
    if (!control.values.includes(words[0])) return fail(`the default must be one of ${control.values.join(', ')}`);
    return { ...control, default: words[0] };
  }
  if (!(words[0] in SWITCH_WORDS)) return fail('a switch default must be on or off');
  return { ...control, default: SWITCH_WORDS[words[0]] };
}

function parseControl(part, seen) {
  const colon = part.indexOf(':');
  const name = (colon < 0 ? part : part.slice(0, colon)).trim();
  if (colon < 0 || !NAME.test(name)) return { problem: problem(name || part.trim(), 'write it as name: kind ... = default, with a lowercase name') };
  const fail = (reason) => ({ problem: problem(name, reason) });
  if (seen.has(name)) return fail('the name is used twice');
  seen.add(name);
  const body = part.slice(colon + 1);
  const equals = body.lastIndexOf('=');
  if (equals < 0) return fail('the default is missing; end it with = value');
  const [kind, ...words] = body.slice(0, equals).trim().split(/\s+/).filter(Boolean);
  if (!Object.hasOwn(KINDS, kind ?? '')) return fail('kind must be range, steps or switch');
  const control = KINDS[kind](name, words, fail);
  if (control.problem) return control;
  const finished = parseDefault(control, body.slice(equals + 1).trim().split(/\s+/).filter(Boolean), fail);
  return finished.problem ? finished : { control: finished };
}

export function parseKnobs(text) {
  const controls = [];
  const problems = [];
  const seen = new Set();
  const parts = String(text ?? '').split(';').filter((part) => part.trim());
  if (parts.length > MAX_KNOBS) problems.push(problem('*', `an option may declare at most ${MAX_KNOBS} controls`));
  for (const part of parts.slice(0, MAX_KNOBS)) {
    const parsed = parseControl(part, seen);
    if (parsed.problem) problems.push(parsed.problem);
    else controls.push(parsed.control);
  }
  return { controls, problems };
}

function fitsControl(control, value) {
  if (control.kind === 'range') return typeof value === 'number' && value >= control.min && value <= control.max;
  if (control.kind === 'steps') return control.values.includes(value);
  return typeof value === 'boolean';
}

export function resolveValues(controls, given = {}) {
  const values = {};
  const problems = [];
  for (const name of Object.keys(given)) if (!controls.some((control) => control.name === name)) problems.push(problem(name, 'the option declares no such control'));
  for (const control of controls) {
    const value = Object.hasOwn(given, control.name) ? given[control.name] : control.default;
    if (fitsControl(control, value)) values[control.name] = value;
    else problems.push(problem(control.name, `${JSON.stringify(value)} does not fit the declaration`));
  }
  return { values, problems };
}

function roundNumber(value) {
  return String(Number(value.toFixed(PRECISION)));
}

export function propertyValue(control, value) {
  if (control.kind === 'range') return `${roundNumber(value)}${control.unit}`;
  if (control.kind === 'switch') return value ? '1' : '0';
  return value;
}

export function attributeValue(control, value) {
  if (control.kind === 'switch') return value ? 'on' : 'off';
  return control.kind === 'steps' ? value : null;
}

function matchingParen(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function replaceVars(text, controls, values) {
  const byName = new Map(controls.map((control) => [control.name, control]));
  const pattern = /var\(\s*--knob-([a-z][a-z0-9-]*)\s*[,)]/g;
  let out = '';
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const control = byName.get(match[1]);
    const close = matchingParen(text, match.index + 3);
    if (!control || close < 0) continue;
    out += text.slice(last, match.index) + propertyValue(control, values[control.name]);
    last = close + 1;
    pattern.lastIndex = close + 1;
  }
  return out + text.slice(last);
}

function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[') depth += 1;
    else if (c === ')' || c === ']') depth -= 1;
    else if (c === separator && depth === 0) {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

const KNOB_SELECTOR = /\[\s*data-knob-([a-z][a-z0-9-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([\w-]+))\s*)?\]/g;

function depthAt(text, index) {
  let depth = 0;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth -= 1;
  }
  return depth;
}

function bakeSelector(selector, controls, values) {
  const byName = new Map(controls.map((control) => [control.name, control]));
  let keep = true;
  let removed = false;
  const baked = selector.replace(KNOB_SELECTOR, (whole, name, double, single, bare, offset) => {
    const control = byName.get(name);
    if (!control || control.kind === 'range' || depthAt(selector, offset) > 0) return whole;
    const wanted = double ?? single ?? bare;
    if (wanted !== undefined && wanted !== attributeValue(control, values[name])) keep = false;
    removed = true;
    return '';
  });
  if (!keep) return null;
  if (!removed) return selector;
  const trimmed = baked.trim();
  if (!trimmed) return ':scope';
  if (/^[>+~]/.test(trimmed)) return `:scope ${trimmed}`;
  return trimmed.replace(/^:scope\s+(?![>+~])/, '');
}

function bakePrelude(prelude, controls, values) {
  const kept = splitTopLevel(prelude, ',').map((selector) => bakeSelector(selector, controls, values)).filter((selector) => selector !== null);
  if (!kept.length) return null;
  const leading = /^\s*/.exec(prelude)[0];
  const trailing = /\s*$/.exec(prelude)[0];
  return leading + kept.map((selector) => selector.trim()).join(', ') + trailing;
}

function skipQuoted(css, at) {
  const quote = css[at];
  for (let i = at + 1; i < css.length; i += 1) {
    if (css[i] === '\\') i += 1;
    else if (css[i] === quote) return i;
  }
  return css.length - 1;
}

function blockEnd(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    const c = css[i];
    if (c === '"' || c === "'") i = skipQuoted(css, i);
    else if (c === '/' && css[i + 1] === '*') i = Math.max(css.indexOf('*/', i + 2), i) + 1;
    else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return css.length;
}

export function bakeCss(css, controls, values) {
  let out = '';
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === '"' || c === "'") i = skipQuoted(css, i);
    else if (c === '/' && css[i + 1] === '*') i = Math.max(css.indexOf('*/', i + 2), i) + 1;
    else if (c === ';' || c === '}') {
      out += css.slice(start, i + 1);
      start = i + 1;
    } else if (c === '{') {
      const end = blockEnd(css, i);
      const prelude = css.slice(start, i);
      const inner = css.slice(i + 1, end);
      if (NESTING_AT_RULES.test(prelude.trim())) out += `${prelude}{${bakeCss(inner, controls, values)}}`;
      else if (prelude.trim().startsWith('@')) out += css.slice(start, end + 1);
      else {
        const baked = bakePrelude(prelude, controls, values);
        if (baked !== null) out += `${baked}{${inner}}`;
      }
      i = end;
      start = end + 1;
    }
  }
  return replaceVars(out + css.slice(start), controls, values);
}

export function knobLeftovers(text) {
  return /--knob-|data-knob-/.test(text);
}
