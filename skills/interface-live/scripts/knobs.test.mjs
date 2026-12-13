import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fixture, makeProject, pickedElement, writeOptions } from './fixture-kit.mjs';
import { MAX_KNOBS, bakeCss, parseKnobs, resolveValues } from './knobs.mjs';
import { acceptOption, checkOptions, wrapElement } from './surgery.mjs';

const ID = 'b2c3d4e5';
const DECLARATION = 'gap: range 4 32 step 4 = 12 px; tone: steps calm bold loud = calm; badge: switch = on';

test('a declaration of range, steps and switch parses to controls with defaults', () => {
  const { controls, problems } = parseKnobs(DECLARATION);
  assert.deepEqual(problems, []);
  assert.deepEqual(controls.map((control) => [control.name, control.kind, control.default]), [['gap', 'range', 12], ['tone', 'steps', 'calm'], ['badge', 'switch', true]]);
  assert.equal(controls[0].unit, 'px');
  assert.equal(controls[0].step, 4);
  assert.deepEqual(controls[1].values, ['calm', 'bold', 'loud']);
  assert.equal(controls[0].label, 'Gap');
});

test('bad declarations are reported by control', () => {
  const cases = [
    ['gap: range 4 32 = 40 px', 'gap'],
    ['gap: range 32 4 = 8', 'gap'],
    ['gap: range 0 1 = 0.5 furlong', 'gap'],
    ['tone: steps calm = calm', 'tone'],
    ['tone: steps calm bold = loud', 'tone'],
    ['badge: switch = maybe', 'badge'],
    ['shade: slider 0 1 = 0', 'shade'],
    ['Gap: range 0 1 = 0', 'Gap'],
    ['gap: range 0 1', 'gap'],
    ['gap: range 0 4 = 1; gap: switch = on', 'gap'],
  ];
  for (const [text, control] of cases) {
    const { problems } = parseKnobs(text);
    assert.equal(problems.length, 1, text);
    assert.equal(problems[0].control, control, text);
    assert.ok(problems[0].reason.length > 5, text);
  }
  const many = Array.from({ length: MAX_KNOBS + 1 }, (_, i) => `k${i}: switch = on`).join('; ');
  assert.equal(parseKnobs(many).problems[0].control, '*');
});

test('values are checked against the declarations', () => {
  const { controls } = parseKnobs(DECLARATION);
  assert.deepEqual(resolveValues(controls, { gap: 20 }).values, { gap: 20, tone: 'calm', badge: true });
  const bad = resolveValues(controls, { gap: 40, tone: 'shouty', badge: 'yes', extra: 1 });
  assert.deepEqual(bad.problems.map((item) => item.control).sort(), ['badge', 'extra', 'gap', 'tone']);
});

test('baking CSS replaces properties and resolves attribute selectors', () => {
  const { controls } = parseKnobs(DECLARATION);
  const css = [
    '@scope {',
    '  :scope[data-knob-tone="bold"] .price { font-weight: 700; }',
    "  :scope[data-knob-tone='calm'] .price, .price.hot { font-weight: 400; }",
    '  :scope[data-knob-badge="on"] .badge { display: inline; }',
    '  .price { gap: var(--knob-gap, 12px); opacity: calc(var(--knob-badge) * 1); }',
    '  @media (width > 40em) { :scope[data-knob-tone=loud] .price { color: red; } }',
    '}',
  ].join('\n');
  const baked = bakeCss(css, controls, { gap: 20, tone: 'bold', badge: false });
  assert.match(baked, /\.price \{ font-weight: 700; \}/);
  assert.match(baked, /\.price\.hot \{ font-weight: 400; \}/);
  assert.doesNotMatch(baked, /\.badge/);
  assert.match(baked, /gap: 20px; opacity: calc\(0 \* 1\)/);
  assert.doesNotMatch(baked, /color: red/);
  assert.doesNotMatch(baked, /knob/);
});

const HTML_ELEMENT = pickedElement({ classes: ['card', 'featured'], text: 'Pro plan Everything in the free plan, plus history.' });
const HTML_OPTIONS = [
  {
    knobs: DECLARATION,
    css: ':scope[data-knob-tone="bold"] h2 { font-weight: 800; } :scope[data-knob-tone="calm"] h2 { font-weight: 400; } .card { gap: var(--knob-gap); }',
    markup: '<div class="card featured" style="padding: var(--knob-gap, 8px)">\n  <h2>Pro plan</h2>\n</div>',
  },
  { markup: '<div class="card featured">Two</div>' },
];

function wrappedProject(file, source, element, options) {
  const dir = makeProject({ [file]: source });
  const wrapped = wrapElement(dir, { id: ID, count: options.length, element }, {});
  writeFileSync(join(dir, file), writeOptions(readFileSync(join(dir, file), 'utf8'), ID, wrapped, options));
  return dir;
}

test('ready reports declared controls per option and refuses bad ones by option and control', () => {
  const dir = wrappedProject('index.html', fixture('page.html'), HTML_ELEMENT, HTML_OPTIONS);
  const checked = checkOptions(dir, ID);
  assert.deepEqual(Object.keys(checked.knobs), ['1']);
  assert.deepEqual(checked.knobs[1].map((control) => control.name), ['gap', 'tone', 'badge']);
  const broken = wrappedProject('index.html', fixture('page.html'), HTML_ELEMENT, [HTML_OPTIONS[0], { ...HTML_OPTIONS[1], knobs: 'size: range 0 10 = 99' }]);
  assert.throws(() => checkOptions(broken, ID), (error) => {
    assert.equal(error.code, 'knobs_invalid');
    assert.deepEqual(error.details.problems.map(({ option, control }) => [option, control]), [[2, 'size']]);
    return true;
  });
});

test('accept bakes the chosen values into HTML and leaves no control plumbing', () => {
  const dir = wrappedProject('index.html', fixture('page.html'), HTML_ELEMENT, HTML_OPTIONS);
  const result = acceptOption(dir, ID, 1, { gap: 24, tone: 'bold' });
  const text = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.deepEqual(result.knobs, { values: { gap: 24, tone: 'bold', badge: true }, baked: ['gap', 'tone', 'badge'] });
  assert.doesNotMatch(text, /knob|data-live-/);
  assert.match(text, /style="padding: 24px"/);
  assert.match(text, /h2 \{ font-weight: 800; \}/);
  assert.doesNotMatch(text, /font-weight: 400/);
  assert.match(text, /\.card \{ gap: 24px; \}/);
  assert.equal(result.cleanup.length, 1);
});

test('accept bakes declared defaults into JSX when no value was moved', () => {
  const element = pickedElement({ classes: ['price'], text: '$12 per month' });
  const options = [
    {
      knobs: 'gap: range 0 24 = 8 px; bold: switch = off',
      css: '.price { gap: var(--knob-gap); } :scope[data-knob-bold="on"] strong { font-weight: 800; }',
      markup: "<div className=\"price\" data-plan={plan.id} style={{ padding: 'var(--knob-gap)' }}>\n  <strong>{plan.price}</strong>\n</div>",
    },
    { markup: '<div className="price" data-plan={plan.id}>Two</div>' },
  ];
  const dir = wrappedProject('src/Card.jsx', fixture('Card.jsx'), element, options);
  const result = acceptOption(dir, ID, 1, {});
  const text = readFileSync(join(dir, 'src/Card.jsx'), 'utf8');
  assert.deepEqual(result.knobs.values, { gap: 8, bold: false });
  assert.doesNotMatch(text, /knob|data-live-/);
  assert.match(text, /style=\{\{ padding: '8px' \}\}/);
  assert.match(text, /\.price \{ gap: 8px; \}/);
  assert.doesNotMatch(text, /font-weight: 800/);
});

test('accept refuses values that do not fit the declaration', () => {
  const dir = wrappedProject('index.html', fixture('page.html'), HTML_ELEMENT, HTML_OPTIONS);
  assert.throws(() => acceptOption(dir, ID, 1, { gap: 99 }), { code: 'knob_value_invalid' });
});
