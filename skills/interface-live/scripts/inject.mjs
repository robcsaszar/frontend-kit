import { EXIT, LiveError, indentUnitOf, newlineOf } from './project.mjs';

const BEGIN = 'live-overlay:begin';
const END = 'live-overlay:end';
const MARKER_FORMS = [
  { begin: `<!-- ${BEGIN} -->`, end: `<!-- ${END} -->` },
  { begin: `{/* ${BEGIN} */}`, end: `{/* ${END} */}` },
];

export function overlaySource(origin, token) {
  return `${origin}/overlay.js?t=${token}`;
}

export function overlayTag(syntax, src) {
  if (syntax === 'jsx') return `<script src="${src}" async />`;
  if (syntax === 'vue') return `<component is="script" src="${src}" async></component>`;
  if (syntax === 'astro') return `<script is:inline src="${src}" defer></script>`;
  return `<script src="${src}" defer></script>`;
}

function markersFor(syntax) {
  return syntax === 'jsx' ? MARKER_FORMS[1] : MARKER_FORMS[0];
}

export function hasOverlay(text) {
  return text.includes(BEGIN);
}

function findBlock(text) {
  for (const form of MARKER_FORMS) {
    const from = text.indexOf(form.begin);
    if (from < 0) continue;
    const endAt = text.indexOf(form.end, from);
    if (endAt < 0) return { broken: true };
    return { from, to: endAt + form.end.length };
  }
  return null;
}

export function removeOverlay(text) {
  let out = text;
  let removed = 0;
  for (let block = findBlock(out); block; block = findBlock(out)) {
    if (block.broken) throw new LiveError('overlay_marker_broken', `An overlay begin marker has no end marker. Remove the lines between "${BEGIN}" and the script tag by hand.`, EXIT.project);
    let { from, to } = block;
    const lineStart = out.lastIndexOf('\n', from - 1) + 1;
    const newline = out.startsWith('\r\n', to) ? 2 : out[to] === '\n' ? 1 : 0;
    if (/^[ \t]*$/.test(out.slice(lineStart, from)) && newline) {
      from = lineStart;
      to += newline;
    }
    out = out.slice(0, from) + out.slice(to);
    removed += 1;
  }
  return { text: out, removed };
}

export function insertOverlay(text, entry, src) {
  const tag = overlayTag(entry.syntax, src);
  const current = findBlock(text);
  if (current && !current.broken && text.slice(current.from, current.to).includes(tag) && removeOverlay(text).removed === 1) {
    return { text, changed: false };
  }
  const base = current ? removeOverlay(text).text : text;
  const at = entry.place === 'before' ? base.lastIndexOf(entry.anchor) : base.indexOf(entry.anchor);
  if (at < 0) throw new LiveError('anchor_not_found', `"${entry.anchor}" does not occur in ${entry.file}.`, EXIT.project);
  const offset = entry.place === 'before' ? at : at + entry.anchor.length;
  const markers = markersFor(entry.syntax);
  const nl = newlineOf(base);
  const unit = indentUnitOf(base);
  const lineStart = base.lastIndexOf('\n', offset - 1) + 1;
  const lineEndRaw = base.indexOf('\n', offset);
  const lineEnd = lineEndRaw < 0 ? base.length : lineEndRaw;
  const leading = /^[ \t]*/.exec(base.slice(lineStart))[0];
  const block = (indent) => [markers.begin, tag, markers.end].map((part) => `${indent}${part}${nl}`).join('');
  if (entry.place === 'before' && /^[ \t]*$/.test(base.slice(lineStart, offset))) {
    return { text: base.slice(0, lineStart) + block(leading + unit) + base.slice(lineStart), changed: true };
  }
  if (entry.place === 'after' && lineEndRaw >= 0 && /^[ \t]*\r?$/.test(base.slice(offset, lineEnd))) {
    return { text: base.slice(0, lineEnd + 1) + block(leading + unit) + base.slice(lineEnd + 1), changed: true };
  }
  return { text: base.slice(0, offset) + markers.begin + tag + markers.end + base.slice(offset), changed: true };
}
