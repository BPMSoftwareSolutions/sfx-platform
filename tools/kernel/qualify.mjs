// Focused qualification of the writing rules. Only this explicit suite needs
// the pinned parser download. Installed SEJ and its fixtures run offline.
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, rmSync, truncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { startLibrary } from './start.mjs';
import { qualifyTools } from './writing.mjs';

const { read } = await qualifyTools();
function write(source, revision = 124) {
  return read('tools/checks/lookup.mjs', source, {
    revision, includeSource: false, model: { names: {}, failures: [], types: {} },
  }).written;
}

test('literal map callbacks keep their index, order and enclosing state', () => {
  const w = write(`export function scan() {
    let sum = 0;
    const values = [3, 1, 2].map((x, i) => { sum += x + i; return sum; });
    return { values, sum };
  }`, 121);
  assert.deepEqual(w.holes, []);
  assert.deepEqual(startLibrary(w).scan(), { values: [3, 5, 9], sum: 9 });
});

test('module-relative constants are read once and initialization preserves Node failures', t => {
  const dir = mkdtempSync(join(tmpdir(), 'sej-library-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const url = pathToFileURL(join(dir, 'lookup.mjs')).href;
  const file = join(dir, 'data.json');
  const w = write(`
    import { readFileSync } from 'node:fs';
    const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8'));
    export const title = data.title;
    export function getTitle() { return data.title; }
  `);
  assert.deepEqual(w.holes, []);
  assert.throws(() => startLibrary(w), /module URL/);
  assert.throws(() => startLibrary(w, { url }), { code: 'ENOENT' });
  copyFileSync(new URL('../../.sej.schema.json', import.meta.url), file);
  const runs = [], library = startLibrary(w, { url, runs });
  truncateSync(file);
  assert.equal(library.title, 'SideFX SEJ document');
  assert.equal(library.getTitle(), library.title);
  assert.equal(library.getTitle(), library.title);
  assert.equal(runs.filter(r => r.source === w.app.ports[w.original.initialize.port].source).length, 1);
  assert.throws(() => startLibrary(w, { url }), SyntaxError);
});

test('literal pattern tables keep flags and first-match order and reject stateful patterns', () => {
  const source = `
    export const routes = [{ match: /^a/i, name: 'initial' }, { match: /bc$/, name: 'ending' }];
    export function label(text) { return routes.find(row => row.match.test(text))?.name ?? ''; }
  `;
  assert.ok(write(source, 123).holes.length);
  const w = write(source);
  assert.deepEqual(w.holes, []);
  const library = startLibrary(w, { url: import.meta.url });
  assert.deepEqual(library.routes.map(row => row.match), [/^a/i, /bc$/]);
  assert.equal(library.label('Abc'), 'initial');
  assert.equal(library.label('bc'), 'ending');
  assert.equal(library.label('x'), '');
  for (const flag of ['g', 'y']) assert.ok(write(source.replace('/^a/i', '/^a/' + flag)).holes.length);
});
