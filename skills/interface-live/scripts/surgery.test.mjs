import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fixture, makeProject, openSession, pickedElement, writeOptions } from './fixture-kit.mjs';
import { acceptOption, checkOptions, discardSet, readBackup, wrapElement } from './surgery.mjs';
import { locateElement } from './locate.mjs';

const ID = 'a1b2c3d4';

const CASES = [
  {
    name: 'plain HTML with a multi-line opening tag and nested divs',
    file: 'index.html',
    source: fixture('page.html'),
    element: pickedElement({ classes: ['card', 'featured'], text: 'Pro plan Everything in the free plan, plus history.', attrs: { 'data-kind': 'plan' } }),
    startsWith: '<div\n          class="card featured"',
    comment: '<!-- live-set:begin',
    options: [
      { markup: '<div class="card featured" data-kind="plan">\n  <h2>Pro plan</h2>\n</div>' },
      { css: '.card { gap: 8px; }', markup: '<div class="card featured" data-kind="plan">\n  <p>Pro plan, with history</p>\n</div>' },
    ],
    keptIndent: '        ',
  },
  {
    name: 'JSX with a commented-out twin',
    file: 'src/Card.jsx',
    source: fixture('Card.jsx'),
    element: pickedElement({ classes: ['price'], text: '$12 per month' }),
    startsWith: '<div className="price" data-plan={plan.id}>',
    comment: '{/* live-set:begin',
    options: [
      { markup: '<div className="price" data-plan={plan.id}>\n  <strong>{plan.price}</strong> / month\n</div>' },
      { css: '.price { display: grid; }', markup: '<div className="price" data-plan={plan.id}>\n  <span>per month</span>\n</div>' },
    ],
    keptIndent: '      ',
  },
  {
    name: 'Svelte with a markup string in the script',
    file: 'src/lib/Card.svelte',
    source: fixture('Card.svelte'),
    element: pickedElement({ classes: ['price', 'svelte-x1y2z3'], text: '$12 per month' }),
    startsWith: '<div class="price {plan.highlight',
    comment: '<!-- live-set:begin',
    options: [
      { markup: '<div class="price">\n  <strong>{plan.price}</strong>\n</div>' },
      { css: '.price { color: red; }', markup: '<div class="price">{plan.price} monthly</div>' },
    ],
    keptIndent: '  ',
  },
  {
    name: 'Vue template',
    file: 'components/Card.vue',
    source: fixture('Card.vue'),
    element: pickedElement({ classes: ['price'], text: '$12 per month' }),
    startsWith: '<div class="price" :class=',
    comment: '<!-- live-set:begin',
    options: [
      { markup: '<div class="price">{{ plan.price }}</div>' },
      { css: '.price { font-weight: 600; }', markup: '<div class="price">\n  <strong>{{ plan.price }}</strong>\n</div>' },
    ],
    keptIndent: '    ',
  },
];

for (const item of CASES) {
  test(`${item.name}: wrap then discard restores the file byte for byte`, () => {
    const dir = makeProject({ [item.file]: item.source });
    openSession(dir, ID, 2, item.element);
    const wrapped = wrapElement(dir, { id: ID, count: 2, element: item.element }, {});
    assert.equal(wrapped.file, item.file);
    const text = readFileSync(join(dir, item.file), 'utf8');
    assert.ok(text.includes(`${item.comment} ${ID}`));
    assert.ok(text.includes(`data-live-option="0"`));
    assert.ok(readBackup(dir, ID).original.startsWith(item.startsWith));
    writeFileSync(join(dir, item.file), writeOptions(text, ID, wrapped, item.options));
    assert.deepEqual(checkOptions(dir, ID), { file: item.file, count: 2 });
    const result = discardSet(dir, ID);
    assert.equal(result.verified, 'file');
    assert.equal(readFileSync(join(dir, item.file), 'utf8'), item.source);
    assert.equal(readBackup(dir, ID), null);
  });

  for (const option of [1, 2]) {
    test(`${item.name}: accept option ${option} leaves no scaffolding`, () => {
      const dir = makeProject({ [item.file]: item.source });
      const wrapped = wrapElement(dir, { id: ID, count: 2, element: item.element }, {});
      writeFileSync(join(dir, item.file), writeOptions(readFileSync(join(dir, item.file), 'utf8'), ID, wrapped, item.options));
      const result = acceptOption(dir, ID, option);
      const text = readFileSync(join(dir, item.file), 'utf8');
      assert.doesNotMatch(text, /data-live-|live-set:|@scope/);
      const firstMarkupLine = item.options[option - 1].markup.split('\n')[0];
      const keptLine = text.split('\n').find((line) => line.trim() === firstMarkupLine);
      assert.ok(keptLine, 'kept markup is in the file');
      assert.ok(keptLine.startsWith(item.keptIndent), 'kept markup sits at the original indentation');
      if (item.options[option - 1].css) {
        assert.ok(result.style, 'style lines are reported');
        assert.ok(text.includes(item.options[option - 1].css));
        assert.equal(result.cleanup.length, 1);
      } else {
        assert.equal(result.style, null);
        assert.deepEqual(result.cleanup, []);
        const outside = item.source.split(item.startsWith);
        assert.ok(text.startsWith(outside[0]));
      }
      assert.equal(readBackup(dir, ID), null);
    });
  }
}

test('ready check reports missing options', () => {
  const dir = makeProject({ 'index.html': fixture('page.html') });
  const element = CASES[0].element;
  const wrapped = wrapElement(dir, { id: ID, count: 3, element }, {});
  writeFileSync(join(dir, 'index.html'), writeOptions(readFileSync(join(dir, 'index.html'), 'utf8'), ID, wrapped, CASES[0].options));
  assert.throws(() => checkOptions(dir, ID), (error) => error.code === 'options_incomplete' && error.details.missing.join() === '3');
});

test('several matching elements are reported with file and line, never guessed', () => {
  const dir = makeProject({ 'index.html': fixture('twins.html') });
  const element = pickedElement({ tag: 'button', classes: ['btn'], text: 'Save' });
  assert.throws(() => locateElement(dir, element), (error) => {
    assert.equal(error.code, 'element_ambiguous');
    assert.deepEqual(error.details.candidates.map((c) => `${c.file}:${c.line}`), ['index.html:5', 'index.html:6']);
    return true;
  });
  const chosen = locateElement(dir, element, { file: 'index.html', line: 6 });
  assert.equal(chosen.line, 6);
});

test('a file with a generated header is refused', () => {
  const dir = makeProject({ 'banner.html': fixture('generated.html') });
  const element = pickedElement({ classes: ['banner'], text: 'Built banner' });
  assert.throws(() => locateElement(dir, element, { file: 'banner.html' }), { code: 'file_generated' });
  assert.throws(() => locateElement(dir, element), { code: 'only_in_generated' });
});

test('a git-ignored file is refused', () => {
  const dir = makeProject({ '.gitignore': 'public/built.html\n', 'public/built.html': '<div class="banner">Built banner</div>\n' });
  spawnSync('git', ['init', '-q'], { cwd: dir });
  const element = pickedElement({ classes: ['banner'], text: 'Built banner' });
  assert.throws(() => locateElement(dir, element), { code: 'only_in_generated' });
  assert.throws(() => locateElement(dir, element, { file: 'public/built.html' }), { code: 'file_generated' });
});

test('an element that cannot hold a wrapper is refused', () => {
  const dir = makeProject({ 'index.html': '<table>\n  <tr class="row">\n    <td>One</td>\n  </tr>\n</table>\n' });
  const element = pickedElement({ tag: 'tr', classes: ['row'], text: 'One' });
  assert.throws(() => wrapElement(dir, { id: ID, count: 2, element }, {}), { code: 'element_unwrappable' });
});
