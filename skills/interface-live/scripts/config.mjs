import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { EXIT, LiveError, listFiles, readJson, safeRelative, statePaths, writeJson } from './project.mjs';

export const CONFIG_SCHEMA = 2;
const PLACES = new Set(['before', 'after']);
const SYNTAXES = new Set(['html', 'jsx', 'vue', 'astro']);
const DEFAULT_ANCHOR = { html: '</body>', jsx: '</body>', astro: '</body>', vue: '</template>' };
const SCRIPT_EXTENSIONS = ['tsx', 'jsx', 'js'];
const KNOWN_ENTRIES = [
  'src/app.html',
  ...['app/layout', 'src/app/layout', 'pages/_document', 'src/pages/_document'].flatMap((base) => SCRIPT_EXTENSIONS.map((extension) => `${base}.${extension}`)),
  'app.vue', 'app/app.vue',
];
const FALLBACK_ENTRIES = ['index.html', 'public/index.html', 'src/pages/index.astro'];
const ASTRO_LAYOUT_DIR = 'src/layouts';

export function syntaxForEntry(file) {
  const extension = extname(file);
  if (['.jsx', '.tsx', '.js', '.mjs', '.ts'].includes(extension)) return 'jsx';
  if (extension === '.vue') return 'vue';
  if (extension === '.astro') return 'astro';
  return 'html';
}

export function globToRegExp(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (glob.startsWith('**/', i)) {
      out += '(?:.*/)?';
      i += 2;
    } else if (glob.startsWith('**', i)) {
      out += '.*';
      i += 1;
    } else {
      out += c === '*' ? '[^/]*' : c === '?' ? '[^/]' : c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${out}$`);
}

function invalid(reason) {
  return new LiveError('config_invalid', `.interface/live/config.json is invalid: ${reason}. Fix it, or delete it and run start with --entry.`, EXIT.project);
}

export function validateConfig(config) {
  if (!Array.isArray(config.entries) || !config.entries.length) throw invalid('entries must be a non-empty list');
  for (const [i, entry] of config.entries.entries()) {
    if (!entry || typeof entry.file !== 'string' || !entry.file || entry.file.split('/').includes('..')) throw invalid(`entries[${i}].file must be a project-relative path`);
    if (typeof entry.anchor !== 'string' || !entry.anchor) throw invalid(`entries[${i}].anchor must be a non-empty string`);
    if (!PLACES.has(entry.place)) throw invalid(`entries[${i}].place must be "before" or "after"`);
    if (!SYNTAXES.has(entry.syntax)) throw invalid(`entries[${i}].syntax must be one of ${[...SYNTAXES].join(', ')}`);
  }
  return config;
}

function expandFiles(project, patterns, exclude) {
  const excluded = exclude.map(globToRegExp);
  const globbed = patterns.filter((pattern) => /[*?]/.test(pattern)).map(globToRegExp);
  const listed = globbed.length ? listFiles(project, (rel) => globbed.some((pattern) => pattern.test(rel))) : [];
  const literal = patterns.filter((pattern) => !/[*?]/.test(pattern)).map((file) => safeRelative(project, file));
  return [...new Set([...literal, ...listed])].filter((file) => !excluded.some((pattern) => pattern.test(file)));
}

function syntaxFromLegacy(file, commentSyntax) {
  if (commentSyntax === 'jsx') return 'jsx';
  const fromFile = syntaxForEntry(file);
  return fromFile === 'jsx' ? 'html' : fromFile;
}

export function convertLegacy(project, legacy) {
  const before = typeof legacy.insertBefore === 'string' && legacy.insertBefore ? legacy.insertBefore : null;
  const after = typeof legacy.insertAfter === 'string' && legacy.insertAfter ? legacy.insertAfter : null;
  if (!Array.isArray(legacy.files) || !legacy.files.every((file) => typeof file === 'string') || !legacy.files.length) throw invalid('files must be a non-empty list of paths');
  if (!before && !after) throw invalid('insertBefore or insertAfter is required');
  const exclude = Array.isArray(legacy.exclude) ? legacy.exclude.filter((pattern) => typeof pattern === 'string') : [];
  const files = expandFiles(project, legacy.files, exclude);
  if (!files.length) throw invalid('no file matches the listed files');
  const place = before ? 'before' : 'after';
  return { schema: CONFIG_SCHEMA, entries: files.map((file) => ({ file, anchor: before ?? after, place, syntax: syntaxFromLegacy(file, legacy.commentSyntax) })) };
}

function candidateEntries(project) {
  const layouts = existsSync(join(project, ASTRO_LAYOUT_DIR))
    ? readdirSync(join(project, ASTRO_LAYOUT_DIR)).filter((name) => name.endsWith('.astro')).map((name) => `${ASTRO_LAYOUT_DIR}/${name}`)
    : [];
  return [...KNOWN_ENTRIES, ...layouts.sort(), ...FALLBACK_ENTRIES];
}

export function detectEntry(project) {
  const tried = [];
  for (const file of candidateEntries(project)) {
    if (!existsSync(join(project, file))) continue;
    tried.push(file);
    const syntax = syntaxForEntry(file);
    const anchor = DEFAULT_ANCHOR[syntax];
    if (readFileSync(join(project, file), 'utf8').includes(anchor)) return { entry: { file, anchor, place: 'before', syntax }, tried };
  }
  return { entry: null, tried };
}

function entryFromFlags(project, { entry, before, after }) {
  if (before && after) throw new LiveError('usage', 'Give --before or --after, not both.', EXIT.usage);
  const file = safeRelative(project, entry);
  if (!existsSync(join(project, file))) throw new LiveError('file_not_found', `${file} does not exist.`, EXIT.usage);
  const syntax = syntaxForEntry(file);
  return { file, anchor: before ?? after ?? DEFAULT_ANCHOR[syntax], place: after ? 'after' : 'before', syntax };
}

export function resolveConfig(project, flags) {
  const { config: path } = statePaths(project);
  if (flags.entry) {
    const config = { schema: CONFIG_SCHEMA, entries: [entryFromFlags(project, flags)] };
    writeJson(path, config);
    return { config, source: 'flags' };
  }
  if (flags.before || flags.after) throw new LiveError('usage', '--before and --after need --entry.', EXIT.usage);
  const stored = readJson(path);
  if (stored) {
    if (stored.schema === CONFIG_SCHEMA) return { config: validateConfig(stored), source: 'existing' };
    if ('files' in stored || 'insertBefore' in stored || 'insertAfter' in stored) {
      const config = convertLegacy(project, stored);
      writeJson(path, config);
      return { config, source: 'converted' };
    }
    throw invalid(`unknown schema ${JSON.stringify(stored.schema)}`);
  }
  const { entry, tried } = detectEntry(project);
  if (!entry) {
    throw new LiveError('entry_not_found', 'No entry file with a known anchor was found. Run start again with --entry <file>, plus --before or --after <text> when the file has no </body>.', EXIT.project, { tried });
  }
  const config = { schema: CONFIG_SCHEMA, entries: [entry] };
  writeJson(path, config);
  return { config, source: 'detected' };
}

export function configuredFiles(project) {
  const stored = readJson(statePaths(project).config);
  return Array.isArray(stored?.entries) ? stored.entries.map((entry) => entry?.file).filter((file) => typeof file === 'string') : [];
}
