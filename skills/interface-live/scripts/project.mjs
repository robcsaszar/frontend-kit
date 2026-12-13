import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));

export const EXIT = { ok: 0, usage: 1, source: 2, helper: 3, project: 4, internal: 5 };

export class LiveError extends Error {
  constructor(code, message, exit, details = {}) {
    super(message);
    this.code = code;
    this.exit = exit;
    this.details = details;
  }
}

export function statePaths(project) {
  const dir = join(project, '.interface', 'live');
  return {
    dir,
    config: join(dir, 'config.json'),
    helper: join(dir, 'helper.json'),
    session: join(dir, 'session.json'),
    originals: join(dir, 'originals'),
    log: join(dir, 'helper.log'),
  };
}

export function readJson(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new LiveError('state_corrupt', `${path} is not valid JSON. Fix or delete it, then run the command again.`, EXIT.project);
  }
}

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const staging = `${path}.${process.pid}.tmp`;
  writeFileSync(staging, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(staging, path);
}

export function toPosix(path) {
  return path.split(sep).join('/');
}

export function lineAt(text, offset) {
  let line = 1;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) line += 1;
  return line;
}

export function newlineOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

export function indentUnitOf(text) {
  return /^\t/m.test(text) ? '\t' : '  ';
}

const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', 'target']);
const MAX_WALK_DEPTH = 8;

export function listFiles(project, accept) {
  const found = [];
  const visit = (dir, depth) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < MAX_WALK_DEPTH && !SKIPPED_DIRS.has(entry.name)) visit(full, depth + 1);
      } else if (entry.isFile()) {
        const rel = toPosix(relative(project, full));
        if (accept(rel)) found.push(rel);
      }
    }
  };
  visit(project, 0);
  return found.sort();
}

export function insideGitRepo(project) {
  const result = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: project, encoding: 'utf8' });
  return result.status === 0 && result.stdout.trim() === 'true';
}

export function gitIgnored(project, relPaths) {
  if (!relPaths.length) return new Set();
  const result = spawnSync('git', ['check-ignore', '--stdin'], { cwd: project, input: relPaths.join('\n'), encoding: 'utf8' });
  if (result.error || (result.status !== 0 && result.status !== 1)) return new Set();
  return new Set(result.stdout.split('\n').map((line) => line.trim()).filter(Boolean));
}

const GENERATED_HEADER = /@generated|do not edit|auto-?generated|this file (?:is|was) (?:auto-?)?generated/i;
const GENERATED_HEADER_BYTES = 512;

export function hasGeneratedHeader(text) {
  return GENERATED_HEADER.test(text.slice(0, GENERATED_HEADER_BYTES));
}

export function safeRelative(project, file) {
  const rel = toPosix(relative(project, resolve(project, file)));
  if (!rel || rel.startsWith('..') || rel.startsWith('/')) {
    throw new LiveError('path_outside_project', `${file} is outside the project.`, EXIT.usage);
  }
  return rel;
}
