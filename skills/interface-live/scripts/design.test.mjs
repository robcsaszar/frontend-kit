import assert from 'node:assert/strict';
import test from 'node:test';
import { loadDesign, parseYamlSubset } from './design.mjs';
import { makeProject } from './fixture-kit.mjs';
import { startHelper } from './server.mjs';

const TOKEN = 'd'.repeat(48);

const DESIGN_MD = `---
name: "Fixture"
colors:
  # brand
  primary: "oklch(60% 0.2 260)"   # the main hue
  ink: '#1a1c20'
  link: "{colors.primary}"
typography:
  body:
    fontFamily: "\\"Inter\\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
rounded:
  sm: 4px
spacing:
  base: "8px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
---

## Overview
Text that is not parsed.
`;

test('the frontmatter parser reads nested maps, quoted strings, numbers and lists', () => {
  const text = [
    'name: "Quoted \\"name\\" with # hash"',
    "single: 'it''s fine'",
    'plain: value with spaces # comment',
    'count: 12',
    'flag: true',
    'nested:',
    '  deeper:',
    '    leaf: "x"',
    '  sibling: 2',
    'list:',
    '  - one',
    '  - "two, still one item"',
    'flow: [a, "b c", 3]',
    'empty:',
  ].join('\n');
  const { value, problems } = parseYamlSubset(text);
  assert.deepEqual(problems, []);
  assert.deepEqual(value, {
    name: 'Quoted "name" with # hash',
    single: "it's fine",
    plain: 'value with spaces',
    count: 12,
    flag: true,
    nested: { deeper: { leaf: 'x' }, sibling: 2 },
    list: ['one', 'two, still one item'],
    flow: ['a', 'b c', 3],
    empty: null,
  });
});

test('a malformed block is reported by key and the rest is still read', () => {
  const text = [
    'colors:',
    '  good: "#fff"',
    '  broken: "unclosed',
    'typography:',
    '  body:',
    '    fontSize: 16px',
    '      stray: indented',
    '  - not a key',
    'anchors: &a value',
    'tail: kept',
  ].join('\n');
  const { value, problems } = parseYamlSubset(text, 2);
  assert.equal(value.colors.good, '#fff');
  assert.equal(value.tail, 'kept');
  assert.equal(value.typography.body.fontSize, '16px');
  const keys = problems.map((item) => item.key);
  assert.ok(keys.includes('colors.broken'));
  assert.ok(keys.includes('typography.body.fontSize'));
  assert.ok(keys.includes('anchors'));
  assert.equal(problems.find((item) => item.key === 'colors.broken').line, 4);
});

test('the design context combines DESIGN.md frontmatter and the sidecar', () => {
  const sidecar = JSON.stringify({
    components: [{ name: 'Primary button', refersTo: 'button-primary', description: 'Main action' }, { name: 'Toast', description: 'Short notice' }],
    extensions: { typographyMeta: { body: { displayName: 'Body', purpose: 'Running text' } }, colorMeta: { primary: { displayName: 'Blue' } } },
  });
  const data = loadDesign(makeProject({ 'DESIGN.md': DESIGN_MD, '.interface/design.json': sidecar }));
  assert.equal(data.present, true);
  assert.deepEqual(data.sources, { design: 'DESIGN.md', sidecar: '.interface/design.json' });
  assert.deepEqual(data.colors.map((color) => [color.name, color.resolved]), [['primary', 'oklch(60% 0.2 260)'], ['ink', '#1a1c20'], ['link', 'oklch(60% 0.2 260)']]);
  assert.equal(data.colors[0].displayName, 'Blue');
  assert.deepEqual(data.typography[0], { name: 'body', displayName: 'Body', purpose: 'Running text', fontFamily: '"Inter", sans-serif', fontSize: '16px', fontWeight: '400', lineHeight: null, letterSpacing: null });
  assert.deepEqual(data.rounded, [{ name: 'sm', value: '4px', resolved: '4px' }]);
  assert.deepEqual(data.components.map((item) => [item.name, item.description]), [['button-primary', 'Main action'], ['Toast', 'Short notice']]);
  assert.deepEqual(data.problems, []);
});

test('missing files and a broken sidecar are reported, not thrown', () => {
  const none = loadDesign(makeProject({}));
  assert.equal(none.present, false);
  assert.equal(none.createWith, 'interface-init');
  const broken = loadDesign(makeProject({ 'docs/DESIGN.md': '# No frontmatter\n', '.interface/design.json': '{oops' }));
  assert.equal(broken.sources.design, 'docs/DESIGN.md');
  assert.deepEqual(broken.problems.map((item) => item.key).sort(), ['.interface/design.json', 'docs/DESIGN.md']);
});

test('the design route serves parsed data only, behind the token', async (t) => {
  const helper = await startHelper({ project: makeProject({ 'DESIGN.md': DESIGN_MD }), token: TOKEN });
  t.after(helper.stop);
  assert.equal((await fetch(`${helper.origin}/design`)).status, 401);
  const response = await fetch(`${helper.origin}/design?t=${TOKEN}`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /json/);
  const body = await response.text();
  assert.doesNotMatch(body, /Text that is not parsed|## Overview|---/);
  const data = JSON.parse(body);
  assert.equal(data.colors.length, 3);
  assert.equal(data.name, 'Fixture');
  assert.equal((await fetch(`${helper.origin}/DESIGN.md?t=${TOKEN}`)).status, 404);
});
