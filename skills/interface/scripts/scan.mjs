#!/usr/bin/env node
import fs from 'node:fs';
import { AA_LARGE_RATIO, AA_TEXT_RATIO, contrastRatio, parseColor } from './scan/color.mjs';
import { CHECKS, CHECK_IDS } from './scan/checks.mjs';
import { SCAN_EXTENSIONS, collectFiles, compareFindings, scanFiles, scanText } from './scan/run.mjs';

const EXIT_CLEAN = 0;
const EXIT_FINDINGS = 1;
const EXIT_USAGE = 2;

const USAGE = [
  'usage: scan.mjs <path>... [--json|--text] [--only ids] [--skip ids]',
  '       scan.mjs --stdin --ext <ext> [--json|--text]',
  '       scan.mjs contrast <foreground> <background> [--text]',
  '       scan.mjs --list',
].join('\n');

class UsageError extends Error {}

function parseArguments(argv) {
  const options = { json: true, list: false, stdin: false, ext: null, only: null, skip: null, positional: [] };
  const takeValue = (flag, index) => {
    if (index + 1 >= argv.length) throw new UsageError(`${flag} needs a value`);
    return argv[index + 1];
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const [flag, inlineValue] = argument.startsWith('--') ? argument.split(/=(.*)/s) : [argument];
    if (flag === '--json') options.json = true;
    else if (flag === '--text') options.json = false;
    else if (flag === '--list') options.list = true;
    else if (flag === '--stdin') options.stdin = true;
    else if (flag === '--ext' || flag === '--only' || flag === '--skip') {
      const value = inlineValue ?? takeValue(flag, index);
      if (inlineValue === undefined) index += 1;
      options[flag.slice(2)] = value;
    } else if (argument.startsWith('--')) throw new UsageError(`unknown flag ${argument}`);
    else options.positional.push(argument);
  }
  return options;
}

function selectChecks(only, skip) {
  const parse = (list) => list.split(',').map((id) => id.trim()).filter(Boolean);
  const onlyIds = only === null ? null : parse(only);
  const skipIds = skip === null ? [] : parse(skip);
  for (const id of [...(onlyIds ?? []), ...skipIds]) {
    if (!CHECK_IDS.includes(id)) throw new UsageError(`unknown check id ${id}; run --list to see valid ids`);
  }
  return CHECKS.filter((check) => (onlyIds === null || onlyIds.includes(check.id)) && !skipIds.includes(check.id));
}

function runList(options) {
  if (options.json) {
    console.log(JSON.stringify(CHECKS.map(({ id, description, floor }) => ({ id, description, floor })), null, 2));
    return EXIT_CLEAN;
  }
  const width = Math.max(...CHECK_IDS.map((id) => id.length));
  for (const check of CHECKS) console.log(`${check.id.padEnd(width)}  ${check.description}  [floor: ${check.floor}]`);
  return EXIT_CLEAN;
}

function runContrast(options) {
  const [, foregroundText, backgroundText, ...extra] = options.positional;
  if (backgroundText === undefined || extra.length) throw new UsageError('contrast needs exactly two colors: contrast <foreground> <background>');
  const foreground = parseColor(foregroundText);
  const background = parseColor(backgroundText);
  if (!foreground) throw new UsageError(`cannot parse foreground color ${foregroundText}`);
  if (!background) throw new UsageError(`cannot parse background color ${backgroundText}`);
  const ratio = Math.round(contrastRatio(foreground, background) * 100) / 100;
  const result = { foreground: foregroundText, background: backgroundText, ratio, aa: ratio >= AA_TEXT_RATIO, aaLarge: ratio >= AA_LARGE_RATIO };
  const verdict = (passes) => (passes ? 'pass' : 'fail');
  if (options.json) console.log(JSON.stringify(result, null, 2));
  else console.log(`${ratio}:1  ${AA_TEXT_RATIO}:1 text ${verdict(result.aa)}  ${AA_LARGE_RATIO}:1 large text and UI ${verdict(result.aaLarge)}`);
  return result.aa ? EXIT_CLEAN : EXIT_FINDINGS;
}

function printReport(report, json) {
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  for (const finding of report.findings) {
    console.log(`${finding.file}:${finding.line}  [${finding.check}] ${finding.message} (${finding.confidence})`);
    console.log(`    ${finding.excerpt}`);
  }
  console.log(`${report.findings.length} findings in ${report.scanned} files scanned`);
}

function runScan(options) {
  const checks = selectChecks(options.only, options.skip);
  let report;
  if (options.stdin) {
    if (!options.ext || !SCAN_EXTENSIONS.has(options.ext.replace(/^\./, '').toLowerCase())) {
      throw new UsageError(`--stdin needs --ext with one of: ${[...SCAN_EXTENSIONS].join(', ')}`);
    }
    const text = fs.readFileSync(0, 'utf8');
    report = { scanned: 1, findings: scanText(text, options.ext.replace(/^\./, '').toLowerCase(), '<stdin>', checks).sort(compareFindings) };
  } else {
    if (!options.positional.length) throw new UsageError('give at least one file or directory, or use --stdin');
    report = scanFiles(collectFiles(options.positional), checks, (message) => console.error(message));
  }
  printReport(report, options.json);
  return report.findings.length ? EXIT_FINDINGS : EXIT_CLEAN;
}

function main(argv) {
  try {
    const options = parseArguments(argv);
    if (options.list) return runList(options);
    if (options.positional[0] === 'contrast') return runContrast(options);
    return runScan(options);
  } catch (error) {
    console.error(`scan: ${error.message}`);
    if (error instanceof UsageError) console.error(USAGE);
    return EXIT_USAGE;
  }
}

process.exitCode = main(process.argv.slice(2));
