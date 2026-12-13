import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { EXIT, LiveError, gitIgnored, hasGeneratedHeader, lineAt, listFiles, safeRelative } from './project.mjs';

export const SOURCE_EXTENSIONS = ['.html', '.htm', '.svelte', '.vue', '.astro', '.jsx', '.tsx'];
const SYNTAX_BY_EXTENSION = {
  '.html': 'html', '.htm': 'html', '.svelte': 'svelte', '.vue': 'vue', '.astro': 'astro',
  '.jsx': 'jsx', '.tsx': 'jsx', '.js': 'jsx', '.mjs': 'jsx', '.ts': 'jsx',
};
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const FRAMEWORK_CLASS = /^(?:svelte|astro)-[a-z0-9]+$/i;
const TAG_NAME = /[A-Za-z][\w.:-]*/y;
const ATTRIBUTE_NAME = /[^\s=/>{"']+/y;
const UNQUOTED_VALUE = /[^\s>]+/y;
const COMPARED_WORDS = 30;
const SCORE_TIE = 0.15;
const REPORTED_CANDIDATES = 12;
const PREVIEW_LENGTH = 120;

export function syntaxOf(file) {
  return SYNTAX_BY_EXTENSION[extname(file)] ?? null;
}

export function commentFor(syntax, text) {
  return syntax === 'jsx' ? `{/* ${text} */}` : `<!-- ${text} -->`;
}

export function maskSource(text, syntax) {
  const chars = text.split('');
  const blank = (from, to) => {
    for (let i = from; i < to; i += 1) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  };
  const blankEach = (pattern) => {
    for (const match of text.matchAll(pattern)) blank(match.index, match.index + match[0].length);
  };
  const blankInside = (pattern) => {
    for (const match of text.matchAll(pattern)) blank(match.index + match[1].length, match.index + match[0].length - match[3].length);
  };
  blankEach(/<!--[\s\S]*?-->/g);
  if (syntax === 'jsx') {
    blankEach(/\/\*[\s\S]*?\*\//g);
    blankEach(/^[ \t]*\/\/.*$/gm);
  } else {
    blankInside(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi);
    blankInside(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi);
    if (syntax === 'astro') {
      const frontmatter = /^---\r?\n[\s\S]*?\r?\n---/.exec(text);
      if (frontmatter) blank(0, frontmatter[0].length);
    }
  }
  return chars.join('');
}

function skipString(src, at) {
  const quote = src[at];
  for (let i = at + 1; i < src.length; i += 1) {
    if (src[i] === '\\') { i += 1; continue; }
    if (src[i] === quote) return i;
    if (quote === '`' && src[i] === '$' && src[i + 1] === '{') {
      const close = skipBraces(src, i + 1);
      if (close < 0) return -1;
      i = close - 1;
    }
  }
  return -1;
}

export function skipBraces(src, at) {
  let depth = 0;
  for (let i = at; i < src.length; i += 1) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      i = skipString(src, i);
      if (i < 0) return -1;
    } else if (c === '{') {
      depth += 1;
    } else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function readValue(src, at) {
  const c = src[at];
  if (c === '"' || c === "'") {
    const close = src.indexOf(c, at + 1);
    return close < 0 ? null : { value: src.slice(at + 1, close), dynamic: false, next: close + 1 };
  }
  if (c === '{') {
    const close = skipBraces(src, at);
    return close < 0 ? null : { value: src.slice(at, close), dynamic: true, next: close };
  }
  UNQUOTED_VALUE.lastIndex = at;
  const match = UNQUOTED_VALUE.exec(src);
  if (!match) return null;
  const value = match[0].endsWith('/') && src[at + match[0].length] === '>' ? match[0].slice(0, -1) : match[0];
  return { value, dynamic: false, next: at + value.length };
}

export function readOpenTag(src, start) {
  if (src[start] !== '<') return null;
  TAG_NAME.lastIndex = start + 1;
  const name = TAG_NAME.exec(src);
  if (!name) return null;
  const attrs = [];
  let i = TAG_NAME.lastIndex;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (c === '>') return { name: name[0], start, end: i + 1, attrs, selfClosing: false };
    if (c === '/') {
      if (src[i + 1] === '>') return { name: name[0], start, end: i + 2, attrs, selfClosing: true };
      i += 1;
      continue;
    }
    if (c === '{') {
      const close = skipBraces(src, i);
      if (close < 0) return null;
      attrs.push({ name: '', value: src.slice(i, close), dynamic: true });
      i = close;
      continue;
    }
    ATTRIBUTE_NAME.lastIndex = i;
    const attribute = ATTRIBUTE_NAME.exec(src);
    if (!attribute) return null;
    i = ATTRIBUTE_NAME.lastIndex;
    while (/[ \t]/.test(src[i])) i += 1;
    if (src[i] !== '=') {
      attrs.push({ name: attribute[0], value: null, dynamic: false });
      continue;
    }
    i += 1;
    while (/\s/.test(src[i])) i += 1;
    const read = readValue(src, i);
    if (!read) return null;
    attrs.push({ name: attribute[0], value: read.value, dynamic: read.dynamic });
    i = read.next;
  }
  return null;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findElementEnd(masked, open, syntax) {
  if (open.selfClosing) return open.end;
  if (syntax !== 'jsx' && VOID_TAGS.has(open.name.toLowerCase())) return open.end;
  const flags = syntax === 'jsx' ? 'g' : 'gi';
  const pattern = new RegExp(`<(/?)${escapeRegExp(open.name)}(?=[\\s/>])`, flags);
  pattern.lastIndex = open.end;
  let depth = 1;
  for (let match = pattern.exec(masked); match; match = pattern.exec(masked)) {
    if (match[1]) {
      depth -= 1;
      if (depth === 0) return masked.indexOf('>', match.index) < 0 ? -1 : masked.indexOf('>', match.index) + 1;
      continue;
    }
    const nested = readOpenTag(masked, match.index);
    if (!nested) continue;
    if (!nested.selfClosing) depth += 1;
    pattern.lastIndex = nested.end;
  }
  return -1;
}

function literalTokens(expression) {
  const tokens = [];
  for (const match of expression.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)) tokens.push(...match[2].split(/\s+/));
  for (const match of expression.matchAll(/([A-Za-z_][\w-]*)\s*:/g)) tokens.push(match[1]);
  return tokens.filter((token) => token && !token.includes('$'));
}

function classesOf(attrs) {
  const fixed = new Set();
  const loose = new Set();
  for (const { name, value, dynamic } of attrs) {
    if (value == null) continue;
    if (name === 'class' || name === 'className') {
      if (dynamic) {
        literalTokens(value).forEach((token) => loose.add(token));
        continue;
      }
      const plain = value.replace(/\{[^}]*\}/g, (expression) => {
        literalTokens(expression).forEach((token) => loose.add(token));
        return ' ';
      });
      plain.split(/\s+/).filter(Boolean).forEach((token) => fixed.add(token));
    } else if (name.startsWith('class:')) {
      loose.add(name.slice(6));
    } else if ([':class', 'v-bind:class', 'class:list'].includes(name)) {
      literalTokens(value).forEach((token) => loose.add(token));
    }
  }
  return { fixed, loose };
}

function staticAttribute(attrs, name) {
  const found = attrs.find((attr) => attr.name === name);
  if (!found || found.dynamic || found.value == null || found.value.includes('{')) return null;
  return found.value;
}

function decodeEntities(text) {
  return text.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function staticText(fragment) {
  let out = '';
  for (let i = 0; i < fragment.length; i += 1) {
    const c = fragment[i];
    if (c === '{') {
      const close = skipBraces(fragment, i);
      if (close < 0) break;
      out += ' ';
      i = close - 1;
    } else if (c === '<') {
      const tag = readOpenTag(fragment, i);
      const close = tag ? tag.end : fragment.indexOf('>', i) + 1;
      if (close <= 0) break;
      out += ' ';
      i = close - 1;
    } else {
      out += c;
    }
  }
  return decodeEntities(out);
}

function words(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [];
}

function textScore(sourceText, domWords) {
  const sourceWords = words(sourceText).slice(0, COMPARED_WORDS);
  if (!sourceWords.length || !domWords.size) return null;
  return sourceWords.filter((word) => domWords.has(word)).length / sourceWords.length;
}

function attributeScore(attrs, domAttrs) {
  let compared = 0;
  let matched = 0;
  for (const [name, value] of Object.entries(domAttrs ?? {})) {
    const source = staticAttribute(attrs, name);
    if (source == null) continue;
    compared += 1;
    if (source === value) matched += 1;
  }
  return compared ? matched / compared : null;
}

function insideRanges(offset, ranges) {
  return ranges.some(([from, to]) => offset > from && offset < to);
}

function liveSetRanges(text, masked, syntax) {
  const ranges = [];
  for (const match of text.matchAll(/<(div|span)\b[^>]*\sdata-live-set="[0-9a-f]{8}"/g)) {
    const open = readOpenTag(masked, match.index);
    const end = open ? findElementEnd(masked, open, syntax) : -1;
    if (end > 0) ranges.push([match.index, end]);
  }
  return ranges;
}

export function candidatesInFile(text, file, element) {
  const syntax = syntaxOf(file);
  const masked = maskSource(text, syntax);
  const domClasses = new Set(element.classes.filter((name) => !FRAMEWORK_CLASS.test(name)));
  const domWords = new Set(words(element.text ?? ''));
  const skipped = liveSetRanges(text, masked, syntax);
  const found = [];
  for (const match of masked.matchAll(/<[A-Za-z]/g)) {
    if (insideRanges(match.index, skipped)) continue;
    const open = readOpenTag(masked, match.index);
    if (!open) continue;
    const isComponent = /^[A-Z]/.test(open.name) || open.name.includes('.');
    if (!isComponent && open.name.toLowerCase() !== element.tag) continue;
    const sourceId = staticAttribute(open.attrs, 'id');
    const idHit = Boolean(element.id) && sourceId === element.id;
    if (element.id && sourceId != null && sourceId !== element.id) continue;
    const { fixed, loose } = classesOf(open.attrs);
    if ([...fixed].some((name) => !domClasses.has(name))) continue;
    const classHits = [...fixed, ...loose].filter((name) => domClasses.has(name)).length;
    if (isComponent && !(idHit || (fixed.size && classHits === fixed.size))) continue;
    if (!domClasses.size && fixed.size) continue;
    const end = findElementEnd(masked, open, syntax);
    if (end < 0) continue;
    const preview = text.slice(open.start, open.end).replace(/\s+/g, ' ').slice(0, PREVIEW_LENGTH);
    const scores = { text: textScore(staticText(masked.slice(open.end, end)), domWords), attrs: attributeScore(open.attrs, element.attrs) };
    found.push({ file, syntax, tag: open.name, start: open.start, end, line: lineAt(text, open.start), idHit, classHits, ...scores, preview });
  }
  if (domClasses.size && found.some((candidate) => candidate.classHits > 0)) {
    return found.filter((candidate) => candidate.classHits > 0 || candidate.idHit);
  }
  return found;
}

function keepBest(pool, score) {
  const best = Math.max(...pool.map(score));
  return pool.filter((candidate) => score(candidate) === best);
}

function keepNear(pool, score) {
  const values = pool.map((candidate) => score(candidate) ?? 0);
  const best = Math.max(...values);
  if (!(best > 0)) return pool;
  return pool.filter((_, i) => values[i] >= best - SCORE_TIE);
}

export function narrow(candidates) {
  let pool = keepBest(candidates, (c) => (c.idHit ? 1 : 0));
  pool = keepBest(pool, (c) => c.classHits);
  pool = keepNear(pool, (c) => c.text);
  pool = keepNear(pool, (c) => c.attrs);
  return pool;
}

function refuseGenerated(project, file, text) {
  if (gitIgnored(project, [file]).has(file) || hasGeneratedHeader(text)) {
    throw new LiveError('file_generated', `${file} is generated or git-ignored. Edit the file it is generated from, then run wrap with --file pointing at that file.`, EXIT.source, { file });
  }
}

function mentionsElement(text, element) {
  if (element.id && text.includes(element.id)) return true;
  if (element.classes.some((name) => text.includes(name))) return true;
  return text.includes(`<${element.tag}`);
}

export function locateElement(project, element, choice = {}) {
  let files;
  if (choice.file) {
    const file = safeRelative(project, choice.file);
    if (!existsSync(join(project, file))) throw new LiveError('file_not_found', `${file} does not exist.`, EXIT.usage);
    if (!syntaxOf(file)) throw new LiveError('file_unsupported', `${file} is not a markup or component file this tool can edit.`, EXIT.source);
    refuseGenerated(project, file, readFileSync(join(project, file), 'utf8'));
    files = [file];
  } else {
    files = listFiles(project, (rel) => SOURCE_EXTENSIONS.includes(extname(rel)));
  }
  const ignored = gitIgnored(project, files);
  const generated = [];
  const candidates = [];
  for (const file of files) {
    const text = readFileSync(join(project, file), 'utf8');
    if (!choice.line && !mentionsElement(text, element)) continue;
    const found = choice.line ? lineCandidates(text, file, element, choice.line) : candidatesInFile(text, file, element);
    if (!found.length) continue;
    if (ignored.has(file) || hasGeneratedHeader(text)) generated.push(file);
    else candidates.push(...found);
  }
  if (!candidates.length) {
    if (generated.length) {
      throw new LiveError('only_in_generated', `The element appears only in generated or git-ignored files: ${generated.join(', ')}. Find the file they are built from and run wrap with --file and --line.`, EXIT.source, { files: generated });
    }
    const where = choice.line ? ` at ${choice.file}:${choice.line}` : '';
    throw new LiveError('element_not_found', `No opening tag${where} matches <${element.tag}>. Run wrap with --file and --line to point at it.`, EXIT.source);
  }
  const pool = narrow(candidates);
  if (pool.length > 1) {
    const listed = pool.slice(0, REPORTED_CANDIDATES).map(({ file, line, preview }) => ({ file, line, opening: preview }));
    throw new LiveError('element_ambiguous', `${pool.length} places in source match the picked element. Choose one and run wrap again with --file and --line.`, EXIT.source, { total: pool.length, candidates: listed });
  }
  return pool[0];
}

function lineCandidates(text, file, element, line) {
  const scored = candidatesInFile(text, file, element).filter((candidate) => candidate.line === line);
  if (scored.length) return scored.slice(0, 1);
  const syntax = syntaxOf(file);
  const masked = maskSource(text, syntax);
  for (const match of masked.matchAll(/<[A-Za-z]/g)) {
    if (lineAt(text, match.index) !== line) continue;
    const open = readOpenTag(masked, match.index);
    const end = open ? findElementEnd(masked, open, syntax) : -1;
    if (end > 0) return [{ file, syntax, tag: open.name, start: open.start, end, line, idHit: false, classHits: 0, text: null, attrs: null, preview: '' }];
  }
  return [];
}
