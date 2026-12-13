import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lineAt, readJson, statePaths, writeJson } from './project.mjs';

const NEEDED_DIRECTIVES = ['script-src', 'connect-src'];
const IMAGE_SOURCE = 'data:';
const META_TAG = /<meta\b[^>]*http-?equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi;
const CONTENT_ATTRIBUTE = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const CONFIG_FILES = [
  { files: ['svelte.config.js', 'svelte.config.mjs', 'svelte.config.ts'], signal: /\bcsp\s*:/, where: 'kit.csp.directives' },
  { files: ['next.config.js', 'next.config.mjs', 'next.config.ts'], signal: /content-security-policy/i, where: 'the Content-Security-Policy header in headers()' },
  { files: ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs'], signal: /contentSecurityPolicy|content-security-policy/i, where: 'the contentSecurityPolicy setting' },
  { files: ['astro.config.mjs', 'astro.config.ts', 'astro.config.js'], signal: /\bcsp\b|content-security-policy/i, where: 'the CSP setting' },
  { files: ['vite.config.ts', 'vite.config.js', 'vite.config.mjs'], signal: /content-security-policy/i, where: 'server.headers' },
  { files: ['middleware.ts', 'middleware.js', 'src/middleware.ts', 'src/middleware.js', 'src/hooks.server.ts', 'src/hooks.server.js'], signal: /content-security-policy/i, where: 'the header this file sets' },
];

export function parsePolicy(policy) {
  const directives = new Map();
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name && !directives.has(name.toLowerCase())) directives.set(name.toLowerCase(), sources);
  }
  return directives;
}

function sourceAllows(sources, origin) {
  if (origin === IMAGE_SOURCE) return sources.some((source) => source.toLowerCase() === IMAGE_SOURCE);
  const { protocol, hostname } = new URL(origin);
  return sources.some((source) => {
    const value = source.toLowerCase();
    if (value === "'none'") return false;
    if (value === '*' || value === `${protocol}` || value === origin) return true;
    return value === `${protocol}//${hostname}:*` || value === `${protocol}//${hostname}`;
  });
}

export function blockedDirectives(policy, origin) {
  const directives = parsePolicy(policy);
  return NEEDED_DIRECTIVES.filter((name) => {
    const sources = directives.get(name) ?? directives.get('default-src');
    return sources ? !sourceAllows(sources, origin) : false;
  });
}

function metaFindings(project, file, origin) {
  const path = join(project, file);
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8');
  const findings = [];
  for (const match of text.matchAll(META_TAG)) {
    const content = CONTENT_ATTRIBUTE.exec(match[0]);
    const policy = content ? content[1] ?? content[2] : '';
    findings.push({ file, line: lineAt(text, match.index), kind: 'meta', blocks: blockedDirectives(policy, origin) });
  }
  return findings;
}

function patchNeeds(directives, origin) {
  const needs = [['script-src', origin], ['connect-src', origin], ['img-src', IMAGE_SOURCE]];
  if (directives.has('script-src-elem')) needs.push(['script-src-elem', origin]);
  return needs;
}

function nameOf(segment) {
  return segment.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
}

function appendSource(segment, source) {
  const tail = /\s*$/.exec(segment)[0];
  const body = segment.slice(0, segment.length - tail.length).replace(/\s+'none'(?=\s|$)/gi, '');
  return `${body} ${source}${tail}`;
}

function appendDirective(policy, directive) {
  const body = policy.trimEnd();
  const tail = policy.slice(body.length);
  return body.endsWith(';') ? `${body} ${directive};${tail}` : `${body}; ${directive}${tail}`;
}

export function patchPolicy(policy, origin) {
  const directives = parsePolicy(policy);
  const fallback = directives.get('default-src');
  const added = {};
  let segments = policy.split(';');
  for (const [name, source] of patchNeeds(directives, origin)) {
    const index = segments.findIndex((segment) => nameOf(segment) === name);
    if (index >= 0) {
      if (sourceAllows(directives.get(name), source)) continue;
      segments[index] = appendSource(segments[index], source);
      added[name] = [source];
      continue;
    }
    if (!fallback || sourceAllows(fallback, source)) continue;
    const inherited = fallback.filter((item) => item.toLowerCase() !== "'none'");
    segments = appendDirective(segments.join(';'), [name, ...inherited, source].join(' ')).split(';');
    added[name] = [source];
  }
  if (!Object.keys(added).length) return null;
  return { policy: segments.join(';'), added };
}

function cspRecordPath(project) {
  return join(statePaths(project).dir, 'csp.json');
}

function readRecords(project) {
  return readJson(cspRecordPath(project))?.patches ?? [];
}

function saveRecords(project, patches) {
  if (patches.length) writeJson(cspRecordPath(project), { patches });
  else rmSync(cspRecordPath(project), { force: true });
}

function unpatched(text, records) {
  let base = text;
  const missing = [];
  for (const record of records) {
    const at = base.indexOf(record.patched);
    if (at < 0) missing.push(record);
    else base = base.slice(0, at) + record.original + base.slice(at + record.patched.length);
  }
  return { base, missing };
}

function patchTags(text, origin) {
  const patches = [];
  let out = '';
  let last = 0;
  for (const match of text.matchAll(META_TAG)) {
    const content = CONTENT_ATTRIBUTE.exec(match[0]);
    const policy = content ? content[1] ?? content[2] : null;
    const patched = policy === null ? null : patchPolicy(policy, origin);
    if (!patched) continue;
    const valueAt = content.index + content[0].indexOf(policy, content[0].indexOf('=') + 1);
    const tag = match[0].slice(0, valueAt) + patched.policy + match[0].slice(valueAt + policy.length);
    out += text.slice(last, match.index) + tag;
    last = match.index + match[0].length;
    patches.push({ original: match[0], patched: tag, added: patched.added, line: lineAt(text, match.index) });
  }
  return { text: out + text.slice(last), patches };
}

export function patchCsp(project, entries, origin) {
  const records = readRecords(project);
  const kept = [];
  const changes = [];
  for (const file of new Set(entries.map((entry) => entry.file))) {
    const path = join(project, file);
    const own = records.filter((record) => record.file === file);
    if (!existsSync(path)) {
      kept.push(...own);
      continue;
    }
    const text = readFileSync(path, 'utf8');
    const { base, missing } = unpatched(text, own);
    const result = patchTags(base, origin);
    if (result.text !== text) writeFileSync(path, result.text);
    for (const patch of result.patches) {
      kept.push({ file, original: patch.original, patched: patch.patched });
      changes.push({ file, line: patch.line, added: patch.added });
    }
    for (const record of missing) changes.push({ file, line: null, added: null, lost: 'A tag patched by an earlier start is no longer in the file; its original could not be put back.' });
  }
  const untouched = records.filter((record) => !entries.some((entry) => entry.file === record.file));
  saveRecords(project, [...kept, ...untouched]);
  return changes;
}

export function restoreCsp(project) {
  const records = readRecords(project);
  const restored = [];
  const left = [];
  for (const file of new Set(records.map((record) => record.file))) {
    const path = join(project, file);
    const own = records.filter((record) => record.file === file);
    if (!existsSync(path)) {
      left.push({ file, reason: 'The file holding a patched Content-Security-Policy is gone.' });
      continue;
    }
    const text = readFileSync(path, 'utf8');
    const { base, missing } = unpatched(text, own);
    if (base !== text) writeFileSync(path, base);
    if (own.length > missing.length) restored.push(file);
    for (const record of missing) left.push({ file, reason: `The patched Content-Security-Policy tag was edited, so it was not restored. Put back: ${record.original}` });
  }
  rmSync(cspRecordPath(project), { force: true });
  return { restored, left };
}

export function detectCsp(project, entries, origin, patched = [], patching = true) {
  const findings = [];
  for (const entry of entries) findings.push(...metaFindings(project, entry.file, origin));
  for (const group of CONFIG_FILES) {
    for (const file of group.files) {
      const path = join(project, file);
      if (!existsSync(path)) continue;
      const text = readFileSync(path, 'utf8');
      const match = group.signal.exec(text);
      if (match) findings.push({ file, line: lineAt(text, match.index), kind: 'config', where: group.where, blocks: null });
    }
  }
  if (!findings.length && !patched.length) return null;
  const blocking = findings.some((finding) => finding.blocks?.length) ? true : findings.every((finding) => finding.blocks) ? false : null;
  const port = new URL(origin).port;
  const changed = patched.filter((item) => item.added);
  const metaBlocked = findings.some((finding) => finding.kind === 'meta' && finding.blocks?.length);
  const ask = `Ask the person to add ${origin} to script-src and connect-src, and data: to img-src, in the policy listed in findings (or http://127.0.0.1:* so a helper restart on another port than ${port} keeps working). This tool edits only a meta tag in the entry file, never framework config or headers.`;
  let advice = blocking === false ? 'A Content-Security-Policy exists and already allows the helper.' : ask;
  if (changed.length && blocking === false) advice = 'start added the helper to the Content-Security-Policy meta tag listed in patched; stop restores the original tag byte for byte.';
  if (!patching && metaBlocked) advice = `${ask} Patching is off (--no-csp-patch); run start without it to let the tool patch the meta tag for the session.`;
  return {
    blocking,
    findings,
    patched,
    patching,
    allow: { 'script-src': origin, 'connect-src': origin },
    allowNotes: { 'img-src': IMAGE_SOURCE },
    advice,
  };
}
