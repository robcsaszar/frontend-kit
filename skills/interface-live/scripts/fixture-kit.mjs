import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { statePaths, writeJson } from './project.mjs';

export const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

export function fixture(name) {
  return readFileSync(join(FIXTURES, name), 'utf8');
}

export function makeProject(files) {
  const dir = mkdtempSync(join(tmpdir(), 'live-test-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

export function pickedElement(fields) {
  return { tag: 'div', id: '', classes: [], text: '', html: '', path: 'div', attrs: {}, size: { w: 120, h: 40 }, ...fields };
}

export function openSession(dir, id, count, element) {
  const session = { id, phase: 'writing', since: new Date().toISOString(), prompt: 'Try it', count, element, page: { url: 'http://localhost/', title: '' }, option: null };
  writeJson(statePaths(dir).session, { session, queue: [], note: null, noteSeq: 0 });
  return session;
}

export function writeOptions(text, id, wrapped, bodies) {
  const lines = text.split('\n');
  const slot = lines.findIndex((line) => line.includes(`live-set:slot ${id}`));
  const indent = wrapped.optionIndent;
  const inner = `${indent}  `;
  const opening = (i, knobs) => {
    const open = wrapped.option.open.replace('"N"', `"${i + 1}"`);
    return knobs ? open.replace(/data-live-option="\d+"/, (attr) => `${attr} data-live-knobs="${knobs}"`) : open;
  };
  const written = bodies.flatMap(({ css, markup, knobs }, i) => [
    `${indent}${opening(i, knobs)}`,
    ...(css ? [`${inner}${wrapped.option.style.replace('@scope { ... }', `@scope { ${css} }`)}`] : []),
    ...markup.split('\n').map((line) => `${inner}${line}`),
    `${indent}${wrapped.option.close}`,
  ]);
  lines.splice(slot + 1, 0, ...written);
  return lines.join('\n');
}
