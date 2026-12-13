const CLICK_ATTRIBUTES = ['onclick', '@click', 'on:click', 'v-on:click', '(click)'];
const NON_TEXT_INPUT_TYPES = new Set(['hidden', 'checkbox', 'radio', 'submit', 'button', 'image', 'file', 'reset', 'range', 'color']);
const MIN_ZOOM_MAXIMUM_SCALE = 2;
const TAG_START = /<(img|input|textarea|div|span|meta)(?=[\s/>])/g;
const GRADIENT_CLASS = /(?:^|[\s"'`])(?:bg-gradient-|bg-linear-|bg-radial-|bg-conic-)/;
const CLIP_TEXT_CLASS_ATTRIBUTE = /class(?:Name)?\s*=\s*(["'`{])((?:(?!\1)[^])*?\bbg-clip-text\b(?:(?!\1)[^])*)/g;

const at = (index, message, confidence = 'certain') => ({ index, message, confidence });

function readTag(text, start) {
  let index = start + 1;
  let braceDepth = 0;
  let quote = '';
  while (index < text.length) {
    const char = text[index];
    if (quote) {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '{') {
      braceDepth += 1;
    } else if (char === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
    } else if (char === '>' && braceDepth === 0) {
      return text.slice(start, index + 1);
    }
    index += 1;
  }
  return null;
}

function findTags(text, names) {
  const tags = [];
  for (const match of text.matchAll(TAG_START)) {
    if (!names.includes(match[1])) continue;
    const raw = readTag(text, match.index);
    if (raw) tags.push({ name: match[1], raw, index: match.index });
  }
  return tags;
}

const escapePattern = (name) => name.replace(/[.*+?^${}()|[\]\\@:]/g, '\\$&');

function hasAttribute(raw, names) {
  const alternatives = names.map(escapePattern).join('|');
  return new RegExp(`[\\s"'}/:](?:${alternatives})(?=[\\s=>/]|$)`, 'i').test(raw);
}

const hasSpread = (raw) => /\{\s*\.\.\./.test(raw);

function attributeValue(raw, name) {
  const match = new RegExp(`[\\s"'}/]${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{([^}]*)\\}|([^\\s>]+))`, 'i').exec(raw);
  if (!match) return null;
  return { value: match[1] ?? match[2] ?? match[3] ?? match[4], dynamic: match[3] !== undefined };
}

export function viewportZoom({ markup }) {
  return findTags(markup, ['meta'])
    .filter((tag) => /name\s*=\s*["']?viewport/i.test(tag.raw))
    .flatMap((tag) => {
      const content = attributeValue(tag.raw, 'content')?.value ?? '';
      const blocked = /user-scalable\s*=\s*(?:no|0)\b/i.test(content);
      const maximum = /maximum-scale\s*=\s*(\d*\.?\d+)/i.exec(content);
      const capped = maximum && parseFloat(maximum[1]) < MIN_ZOOM_MAXIMUM_SCALE;
      if (!blocked && !capped) return [];
      return [at(tag.index, 'Viewport meta blocks pinch zoom, which people with low vision depend on; remove user-scalable=no and maximum-scale below 2.')];
    });
}

export function gradientTextClasses({ markup }) {
  return [...markup.matchAll(CLIP_TEXT_CLASS_ATTRIBUTE)]
    .filter((match) => GRADIENT_CLASS.test(` ${match[2]}`))
    .map((match) => at(match.index, 'Gradient clipped to text fails contrast at its light end and disappears in forced-colors mode.'));
}

export function imageWithoutAlt({ markup }) {
  return findTags(markup, ['img'])
    .filter((tag) => !hasAttribute(tag.raw, ['alt']) && !hasSpread(tag.raw))
    .map((tag) => at(tag.index, 'Image has no alt attribute; describe it, or use alt="" if it is decorative.'));
}

export function clickableWithoutRole({ markup }) {
  return findTags(markup, ['div', 'span'])
    .filter((tag) => hasAttribute(tag.raw, CLICK_ATTRIBUTES) && !hasSpread(tag.raw))
    .flatMap((tag) => {
      const hasRole = hasAttribute(tag.raw, ['role']);
      const hasTabindex = hasAttribute(tag.raw, ['tabindex']);
      if (hasRole && hasTabindex) return [];
      const missing = [hasRole ? null : 'role', hasTabindex ? null : 'tabindex'].filter(Boolean).join(' and ');
      return [at(tag.index, `Clickable ${tag.name} has no ${missing}, so keyboards and screen readers cannot operate it; use a button.`, hasRole || hasTabindex ? 'likely' : 'certain')];
    });
}

function isInsideLabel(markup, index) {
  const before = markup.slice(0, index);
  const opened = (before.match(/<label\b/gi) ?? []).length;
  const closed = (before.match(/<\/label>/gi) ?? []).length;
  return opened > closed;
}

function hasLabelFor(markup, id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:for|htmlFor)\\s*=\\s*["']${escaped}["']`).test(markup);
}

export function placeholderAsLabel({ markup }) {
  return findTags(markup, ['input', 'textarea'])
    .filter((tag) => hasAttribute(tag.raw, ['placeholder']) && !hasSpread(tag.raw))
    .filter((tag) => !NON_TEXT_INPUT_TYPES.has((attributeValue(tag.raw, 'type')?.value ?? '').toLowerCase()))
    .filter((tag) => !hasAttribute(tag.raw, ['aria-label', 'aria-labelledby']))
    .filter((tag) => !isInsideLabel(markup, tag.index))
    .filter((tag) => {
      const id = attributeValue(tag.raw, 'id');
      if (!id) return true;
      if (id.dynamic) return !/(?:for|htmlFor)\s*=\s*\{/.test(markup);
      return !hasLabelFor(markup, id.value);
    })
    .map((tag) => at(tag.index, 'Placeholder is the only label; it vanishes on input, so add a visible label or aria-label.', 'likely'));
}
