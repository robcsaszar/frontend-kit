import fs from 'node:fs';
import path from 'node:path';
import { CHECKS } from './checks.mjs';
import { buildStyleView, createLineMap, parseStyles, stripBlockComments, stripHtmlComments } from './css.mjs';

export const SCAN_EXTENSIONS = new Set(['astro', 'css', 'htm', 'html', 'js', 'jsx', 'less', 'scss', 'svelte', 'ts', 'tsx', 'vue']);
export const SKIPPED_DIRECTORIES = new Set(['.git', '.next', '.nuxt', '.output', '.svelte-kit', '.turbo', '.vercel', 'build', 'coverage', 'dist', 'node_modules']);

const MAX_EXCERPT_LENGTH = 160;
const ELLIPSIS = '...';

const extensionOf = (file) => path.extname(file).slice(1).toLowerCase();

function excerptOf(line) {
  const trimmed = line.trim();
  return trimmed.length > MAX_EXCERPT_LENGTH ? trimmed.slice(0, MAX_EXCERPT_LENGTH - ELLIPSIS.length) + ELLIPSIS : trimmed;
}

export function scanText(text, extension, file, checks = CHECKS) {
  const css = parseStyles(buildStyleView(text, extension));
  const markup = stripBlockComments(stripHtmlComments(text));
  const context = { text, extension, css, markup };
  const { lineOf, lines } = createLineMap(text);
  const seen = new Set();
  const findings = [];
  for (const check of checks) {
    if (check.extensions && !check.extensions.has(extension)) continue;
    for (const result of check.run(context)) {
      const line = lineOf(result.index);
      const key = `${check.id}|${line}|${result.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({ check: check.id, file, line, excerpt: excerptOf(lines[line - 1] ?? ''), message: result.message, confidence: result.confidence });
    }
  }
  return findings;
}

export function compareFindings(left, right) {
  if (left.file !== right.file) return left.file < right.file ? -1 : 1;
  if (left.line !== right.line) return left.line - right.line;
  if (left.check !== right.check) return left.check < right.check ? -1 : 1;
  return left.message < right.message ? -1 : left.message > right.message ? 1 : 0;
}

function walk(directory, files) {
  const entries = fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) walk(full, files);
    } else if (entry.isFile() && SCAN_EXTENSIONS.has(extensionOf(entry.name))) {
      files.push(full);
    }
  }
}

export function collectFiles(targets) {
  const files = [];
  for (const target of targets) {
    let stats;
    try {
      stats = fs.statSync(target);
    } catch (error) {
      throw new Error(`cannot read ${target}: ${error.code ?? error.message}`);
    }
    if (stats.isDirectory()) walk(target, files);
    else if (SCAN_EXTENSIONS.has(extensionOf(target))) files.push(target);
    else throw new Error(`unsupported file type for ${target}; supported: ${[...SCAN_EXTENSIONS].join(', ')}`);
  }
  return files;
}

export function scanFiles(files, checks, warn) {
  const findings = [];
  let scanned = 0;
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch (error) {
      warn(`warning: cannot read ${file}: ${error.code ?? error.message}`);
      continue;
    }
    scanned += 1;
    findings.push(...scanText(text, extensionOf(file), file, checks));
  }
  return { scanned, findings: findings.sort(compareFindings) };
}
