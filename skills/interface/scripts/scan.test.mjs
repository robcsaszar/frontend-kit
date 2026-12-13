import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CHECKS } from './scan/checks.mjs';
import { contrastRatio, parseColor } from './scan/color.mjs';
import { scanText } from './scan/run.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scan.mjs');

const run = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: 'utf8' });

const hits = (id, text, extension = 'css') =>
  scanText(text, extension, 'sample', CHECKS.filter((check) => check.id === id));

const CASES = {
  'transition-all': ['a { transition: all 0.2s ease-out; }', 'a { transition: opacity 0.2s ease-out; }'],
  'layout-motion': ['a { transition: width 0.2s ease-out; }', 'a { transition: transform 0.2s ease-out; }'],
  'shadow-transition': ['a { transition: box-shadow 0.2s ease-out; }', 'a { transition: opacity 0.2s ease-out; }'],
  'ease-in-motion': ['a:hover { transition: opacity 0.2s ease-in; }', 'a:hover { transition: opacity 0.2s ease-out; }'],
  'entrance-scale': [
    '@keyframes pop { from { opacity: 0; transform: scale(0); } to { opacity: 1; transform: scale(1); } }',
    '@keyframes pop { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }',
  ],
  'long-transition': ['a { transition: opacity 800ms ease-out; }', 'a { transition: opacity 200ms ease-out; }'],
  'no-reduced-motion': [
    'a { transition: opacity 0.2s ease-out; }',
    'a { transition: opacity 0.2s ease-out; } @media (prefers-reduced-motion: reduce) { a { transition: none; } }',
  ],
  'outline-removed': ['button { outline: none; }', 'button { outline: none; } button:focus-visible { outline: 2px solid #000; }'],
  'gradient-text': [
    'h1 { background: linear-gradient(red, blue); background-clip: text; }',
    'h1 { background: linear-gradient(red, blue); }',
  ],
  'accent-stripe': ['.card { border-left: 4px solid red; }', '.card { border-left: 1px solid red; }'],
  'glow-shadow': ['.card { box-shadow: 0 0 40px rgba(139, 92, 246, 0.4); }', '.card { box-shadow: 0 8px 40px rgba(0, 0, 0, 0.2); }'],
  'backdrop-filter': ['.glass { backdrop-filter: blur(8px); }', '.glass { filter: blur(8px); }'],
  'hover-outside-media': [
    'a:hover { color: red; }',
    '@media (hover: hover) { a:hover { color: red; } }',
  ],
  'tiny-font': ['p { font-size: 11px; }', 'p { font-size: 14px; }'],
  'input-font-size': ['input { font-size: 14px; }', 'input { font-size: 16px; }'],
  'font-display-block': ['@font-face { font-family: X; font-display: block; }', '@font-face { font-family: X; font-display: swap; }'],
  'high-z-index': ['.modal { z-index: 9999; }', '.modal { z-index: 10; }'],
  'contrast-pair': ['p { color: #999; background: #fff; }', 'p { color: #111; background: #fff; }'],
  'raw-color': [':root { --ink: #111; } p { color: #333; }', 'p { color: #333; }'],
};

for (const [id, [positive, negative]] of Object.entries(CASES)) {
  test(`${id}: flags the bad sample`, () => assert.ok(hits(id, positive).length >= 1));
  test(`${id}: stays quiet on the good sample`, () => assert.equal(hits(id, negative).length, 0));
}

const MARKUP_CASES = {
  'viewport-zoom': [
    '<meta name="viewport" content="width=device-width, user-scalable=no">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
  ],
  'placeholder-label': ['<input id="a" placeholder="Name">', '<label for="a">Name</label><input id="a" placeholder="Jane">'],
  'img-alt': ['<img src="a.png">', '<img src="a.png" alt="">'],
  'clickable-div': ['<div onclick="go()">Go</div>', '<div onclick="go()" role="button" tabindex="0">Go</div>'],
  'gradient-text': ['<h1 class="bg-gradient-to-r bg-clip-text">x</h1>', '<h1 class="bg-gradient-to-r">x</h1>'],
};

for (const [id, [positive, negative]] of Object.entries(MARKUP_CASES)) {
  test(`${id}: flags markup sample`, () => assert.ok(hits(id, positive, 'html').length >= 1));
  test(`${id}: stays quiet on clean markup`, () => assert.equal(hits(id, negative, 'html').length, 0));
}

test('every check has a positive and a negative sample', () => {
  const covered = new Set([...Object.keys(CASES), ...Object.keys(MARKUP_CASES)]);
  assert.deepEqual(CHECKS.map((check) => check.id).filter((id) => !covered.has(id)), []);
});

test('placeholder wrapped in a label or with aria-label is accepted', () => {
  assert.equal(hits('placeholder-label', '<label>Name <input placeholder="x"></label>', 'html').length, 0);
  assert.equal(hits('placeholder-label', '<input placeholder="x" aria-label="Name">', 'html').length, 0);
});

test('outline removal covered by box-shadow in the same rule is accepted', () => {
  assert.equal(hits('outline-removed', 'a:focus { outline: none; box-shadow: 0 0 0 2px #00f; }').length, 0);
});

test('large text uses the 3:1 threshold', () => {
  assert.equal(hits('contrast-pair', 'h1 { color: #888; background: #fff; font-size: 32px; }').length, 0);
});

test('css inside style tags keeps real line numbers', () => {
  const found = hits('tiny-font', '<html>\n<style>\n\np { font-size: 10px; }\n</style>', 'html');
  assert.equal(found[0].line, 4);
});

test('css inside styled template literals is scanned', () => {
  const found = hits('tiny-font', 'const A = styled.div`\n  font-size: 9px;\n  color: ${c};\n`;', 'js');
  assert.equal(found[0].line, 2);
});

test('css inside vue style blocks is scanned', () => {
  assert.equal(hits('tiny-font', '<template><p/></template>\n<style>\np { font-size: 8px }\n</style>', 'vue')[0].line, 3);
});

test('commented-out css is ignored and line numbers survive', () => {
  const found = hits('tiny-font', '/* p { font-size: 8px; }\n*/\nq { font-size: 8px; }');
  assert.deepEqual(found.map((finding) => finding.line), [3]);
});

test('finding shape and excerpt cap', () => {
  const long = `a { font-size: 8px; background: url(${'x'.repeat(300)}); }`;
  const [finding] = hits('tiny-font', long);
  assert.deepEqual(Object.keys(finding), ['check', 'file', 'line', 'excerpt', 'message', 'confidence']);
  assert.ok(finding.excerpt.length <= 160);
});

test('contrast known values', () => {
  const ratio = (fg, bg) => contrastRatio(parseColor(fg), parseColor(bg));
  assert.equal(ratio('#000', '#fff'), 21);
  assert.ok(Math.abs(ratio('#777', '#fff') - 4.48) < 0.01);
  assert.ok(Math.abs(ratio('#767676', '#fff') - 4.54) < 0.01);
});

test('translucent foreground is composited over the background', () => {
  const half = parseColor('rgba(0, 0, 0, 0.5)');
  assert.ok(contrastRatio(half, parseColor('#fff')) < 21);
  assert.ok(contrastRatio(half, parseColor('#fff')) > 3);
});

test('color parsing for each accepted format', () => {
  const rgb = (text) => {
    const { r, g, b, a } = parseColor(text);
    return [r, g, b, a];
  };
  assert.deepEqual(rgb('#abc'), [170, 187, 204, 1]);
  assert.deepEqual(rgb('#aabbcc'), [170, 187, 204, 1]);
  assert.deepEqual(rgb('#ff000080').map((value, index) => (index === 3 ? Math.round(value * 100) / 100 : value)), [255, 0, 0, 0.5]);
  assert.deepEqual(rgb('rgb(10, 20, 30)'), [10, 20, 30, 1]);
  assert.deepEqual(rgb('rgb(10 20 30 / 50%)'), [10, 20, 30, 0.5]);
  assert.deepEqual(rgb('rgba(255,0,0,.25)'), [255, 0, 0, 0.25]);
  assert.deepEqual(rgb('hsl(0, 100%, 50%)'), [255, 0, 0, 1]);
  assert.deepEqual(rgb('hsla(120deg 100% 25% / 0.5)'), [0, 128, 0, 0.5]);
  assert.deepEqual(rgb('oklch(1 0 0)'), [255, 255, 255, 1]);
  assert.deepEqual(rgb('oklch(0 0 0)'), [0, 0, 0, 1]);
  assert.deepEqual(rgb('oklch(62.8% 0.2577 29.23)'), [255, 0, 0, 1]);
  assert.deepEqual(rgb('navy'), [0, 0, 128, 1]);
  assert.deepEqual(rgb('transparent'), [0, 0, 0, 0]);
  assert.equal(parseColor('var(--x)'), null);
  assert.equal(parseColor('notacolor'), null);
});

test('contrast command prints ratio and verdicts', () => {
  const result = run(['contrast', '#777', '#fff']);
  assert.equal(result.status, 1);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.ratio, 4.48);
  assert.equal(parsed.aa, false);
  assert.equal(parsed.aaLarge, true);
  assert.equal(run(['contrast', '#000', 'white']).status, 0);
  assert.equal(run(['contrast', '#000']).status, 2);
  assert.equal(run(['contrast', 'nope', '#fff']).status, 2);
});

const withTempDir = (files, callback) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-test-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      const target = path.join(directory, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    callback(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
};

test('exit codes: findings, clean, usage', () => {
  withTempDir({ 'bad.css': 'p { font-size: 8px; }', 'good.css': 'p { font-size: 16px; }' }, (directory) => {
    assert.equal(run([path.join(directory, 'bad.css')]).status, 1);
    assert.equal(run([path.join(directory, 'good.css')]).status, 0);
    assert.equal(run([path.join(directory, 'missing.css')]).status, 2);
    assert.equal(run([]).status, 2);
    assert.equal(run(['--bogus', directory]).status, 2);
    assert.equal(run(['--only', 'nope', directory]).status, 2);
  });
});

test('directory scan skips ignored folders and unknown extensions', () => {
  withTempDir(
    { 'a.css': 'p { font-size: 8px; }', 'node_modules/x/b.css': 'p { font-size: 8px; }', 'dist/c.css': 'p { font-size: 8px; }', 'notes.md': 'p { font-size: 8px; }' },
    (directory) => {
      const report = JSON.parse(run([directory]).stdout);
      assert.equal(report.scanned, 1);
      assert.equal(report.findings.length, 1);
    },
  );
});

test('stdin mode', () => {
  const result = run(['--stdin', '--ext', 'css'], 'p { font-size: 8px; }');
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.equal(report.scanned, 1);
  assert.equal(report.findings[0].file, '<stdin>');
  assert.equal(run(['--stdin'], 'x').status, 2);
  assert.equal(run(['--stdin', '--ext', 'css'], 'p { font-size: 16px; }').status, 0);
});

test('--only and --skip filter checks', () => {
  const css = 'p { font-size: 8px; z-index: 5000; }';
  const only = JSON.parse(run(['--stdin', '--ext', 'css', '--only', 'high-z-index'], css).stdout);
  assert.deepEqual(only.findings.map((finding) => finding.check), ['high-z-index']);
  const skipped = JSON.parse(run(['--stdin', '--ext', 'css', '--skip', 'high-z-index'], css).stdout);
  assert.deepEqual(skipped.findings.map((finding) => finding.check), ['tiny-font']);
});

test('--text prints a short list and --list names every check', () => {
  const text = run(['--stdin', '--ext', 'css', '--text'], 'p { font-size: 8px; }').stdout;
  assert.match(text, /\[tiny-font\]/);
  const list = run(['--list', '--text']).stdout;
  for (const check of CHECKS) assert.ok(list.includes(check.id));
});

test('output order is deterministic and sorted by file, line, check', () => {
  withTempDir({ 'b.css': 'p { font-size: 8px; }\nq { z-index: 999; }', 'a.css': 'p { z-index: 999; font-size: 8px; }' }, (directory) => {
    const first = run([directory]);
    const second = run([directory]);
    assert.equal(first.stdout, second.stdout);
    const findings = JSON.parse(first.stdout).findings;
    const keys = findings.map((finding) => [finding.file, String(finding.line).padStart(6, '0'), finding.check].join('|'));
    assert.deepEqual(keys, [...keys].sort());
    assert.equal(findings.length, 4);
  });
});
