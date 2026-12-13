import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const DESIGN_FILES = ['DESIGN.md', 'docs/DESIGN.md'];
export const SIDECAR_FILE = '.interface/design.json';
export const CREATE_SKILL = 'interface-init';
const MAX_FILE_BYTES = 512 * 1024;
const MAX_ITEMS = 200;
const MAX_TEXT = 400;
const KEY_LINE = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s:#'"][^:#]*?)\s*:(?:\s+(.*))?$/;
const LIST_LINE = /^-(?:\s+(.*))?$/;
const PLAIN_NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const ESCAPES = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', '/': '/', 0: '\0' };
const REFERENCE = /^\{([a-z0-9_.-]+)\}$/i;

class YamlProblem extends Error {
  constructor(line, message) {
    super(message);
    this.line = line;
  }
}

function stripComment(text) {
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (quote === '"' && c === '\\') i += 1;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      if (i === 0 || /[\s:\-[,{]/.test(text[i - 1])) quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(text[i - 1]))) {
      return text.slice(0, i).trimEnd();
    }
  }
  return text.trimEnd();
}

function toLines(text, firstLine) {
  return text.split(/\r?\n/).map((raw, i) => {
    const number = firstLine + i;
    const indent = /^[ \t]*/.exec(raw)[0];
    const content = stripComment(raw.slice(indent.length));
    return { number, indent: indent.length, tab: indent.includes('\t'), content };
  }).filter((line) => line.content);
}

function doubleQuoted(text, line) {
  let out = '';
  for (let i = 1; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"') {
      if (text.slice(i + 1).trim()) throw new YamlProblem(line, 'text follows a closing quote');
      return out;
    }
    if (c !== '\\') {
      out += c;
      continue;
    }
    const next = text[i + 1];
    if (next === 'u' && /^[0-9a-f]{4}$/i.test(text.slice(i + 2, i + 6))) {
      out += String.fromCharCode(Number.parseInt(text.slice(i + 2, i + 6), 16));
      i += 5;
    } else if (Object.hasOwn(ESCAPES, next)) {
      out += ESCAPES[next];
      i += 1;
    } else {
      throw new YamlProblem(line, `unknown escape \\${next ?? ''}`);
    }
  }
  throw new YamlProblem(line, 'a double-quoted string is not closed');
}

function singleQuoted(text, line) {
  let out = '';
  for (let i = 1; i < text.length; i += 1) {
    if (text[i] !== "'") {
      out += text[i];
      continue;
    }
    if (text[i + 1] === "'") {
      out += "'";
      i += 1;
      continue;
    }
    if (text.slice(i + 1).trim()) throw new YamlProblem(line, 'text follows a closing quote');
    return out;
  }
  throw new YamlProblem(line, 'a single-quoted string is not closed');
}

function flowList(text, line) {
  const inner = text.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let from = 0;
  let quote = null;
  for (let i = 0; i <= inner.length; i += 1) {
    const c = inner[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '{') throw new YamlProblem(line, 'nested flow collections are not supported');
    else if (c === ',' || i === inner.length) {
      items.push(scalar(inner.slice(from, i).trim(), line));
      from = i + 1;
    }
  }
  return items;
}

function scalar(text, line) {
  if (text.startsWith('"')) return doubleQuoted(text, line);
  if (text.startsWith("'")) return singleQuoted(text, line);
  if (text.startsWith('[')) {
    if (!text.endsWith(']')) throw new YamlProblem(line, 'a flow list is not closed');
    return flowList(text, line);
  }
  if (text.startsWith('{')) throw new YamlProblem(line, 'flow maps are not supported');
  if (/^[|>]/.test(text)) throw new YamlProblem(line, 'block scalars are not supported');
  if (/^[&*!]/.test(text)) throw new YamlProblem(line, 'anchors, aliases and tags are not supported');
  if (text === 'true' || text === 'false') return text === 'true';
  if (text === 'null' || text === '~') return null;
  if (PLAIN_NUMBER.test(text)) return Number(text);
  return text;
}

function keyOf(raw, line) {
  if (raw.startsWith('"')) return doubleQuoted(raw, line);
  if (raw.startsWith("'")) return singleQuoted(raw, line);
  return raw.trim();
}

function skipBlock(lines, at, indent) {
  let i = at;
  while (i < lines.length && lines[i].indent > indent) i += 1;
  return i;
}

function parseBlock(lines, at, indent, path, problems) {
  const first = lines[at];
  if (LIST_LINE.test(first.content)) return parseList(lines, at, indent, path, problems);
  return parseMap(lines, at, indent, path, problems);
}

function parseList(lines, at, indent, path, problems) {
  const items = [];
  let i = at;
  while (i < lines.length && lines[i].indent === indent && LIST_LINE.test(lines[i].content)) {
    const line = lines[i];
    const value = LIST_LINE.exec(line.content)[1] ?? '';
    const where = `${path}[${items.length}]`;
    try {
      if (!value || KEY_LINE.test(value) && !/^["'[]/.test(value)) throw new YamlProblem(line.number, 'only lists of plain values are supported');
      items.push(scalar(value, line.number));
    } catch (error) {
      if (!(error instanceof YamlProblem)) throw error;
      problems.push({ key: where, line: error.line, message: error.message });
    }
    i = skipBlock(lines, i + 1, indent);
  }
  return { value: items, next: i };
}

function parseMap(lines, at, indent, path, problems) {
  const map = {};
  let i = at;
  while (i < lines.length && lines[i].indent >= indent) {
    const line = lines[i];
    if (line.indent > indent) {
      problems.push({ key: path || '(top)', line: line.number, message: 'the line is indented more than the key above it allows' });
      i = skipBlock(lines, i, indent);
      continue;
    }
    const match = KEY_LINE.exec(line.content);
    if (!match || line.tab) {
      const reason = line.tab ? 'tabs are not allowed in indentation' : 'the line is not a key: value pair';
      problems.push({ key: path ? `${path}.?` : '(top)', line: line.number, message: reason });
      i = skipBlock(lines, i + 1, indent);
      continue;
    }
    let key;
    try {
      key = keyOf(match[1], line.number);
    } catch (error) {
      problems.push({ key: path || '(top)', line: error.line, message: error.message });
      i = skipBlock(lines, i + 1, indent);
      continue;
    }
    const where = path ? `${path}.${key}` : key;
    const rest = match[2]?.trim() ?? '';
    i += 1;
    if (rest) {
      try {
        map[key] = scalar(rest, line.number);
      } catch (error) {
        if (!(error instanceof YamlProblem)) throw error;
        problems.push({ key: where, line: error.line, message: error.message });
      }
      if (i < lines.length && lines[i].indent > indent) {
        problems.push({ key: where, line: lines[i].number, message: 'a key with a value cannot also hold a nested block' });
        i = skipBlock(lines, i, indent);
      }
      continue;
    }
    const childIndent = i < lines.length ? lines[i].indent : -1;
    if (childIndent <= indent) {
      map[key] = null;
      continue;
    }
    const child = parseBlock(lines, i, childIndent, where, problems);
    map[key] = child.value;
    i = child.next;
  }
  return { value: map, next: i };
}

export function parseYamlSubset(text, firstLine = 1) {
  const problems = [];
  const lines = toLines(text, firstLine);
  if (!lines.length) return { value: {}, problems };
  const base = lines[0].indent;
  const parsed = parseBlock(lines, 0, base, '', problems);
  if (parsed.next < lines.length) problems.push({ key: '(top)', line: lines[parsed.next].number, message: 'the line is indented less than the first key' });
  return { value: parsed.value, problems };
}

export function frontmatterOf(text) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  return match ? { body: match[1], firstLine: 2 } : null;
}

function short(value) {
  if (value === null || value === undefined) return null;
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.slice(0, MAX_TEXT);
}

function entries(map) {
  return map && typeof map === 'object' && !Array.isArray(map) ? Object.entries(map).slice(0, MAX_ITEMS) : [];
}

function lookup(tree, path) {
  return path.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), tree);
}

function resolveReference(tree, value, depth = 0) {
  const match = typeof value === 'string' ? REFERENCE.exec(value.trim()) : null;
  if (!match || depth > 5) return value;
  const target = lookup(tree, match[1]);
  return typeof target === 'string' || typeof target === 'number' ? resolveReference(tree, target, depth + 1) : value;
}

function readJsonSafe(path, problems) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problems.push({ key: SIDECAR_FILE, line: null, message: `not valid JSON (${error.message.slice(0, 120)})` });
    return null;
  }
}

function readCapped(path, label, problems) {
  if (statSync(path).size > MAX_FILE_BYTES) {
    problems.push({ key: label, line: null, message: `larger than ${MAX_FILE_BYTES / 1024} KB, not read` });
    return null;
  }
  return readFileSync(path, 'utf8');
}

function scaleOf(tree, section) {
  return entries(tree[section]).map(([name, value]) => ({ name, value: short(value), resolved: short(resolveReference(tree, value)) }));
}

function typeRoles(tree, meta) {
  return entries(tree.typography).map(([name, role]) => {
    const props = role && typeof role === 'object' ? role : {};
    const extra = meta?.[name] ?? {};
    const pick = (key) => short(resolveReference(tree, props[key]));
    return {
      name,
      displayName: short(extra.displayName),
      purpose: short(extra.purpose),
      fontFamily: pick('fontFamily'), fontSize: pick('fontSize'), fontWeight: pick('fontWeight'), lineHeight: pick('lineHeight'), letterSpacing: pick('letterSpacing'),
    };
  });
}

function componentList(tree, sidecar) {
  const described = Array.isArray(sidecar?.components) ? sidecar.components.slice(0, MAX_ITEMS) : [];
  const fromMd = entries(tree.components).map(([name, props]) => {
    const match = described.find((item) => item?.refersTo === name);
    const summary = entries(props).map(([key, value]) => `${key} ${short(value)}`).join(', ');
    return { name, title: short(match?.name), description: short(match?.description ?? (summary || null)) };
  });
  const named = new Set(fromMd.map((item) => item.name));
  const extra = described.filter((item) => item && typeof item.name === 'string' && !named.has(item.refersTo))
    .map((item) => ({ name: short(item.name), title: null, description: short(item.description) }));
  return [...fromMd, ...extra].slice(0, MAX_ITEMS);
}

function colorList(tree, meta) {
  return scaleOf(tree, 'colors').map((color) => ({ ...color, displayName: short(meta?.[color.name]?.displayName) }));
}

export function loadDesign(project) {
  const problems = [];
  const mdFile = DESIGN_FILES.find((file) => existsSync(join(project, file))) ?? null;
  const sidecarPath = join(project, SIDECAR_FILE);
  const sidecar = existsSync(sidecarPath) ? readJsonSafe(sidecarPath, problems) : null;
  if (!mdFile && !existsSync(sidecarPath)) {
    return { present: false, sources: { design: null, sidecar: null }, createWith: CREATE_SKILL, colors: [], typography: [], spacing: [], rounded: [], components: [], problems };
  }
  let tree = {};
  if (mdFile) {
    const text = readCapped(join(project, mdFile), mdFile, problems);
    const front = text === null ? null : frontmatterOf(text);
    if (text !== null && !front) problems.push({ key: mdFile, line: 1, message: 'no frontmatter block between --- lines' });
    if (front) {
      const parsed = parseYamlSubset(front.body, front.firstLine);
      tree = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value) ? parsed.value : {};
      problems.push(...parsed.problems);
    }
  }
  const extensions = sidecar?.extensions ?? {};
  return {
    present: true,
    sources: { design: mdFile, sidecar: sidecar ? SIDECAR_FILE : null },
    createWith: CREATE_SKILL,
    name: short(tree.name ?? sidecar?.title),
    colors: colorList(tree, extensions.colorMeta),
    typography: typeRoles(tree, extensions.typographyMeta),
    spacing: scaleOf(tree, 'spacing'),
    rounded: scaleOf(tree, 'rounded'),
    components: componentList(tree, sidecar),
    problems: problems.slice(0, MAX_ITEMS),
  };
}
