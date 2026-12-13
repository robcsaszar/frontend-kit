import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { EXIT, LiveError, indentUnitOf, lineAt, listFiles, newlineOf, readJson, statePaths, writeJson } from './project.mjs';
import { SOURCE_EXTENSIONS, commentFor, findElementEnd, locateElement, maskSource, readOpenTag, syntaxOf } from './locate.mjs';
import { KNOB_ATTRIBUTE, bakeCss, knobLeftovers, parseKnobs, replaceVars, resolveValues } from './knobs.mjs';

const PHRASING_TAGS = new Set([
  'a', 'abbr', 'audio', 'b', 'bdi', 'bdo', 'button', 'canvas', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'iframe', 'img',
  'input', 'kbd', 'label', 'mark', 'meter', 'output', 'picture', 'progress', 'q', 's', 'samp', 'select', 'small', 'span',
  'strong', 'sub', 'sup', 'svg', 'textarea', 'time', 'u', 'var', 'video',
]);
const UNWRAPPABLE_TAGS = new Set([
  'html', 'head', 'body', 'title', 'meta', 'link', 'script', 'style', 'template', 'base', 'tr', 'td', 'th', 'thead',
  'tbody', 'tfoot', 'caption', 'col', 'colgroup', 'option', 'optgroup', 'summary', 'legend', 'source', 'track', 'area',
]);
const VUE_CHAIN_ATTRIBUTES = new Set(['v-if', 'v-else-if', 'v-else']);
const VERBATIM_CONTENT = /<pre\b|<textarea\b|`/;
const STYLE_BLOCKS = {
  jsx: /^\s*<style\b[^>]*>\s*\{\s*`([\s\S]*?)`\s*\}\s*<\/style>/,
  vue: /^\s*<component\s+is="style"[^>]*>([\s\S]*?)<\/component>/,
  markup: /^\s*<style\b[^>]*>([\s\S]*?)<\/style>/,
};
const SCOPE_WRAPPER = /^\s*@scope\b[^{]*\{([\s\S]*)\}\s*$/;
const SESSION_ID = /^[0-9a-f]{8}$/;

function displayAttribute(syntax, value) {
  return syntax === 'jsx' ? `style={{ display: '${value}' }}` : `style="display: ${value}"`;
}

function styleTags(syntax) {
  if (syntax === 'jsx') return ['<style>{`', '`}</style>'];
  if (syntax === 'vue') return ['<component is="style">', '</component>'];
  if (syntax === 'astro') return ['<style is:inline>', '</style>'];
  return ['<style>', '</style>'];
}

export function optionShape(syntax, box) {
  const [openStyle, closeStyle] = styleTags(syntax);
  return { open: `<${box} data-live-option="N" ${displayAttribute(syntax, 'none')}>`, close: `</${box}>`, style: `${openStyle}@scope { ... }${closeStyle}` };
}

function backupPath(project, id) {
  return join(statePaths(project).originals, `${id}.json`);
}

export function readBackup(project, id) {
  return readJson(backupPath(project, id));
}

function requireBackup(project, id) {
  const backup = readBackup(project, id);
  if (!backup) throw new LiveError('not_wrapped', `Session ${id} has no wrapped element. Run wrap first.`, EXIT.source);
  return backup;
}

export function listBackups(project) {
  const dir = statePaths(project).originals;
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => SESSION_ID.test(name.replace(/\.json$/, ''))).map((name) => readJson(join(dir, name))).filter(Boolean);
}

function reindent(block, from, to, nl) {
  if (VERBATIM_CONTENT.test(block)) return block;
  const shift = (line) => (line.startsWith(from) ? to + line.slice(from.length) : to + line.trimStart());
  return block.split(/\r?\n/).map((line, i) => (i === 0 ? line : line.trim() ? shift(line) : '')).join(nl);
}

function settle(markup, indent, nl) {
  const lines = markup.split(/\r?\n/);
  const startsInline = lines[0].trim() !== '';
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  if (!lines.length) return '';
  const measured = lines.filter((line, i) => line.trim() && !(i === 0 && startsInline));
  const depth = measured.length ? Math.min(...measured.map((line) => /^[ \t]*/.exec(line)[0].length)) : 0;
  return lines.map((line, i) => (i === 0 ? line.trimStart() : line.trim() ? indent + line.slice(depth) : '')).join(nl);
}

function dedent(block) {
  return settle(block.replace(/[ \t]+$/gm, ''), '', '\n');
}

export function wrapElement(project, session, choice) {
  const { id, count, element } = session;
  const existing = readBackup(project, id);
  if (existing) {
    throw new LiveError('already_wrapped', `Session ${id} is already wrapped in ${existing.file}. Write the options into its slot, or run discard first.`, EXIT.source, { file: existing.file });
  }
  const target = locateElement(project, element, choice);
  const abs = join(project, target.file);
  const text = readFileSync(abs, 'utf8');
  const open = readOpenTag(text, target.start);
  if (UNWRAPPABLE_TAGS.has(element.tag) || UNWRAPPABLE_TAGS.has(open.name.toLowerCase())) {
    throw new LiveError('element_unwrappable', `<${element.tag}> cannot sit inside a wrapper element. Ask the person to pick the element that contains it.`, EXIT.source);
  }
  if (target.syntax === 'vue' && open.attrs.some((attr) => VUE_CHAIN_ATTRIBUTES.has(attr.name))) {
    throw new LiveError('element_in_vue_chain', `The element at ${target.file}:${target.line} carries v-if, v-else-if or v-else, and a wrapper would break that chain. Ask the person to pick the element that holds the whole chain.`, EXIT.source);
  }
  const box = PHRASING_TAGS.has(element.tag) ? 'span' : 'div';
  const nl = newlineOf(text);
  const unit = indentUnitOf(text);
  const lineStart = text.lastIndexOf('\n', target.start - 1) + 1;
  const indent = /^[ \t]*/.exec(text.slice(lineStart))[0];
  const inner = indent + unit;
  const deeper = inner + unit;
  const original = text.slice(target.start, target.end);
  const note = (body) => `${inner}${commentFor(target.syntax, body)}`;
  const scaffold = [
    `<${box} data-live-set="${id}" ${displayAttribute(target.syntax, 'contents')}>`,
    note(`live-set:begin ${id}`),
    `${inner}<${box} data-live-option="0" ${displayAttribute(target.syntax, 'contents')}>`,
    `${deeper}${reindent(original, indent, deeper, nl)}`,
    `${inner}</${box}>`,
    note(`live-set:slot ${id}: write options 1 to ${count} below`),
    note(`live-set:end ${id}`),
    `${indent}</${box}>`,
  ].join(nl);
  const next = text.slice(0, target.start) + scaffold + text.slice(target.end);
  writeJson(backupPath(project, id), { id, file: target.file, syntax: target.syntax, box, count, indent, unit, original, before: text, wrappedAt: new Date().toISOString() });
  writeFileSync(abs, next);
  const slotLine = lineAt(next, next.indexOf(`live-set:slot ${id}`));
  return { file: target.file, line: target.line, slotLine, syntax: target.syntax, optionIndent: inner, option: optionShape(target.syntax, box) };
}

function findSet(text, { id, box, syntax, file }) {
  const opener = new RegExp(`<${box}\\b[^>]*\\sdata-live-set="${id}"`).exec(text);
  if (!opener) return null;
  const damaged = (part) => new LiveError('set_damaged', `The ${part} of session ${id} is missing in ${file}. The saved original is in .interface/live/originals/${id}.json.`, EXIT.source);
  const open = readOpenTag(text, opener.index);
  if (!open) throw damaged('wrapper opening tag');
  const endMarker = commentFor(syntax, `live-set:end ${id}`);
  const endAt = text.indexOf(endMarker, open.end);
  if (endAt < 0) throw damaged('end marker');
  const closeTag = `</${box}>`;
  const closeAt = text.indexOf(closeTag, endAt + endMarker.length);
  if (closeAt < 0) throw damaged('wrapper closing tag');
  const slotAt = text.indexOf(`live-set:slot ${id}`, open.end);
  const pattern = new RegExp(`<${box}\\b[^>]*\\sdata-live-option="(\\d+)"`, 'g');
  pattern.lastIndex = open.end;
  const heads = [];
  for (let match = pattern.exec(text); match && match.index < endAt; match = pattern.exec(text)) heads.push(match);
  const stops = [...heads.map((match) => match.index), endAt, ...(slotAt > 0 && slotAt < endAt ? [slotAt] : [])].sort((a, b) => a - b);
  const options = new Map();
  const duplicates = [];
  for (const match of heads) {
    const head = readOpenTag(text, match.index);
    if (!head) throw damaged(`opening tag of option ${match[1]}`);
    const stop = stops.find((offset) => offset > match.index);
    const closeStart = text.lastIndexOf(closeTag, stop - closeTag.length);
    if (closeStart < head.end) throw damaged(`closing tag of option ${match[1]}`);
    const n = Number(match[1]);
    if (options.has(n)) duplicates.push(n);
    const knobs = head.attrs.find((attr) => attr.name === KNOB_ATTRIBUTE) ?? null;
    options.set(n, { openEnd: head.end, closeStart, knobs: knobs && { text: knobs.value ?? '', dynamic: knobs.dynamic } });
  }
  return { start: opener.index, end: closeAt + closeTag.length, options, duplicates };
}

function loadSet(project, backup) {
  const text = readFileSync(join(project, backup.file), 'utf8');
  return { text, set: findSet(text, backup) };
}

export function checkOptions(project, id) {
  const backup = requireBackup(project, id);
  const { text, set } = loadSet(project, backup);
  if (!set) throw new LiveError('set_missing', `${backup.file} no longer holds the wrapper of session ${id}.`, EXIT.source);
  const wanted = Array.from({ length: backup.count + 1 }, (_, i) => i);
  const missing = wanted.filter((n) => !set.options.has(n));
  const extra = [...set.options.keys()].filter((n) => n > backup.count);
  const empty = wanted.filter((n) => set.options.has(n) && !text.slice(set.options.get(n).openEnd, set.options.get(n).closeStart).trim());
  if (missing.length || extra.length || empty.length || set.duplicates.length) {
    const parts = [
      missing.length && `missing ${missing.join(', ')}`,
      extra.length && `beyond the count: ${extra.join(', ')}`,
      empty.length && `empty: ${empty.join(', ')}`,
      set.duplicates.length && `written twice: ${set.duplicates.join(', ')}`,
    ].filter(Boolean);
    throw new LiveError('options_incomplete', `Options in ${backup.file} do not match the request for ${backup.count} (${parts.join('; ')}). Fix them, then run ready again.`, EXIT.source, { missing, extra, empty, duplicates: set.duplicates });
  }
  const knobs = declaredKnobs(set, backup);
  return { file: backup.file, count: backup.count, ...(Object.keys(knobs).length ? { knobs } : {}) };
}

function controlsOf(option, n) {
  if (!option.knobs) return { controls: [], problems: [] };
  if (option.knobs.dynamic) return { controls: [], problems: [{ option: n, control: '*', reason: `write ${KNOB_ATTRIBUTE} as a plain quoted string, not an expression` }] };
  const parsed = parseKnobs(option.knobs.text);
  return { controls: parsed.controls, problems: parsed.problems.map((item) => ({ option: n, ...item })) };
}

function declaredKnobs(set, backup) {
  const knobs = {};
  const problems = [];
  for (let n = 1; n <= backup.count; n += 1) {
    const found = controlsOf(set.options.get(n), n);
    problems.push(...found.problems);
    if (found.controls.length) knobs[n] = found.controls;
  }
  if (problems.length) {
    const listed = problems.map((item) => `option ${item.option} ${item.control}: ${item.reason}`).join('; ');
    throw new LiveError('knobs_invalid', `Control declarations in ${backup.file} are invalid (${listed}). Fix them, then run ready again.`, EXIT.source, { problems });
  }
  return knobs;
}

function knobValuesFor(chosen, option, given, file) {
  const { controls, problems } = controlsOf(chosen, option);
  if (problems.length) throw new LiveError('knobs_invalid', `Option ${option} in ${file} declares invalid controls. Fix them, then accept again.`, EXIT.source, { problems });
  if (!controls.length) return { controls, values: {} };
  const resolved = resolveValues(controls, given ?? {});
  if (resolved.problems.length) {
    throw new LiveError('knob_value_invalid', `Control values for option ${option} do not fit its declarations.`, EXIT.usage, { problems: resolved.problems.map((item) => ({ option, ...item })) });
  }
  return { controls, values: resolved.values };
}

export function discardSet(project, id) {
  const backup = readBackup(project, id);
  if (!backup) return { id, restored: false, reason: 'not_wrapped' };
  const abs = join(project, backup.file);
  const { text, set } = loadSet(project, backup);
  if (!set) {
    if (text !== backup.before) {
      throw new LiveError('set_missing', `${backup.file} has no wrapper for session ${id} and differs from the saved copy. The saved original is in .interface/live/originals/${id}.json.`, EXIT.source);
    }
    rmSync(backupPath(project, id));
    return { id, file: backup.file, restored: true, verified: 'file' };
  }
  writeFileSync(abs, text.slice(0, set.start) + backup.original + text.slice(set.end));
  const written = readFileSync(abs, 'utf8');
  let verified = null;
  if (written === backup.before) verified = 'file';
  else if (written.slice(set.start, set.start + backup.original.length) === backup.original) verified = 'element';
  if (!verified) {
    throw new LiveError('restore_unverified', `The restored text in ${backup.file} does not match the saved original. Compare it with .interface/live/originals/${id}.json.`, EXIT.source);
  }
  rmSync(backupPath(project, id));
  return { id, file: backup.file, restored: true, verified, line: lineAt(written, set.start) };
}

function splitStyle(inner, syntax) {
  const pattern = syntax === 'jsx' ? STYLE_BLOCKS.jsx : syntax === 'vue' ? STYLE_BLOCKS.vue : STYLE_BLOCKS.markup;
  const match = pattern.exec(inner);
  return match ? { css: match[1], markup: inner.slice(match[0].length) } : { css: null, markup: inner };
}

function unscope(css) {
  const wrapped = SCOPE_WRAPPER.exec(css);
  const body = wrapped ? wrapped[1] : css;
  return { text: dedent(body), usesScope: /:scope\b/.test(body) };
}

function singleRoot(markup) {
  const masked = maskSource(markup, 'jsx').replace(/\{\s*\}/g, (blank) => ' '.repeat(blank.length));
  const trimmed = masked.trim();
  if (trimmed.startsWith('<>')) return trimmed.endsWith('</>');
  const open = readOpenTag(masked, masked.search(/\S/));
  if (!open) return false;
  const end = findElementEnd(masked, open, 'jsx');
  return end > 0 && !masked.slice(end).trim();
}

function styleElement(syntax, rules, indent, unit, nl) {
  const [open, close] = styleTags(syntax);
  const body = rules.split('\n').map((line) => (line ? indent + unit + line : '')).join(nl);
  return `${open}${nl}${body}${nl}${indent}${close}`;
}

function composeWithStyle({ syntax, indent, unit }, kept, rules, nl) {
  if (syntax !== 'jsx') {
    const style = styleElement(syntax, rules, indent, unit, nl);
    return { text: `${style}${nl}${indent}${kept}`, style };
  }
  const inner = indent + unit;
  const style = styleElement(syntax, rules, inner, unit, nl);
  return { text: `<>${nl}${inner}${style}${nl}${inner}${reindent(kept, indent, inner, nl)}${nl}${indent}</>`, style };
}

export function acceptOption(project, id, option, knobValues = {}) {
  const backup = requireBackup(project, id);
  const abs = join(project, backup.file);
  const { text, set } = loadSet(project, backup);
  if (!set) throw new LiveError('set_missing', `${backup.file} no longer holds the wrapper of session ${id}.`, EXIT.source);
  const chosen = set.options.get(option);
  if (!chosen || option < 1) throw new LiveError('option_missing', `Option ${option} is not in ${backup.file}.`, EXIT.source);
  const nl = newlineOf(text);
  const tuned = knobValuesFor(chosen, option, knobValues, backup.file);
  const split = splitStyle(text.slice(chosen.openEnd, chosen.closeStart), backup.syntax);
  const baking = tuned.controls.length > 0;
  const css = baking && split.css != null ? bakeCss(split.css, tuned.controls, tuned.values) : split.css;
  const markup = baking ? replaceVars(split.markup, tuned.controls, tuned.values) : split.markup;
  const kept = settle(markup, backup.indent, nl);
  if (!kept) throw new LiveError('option_empty', `Option ${option} in ${backup.file} holds no markup.`, EXIT.source);
  if (/data-live-(?:set|option)/.test(kept)) {
    throw new LiveError('option_nested', `Option ${option} contains another option or wrapper. Fix it, then accept again.`, EXIT.source);
  }
  if (backup.syntax === 'jsx' && !singleRoot(kept)) {
    throw new LiveError('option_not_single_root', `Option ${option} in ${backup.file} has more than one root element, and JSX needs one. Wrap them in one element or a fragment, then accept again.`, EXIT.source);
  }
  const rules = css == null ? null : unscope(css);
  const composed = rules ? composeWithStyle(backup, kept, rules.text, nl) : { text: kept, style: null };
  const next = text.slice(0, set.start) + composed.text + text.slice(set.end);
  writeFileSync(abs, next);
  rmSync(backupPath(project, id));
  const cleanup = [];
  let style = null;
  if (composed.style) {
    const startLine = lineAt(next, set.start + composed.text.indexOf(composed.style));
    style = { startLine, endLine: startLine + composed.style.split('\n').length - 1 };
    const fragment = backup.syntax === 'jsx' ? ' and the fragment around the element' : '';
    cleanup.push(`Move the CSS rules in ${backup.file} lines ${style.startLine}-${style.endLine} into the stylesheet this element uses, then delete that style element${fragment}. The rules are no longer scoped to the variant, so make sure their selectors match only this element.`);
    if (rules.usesScope) cleanup.push('The kept CSS uses :scope, which now means the document root. Rewrite those selectors to name the element.');
  }
  if (/<style\b|is="style"/.test(kept)) cleanup.push(`The kept markup in ${backup.file} still holds a style element. Move its rules into the stylesheet.`);
  const lines = { start: lineAt(next, set.start), end: lineAt(next, set.start + composed.text.length) };
  if (baking && knobLeftovers(composed.text)) {
    cleanup.push(`The kept option in ${backup.file} lines ${lines.start}-${lines.end} still names --knob- properties or data-knob- attributes the tool could not bake (inside :not(), :is(), nested rules or scripts). Replace each with the value in knobs.values.`);
  }
  const knobs = baking ? { values: tuned.values, baked: tuned.controls.map((control) => control.name) } : null;
  return { id, file: backup.file, option, lines, style, cleanup, knobs };
}

export function strayScaffolds(project) {
  const found = [];
  for (const file of listFiles(project, (rel) => SOURCE_EXTENSIONS.includes(extname(rel)))) {
    const text = readFileSync(join(project, file), 'utf8');
    for (const match of text.matchAll(/live-set:begin ([0-9a-f]{8})/g)) found.push({ file, id: match[1], line: lineAt(text, match.index) });
  }
  return found;
}

export function restoreFromScaffold(project, { file, id }) {
  const abs = join(project, file);
  const text = readFileSync(abs, 'utf8');
  const box = new RegExp(`<(div|span)\\b[^>]*\\sdata-live-set="${id}"`).exec(text)?.[1];
  const set = box && findSet(text, { id, box, syntax: syntaxOf(file), file });
  const original = set?.options.get(0);
  if (!original) throw new LiveError('set_damaged', `The scaffold of session ${id} in ${file} has no original to restore.`, EXIT.source);
  const lineStart = text.lastIndexOf('\n', set.start - 1) + 1;
  const indent = /^[ \t]*/.exec(text.slice(lineStart))[0];
  const restored = settle(text.slice(original.openEnd, original.closeStart), indent, newlineOf(text));
  writeFileSync(abs, text.slice(0, set.start) + restored + text.slice(set.end));
  return { id, file, restored: true, verified: null };
}
