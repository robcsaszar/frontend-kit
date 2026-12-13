const MARKUP_EXTENSIONS = new Set(['html', 'htm', 'vue', 'svelte', 'astro']);
const STYLE_EXTENSIONS = new Set(['css', 'scss', 'less']);
const SCRIPT_EXTENSIONS = new Set(['js', 'ts', 'jsx', 'tsx']);
const STYLE_TAG_PATTERN = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
const STYLED_TEMPLATE_PATTERN = /\b(?:css|keyframes|createGlobalStyle|injectGlobal|styled(?:\.[A-Za-z][\w]*|\([^()]*\))(?:\.attrs\((?:[^()]|\([^()]*\))*\))?)\s*`/g;
const DECLARATION_PATTERN = /^\s*(--[\w-]+|[$@]?[\w-]+|\*[\w-]+)\s*:\s*([\s\S]*?)\s*$/;
const TIME_PATTERN = /^(-?\d*\.?\d+)(ms|s)$/i;
const LENGTH_PATTERN = /^(-?\d*\.?\d+)(px|rem|em)$/i;
const PIXELS_PER_REM = 16;

export const blankKeepingNewlines = (text) => text.replace(/[^\n]/g, ' ');

function replaceRange(text, start, replacement) {
  return text.slice(0, start) + replacement + text.slice(start + replacement.length);
}

export function stripBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, blankKeepingNewlines);
}

export function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, blankKeepingNewlines);
}

function stripLineComments(text) {
  return text.replace(/(^|[\s;{}])\/\/[^\n]*/g, (match, lead) => lead + blankKeepingNewlines(match.slice(lead.length)));
}

function cleanStyleRegion(source, allowLineComments) {
  const withoutBlock = stripBlockComments(source);
  return allowLineComments ? stripLineComments(withoutBlock) : withoutBlock;
}

function findTemplateEnd(text, start) {
  let index = start;
  while (index < text.length) {
    const char = text[index];
    if (char === '\\') index += 2;
    else if (char === '`') return index;
    else if (char === '$' && text[index + 1] === '{') index = skipInterpolation(text, index + 2);
    else index += 1;
  }
  return -1;
}

function skipInterpolation(text, start) {
  let depth = 1;
  let index = start;
  while (index < text.length && depth > 0) {
    if (text[index] === '{') depth += 1;
    else if (text[index] === '}') depth -= 1;
    index += 1;
  }
  return index;
}

function blankInterpolations(source) {
  let result = '';
  let index = 0;
  while (index < source.length) {
    if (source[index] === '$' && source[index + 1] === '{') {
      const end = skipInterpolation(source, index + 2);
      result += blankKeepingNewlines(source.slice(index, end));
      index = end;
    } else {
      result += source[index];
      index += 1;
    }
  }
  return result;
}

export function buildStyleView(text, extension) {
  let view = blankKeepingNewlines(text);
  if (STYLE_EXTENSIONS.has(extension)) {
    return replaceRange(view, 0, cleanStyleRegion(text, extension !== 'css'));
  }
  if (MARKUP_EXTENSIONS.has(extension)) {
    for (const match of text.matchAll(STYLE_TAG_PATTERN)) {
      const start = match.index + match[0].indexOf(match[2], match[1].length);
      const preprocessed = /lang\s*=\s*["']?(?:scss|sass|less)/i.test(match[1]);
      view = replaceRange(view, start, cleanStyleRegion(match[2], preprocessed));
    }
  }
  if (SCRIPT_EXTENSIONS.has(extension)) {
    for (const match of text.matchAll(STYLED_TEMPLATE_PATTERN)) {
      const start = match.index + match[0].length;
      const end = findTemplateEnd(text, start);
      if (end === -1) continue;
      view = replaceRange(view, start, cleanStyleRegion(blankInterpolations(text.slice(start, end)), false));
    }
  }
  return view;
}

export function parseStyles(view) {
  const root = { prelude: '', index: 0, parent: null, decls: [] };
  const blocks = [];
  const decls = [];
  let current = root;
  let segmentStart = 0;
  let parenDepth = 0;

  const addDeclaration = (from, to) => {
    const segment = view.slice(from, to);
    const match = DECLARATION_PATTERN.exec(segment);
    if (!match) return;
    const value = match[2].replace(/\s*!important\s*$/i, '').trim();
    const prop = match[1].startsWith('--') ? match[1] : match[1].toLowerCase();
    const declaration = { prop, value, index: from + segment.indexOf(match[1]), block: current };
    current.decls.push(declaration);
    decls.push(declaration);
  };

  let index = 0;
  while (index < view.length) {
    const char = view[index];
    if (char === '"' || char === "'") {
      index = skipString(view, index);
      continue;
    }
    if (char === '#' && view[index + 1] === '{') {
      index = skipInterpolation(view, index + 2);
      continue;
    }
    if (char === '(') parenDepth += 1;
    else if (char === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (char === '{' && parenDepth === 0) {
      const raw = view.slice(segmentStart, index);
      const block = { prelude: raw.trim(), index: segmentStart + (raw.length - raw.trimStart().length), parent: current, decls: [] };
      blocks.push(block);
      current = block;
      segmentStart = index + 1;
    } else if (char === ';' && parenDepth === 0) {
      addDeclaration(segmentStart, index);
      segmentStart = index + 1;
    } else if (char === '}' && parenDepth === 0) {
      addDeclaration(segmentStart, index);
      current = current.parent || root;
      segmentStart = index + 1;
    }
    index += 1;
  }
  addDeclaration(segmentStart, view.length);
  return { blocks, decls };
}

function skipString(text, start) {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length && text[index] !== quote && text[index] !== '\n') {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

export function splitTop(value, separator) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (char === separator && depth === 0) {
      parts.push(value.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

export function tokens(value) {
  const result = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    if (/\s/.test(char) && depth === 0) {
      if (current) result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) result.push(current);
  return result;
}

export function parseTimeMs(token) {
  const match = TIME_PATTERN.exec(token);
  if (!match) return null;
  return match[2].toLowerCase() === 's' ? parseFloat(match[1]) * 1000 : parseFloat(match[1]);
}

export function parseLengthPx(token) {
  if (/^0(?:px|rem|em)?$/i.test(token)) return { px: 0, relativeToParent: false };
  const match = LENGTH_PATTERN.exec(token);
  if (!match) return null;
  const unit = match[2].toLowerCase();
  const amount = parseFloat(match[1]);
  return { px: unit === 'px' ? amount : amount * PIXELS_PER_REM, relativeToParent: unit === 'em' };
}

export function ancestors(block) {
  const chain = [];
  for (let parent = block.parent; parent; parent = parent.parent) chain.push(parent);
  return chain;
}

export function isInsideKeyframes(block) {
  return [block, ...ancestors(block)].some((candidate) => /^@(?:-[a-z]+-)?keyframes\b/i.test(candidate.prelude));
}

export function lastDeclaration(block, ...props) {
  return [...block.decls].reverse().find((declaration) => props.includes(declaration.prop));
}

export function createLineMap(text) {
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) if (text[index] === '\n') starts.push(index + 1);
  const lines = text.split('\n');
  const lineOf = (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  return { lineOf, lines };
}
