import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolveConfig } from './config.mjs';
import { detectCsp } from './csp.mjs';
import { fixture, makeProject } from './fixture-kit.mjs';
import { insertOverlay, overlaySource, removeOverlay } from './inject.mjs';
import { statePaths } from './project.mjs';

const SRC = overlaySource('http://127.0.0.1:41234', 'f'.repeat(48));

test('a config in the older shape is converted once to the current schema', () => {
  const dir = makeProject({
    'index.html': '<body></body>',
    'pages/a.html': '<body></body>',
    'pages/skip.html': '<body></body>',
    '.interface/live/config.json': fixture('legacy-config.json'),
  });
  const { config, source } = resolveConfig(dir, {});
  assert.equal(source, 'converted');
  assert.deepEqual(config.entries, [
    { file: 'index.html', anchor: '</body>', place: 'before', syntax: 'html' },
    { file: 'pages/a.html', anchor: '</body>', place: 'before', syntax: 'html' },
  ]);
  const stored = JSON.parse(readFileSync(statePaths(dir).config, 'utf8'));
  assert.equal(stored.schema, 2);
  assert.equal(resolveConfig(dir, {}).source, 'existing');
});

test('an older config with insertAfter and jsx comments keeps its meaning', () => {
  const dir = makeProject({
    'app/layout.tsx': '<html><head></head><body>{children}</body></html>',
    '.interface/live/config.json': JSON.stringify({ files: ['app/layout.tsx'], insertAfter: '<head>', commentSyntax: 'jsx' }),
  });
  assert.deepEqual(resolveConfig(dir, {}).config.entries, [{ file: 'app/layout.tsx', anchor: '<head>', place: 'after', syntax: 'jsx' }]);
});

test('entry files are detected for common frameworks', () => {
  const cases = [
    [{ 'src/app.html': '<body>%sveltekit.body%</body>', 'index.html': '<body></body>' }, 'src/app.html', 'html'],
    [{ 'app/layout.tsx': '<body>{children}</body>' }, 'app/layout.tsx', 'jsx'],
    [{ 'app.vue': '<template><NuxtPage /></template>', 'nuxt.config.ts': '' }, 'app.vue', 'vue'],
    [{ 'src/layouts/Shell.astro': '<body><slot /></body>' }, 'src/layouts/Shell.astro', 'astro'],
    [{ 'index.html': '<body><div id="app"></div></body>' }, 'index.html', 'html'],
  ];
  for (const [files, file, syntax] of cases) {
    const { config, source } = resolveConfig(makeProject(files), {});
    assert.equal(source, 'detected');
    assert.equal(config.entries[0].file, file);
    assert.equal(config.entries[0].syntax, syntax);
  }
  assert.throws(() => resolveConfig(makeProject({ 'README.md': '' }), {}), { code: 'entry_not_found' });
});

test('an entry given on the command line replaces the stored config', () => {
  const dir = makeProject({ 'shell.html': '<html><head></head><body></body></html>' });
  const { config } = resolveConfig(dir, { entry: 'shell.html', after: '<head>' });
  assert.deepEqual(config.entries, [{ file: 'shell.html', anchor: '<head>', place: 'after', syntax: 'html' }]);
  assert.throws(() => resolveConfig(dir, { before: '</body>' }), { code: 'usage' });
});

const INJECTIONS = [
  ['before a closing tag on its own line', 'html', '<html>\n  <body>\n    <main></main>\n  </body>\n</html>\n', '</body>', 'before'],
  ['inline on a one-line page', 'html', '<html><body><div id="app"></div></body></html>', '</body>', 'before'],
  ['after an opening tag', 'html', '<html>\n<head>\n  <title>x</title>\n</head>\n</html>\n', '<head>', 'after'],
  ['in JSX', 'jsx', 'export default function Root({ children }) {\n  return (\n    <html>\n      <body>{children}</body>\n    </html>\n  );\n}\n', '</body>', 'before'],
  ['in a Vue template', 'vue', '<template>\n  <NuxtPage />\n</template>\n', '</template>', 'before'],
  ['with CRLF line ends', 'html', '<html>\r\n  <body>\r\n  </body>\r\n</html>\r\n', '</body>', 'before'],
];

for (const [name, syntax, text, anchor, place] of INJECTIONS) {
  test(`overlay tag is inserted and removed exactly: ${name}`, () => {
    const entry = { file: 'entry', anchor, place, syntax };
    const inserted = insertOverlay(text, entry, SRC);
    assert.equal(inserted.changed, true);
    assert.ok(inserted.text.includes(SRC));
    assert.equal(insertOverlay(inserted.text, entry, SRC).changed, false);
    const moved = insertOverlay(inserted.text, entry, overlaySource('http://127.0.0.1:5', 'a'.repeat(48)));
    assert.equal(moved.text.split('live-overlay:begin').length, 2);
    assert.deepEqual(removeOverlay(inserted.text), { text, removed: 1 });
    assert.equal(removeOverlay(moved.text).text, text);
  });
}

test('a policy that blocks the helper is reported with what to allow', () => {
  const origin = 'http://127.0.0.1:41234';
  const blocking = makeProject({ 'index.html': `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'"></head>` });
  const report = detectCsp(blocking, [{ file: 'index.html' }], origin);
  assert.equal(report.blocking, true);
  assert.deepEqual(report.findings[0].blocks, ['script-src', 'connect-src']);
  assert.deepEqual(report.allow, { 'script-src': origin, 'connect-src': origin });
  const allowing = makeProject({ 'index.html': `<meta http-equiv="content-security-policy" content="script-src 'self' http://127.0.0.1:*; connect-src *">` });
  assert.equal(detectCsp(allowing, [{ file: 'index.html' }], origin).blocking, false);
  const configured = makeProject({ 'index.html': '<body></body>', 'svelte.config.js': 'export default { kit: { csp: { directives: {} } } };' });
  const unknown = detectCsp(configured, [{ file: 'index.html' }], origin);
  assert.equal(unknown.blocking, null);
  assert.equal(unknown.findings[0].file, 'svelte.config.js');
  assert.equal(detectCsp(makeProject({ 'index.html': '<body></body>' }), [{ file: 'index.html' }], origin), null);
});
