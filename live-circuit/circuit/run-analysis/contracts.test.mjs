// Run analysis's page (/circuit/run-analysis), held to its own registry and contracts: every file of its own is registered once, every file
// the page reaches is served (web-assets.mjs) and no kept evidence is, every document holds its contract, every read the catalogue names has
// an answer contract that resolves, and the workspace adapter forwards each read's route to the API host and refuses what the read does not
// take. Driven by the registry, the data and the contracts: no expected word, value or count is typed here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdir, readFile } from 'node:fs/promises';
import { R, contracts, answers, registry, holds } from './js/data.js';
import { runAnalysisRoute, engineeringRoute, declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { CIRCUIT_FILES } from '../web-assets.mjs';

const here = new URL('./', import.meta.url);
/** Every file under a folder of the page's own, as a path from the page's folder. @param {string} dir @returns {Promise<string[]>} */
async function filesOf(dir) {
  const out = [];
  for (const e of await readdir(new URL(dir, here), { withFileTypes: true })) {
    const p = `${dir}${e.name}`;
    if (e.isDirectory()) out.push(...await filesOf(`${p}/`));
    else out.push(p);
  }
  return out;
}

test('every file of the page\'s own data and contracts is registered once, and every file the registry names is there', async () => {
  const listed = [...registry.documents.map((/** @type {any} */ d) => d.file), ...registry.contracts];
  assert.equal(new Set(listed).size, listed.length, 'no file is registered twice');
  const own = [...await filesOf('data/'), ...await filesOf('contracts/')];
  assert.deepEqual([...own].sort(), [...listed].sort());
  assert.equal(new Set(registry.documents.map((/** @type {any} */ d) => d.as)).size, registry.documents.length, 'each document is one thing');
});

test('every document holds the contract it names', async () => {
  assert.deepEqual(holds(contracts, 'registry.json', registry), []);
  for (const d of registry.documents) assert.deepEqual(holds(contracts, d.file, JSON.parse(await readFile(new URL(d.file, here), 'utf8'))), [], d.file);
  // R is the registry's documents, and the profiles code is drawn in, read where look.json `languages` says they are kept.
  assert.deepEqual(Object.keys(R).sort(), [...registry.documents.map((/** @type {any} */ d) => d.as), 'languages'].sort());
});

test('every file the page reaches is served at its address, and no kept evidence is', async () => {
  const served = new Map([...CIRCUIT_FILES].map(([route, [file]]) => [file, route]));
  for (const f of ['registry.json', ...registry.documents.map((/** @type {any} */ d) => d.file), ...registry.contracts, ...await filesOf('js/')]) {
    assert.equal(served.get(`run-analysis/${f}`), `/circuit/run-analysis/${f}`, f);
  }
  const page = [...CIRCUIT_FILES].find(([route]) => route === '/circuit/run-analysis');
  assert.equal(page?.[1][0], 'run-analysis.html');
  assert.equal(served.get('run-analysis.css'), '/circuit/run-analysis.css');
  // The page's modules reach only what is served: every relative import resolves to a served file.
  for (const f of await filesOf('js/')) {
    const text = await readFile(new URL(f, here), 'utf8');
    for (const [, spec] of text.matchAll(/^import [^;]*? from '(\.[^']+)'/gm)) {
      const target = new URL(spec, new URL(f, here)).pathname.replace(/^.*\/live-circuit\/circuit\//, '');
      assert(served.has(target), `${f} imports ${spec}, which is not served`);
    }
  }
  for (const [route, [file]] of CIRCUIT_FILES) assert(!/scenes\.json|design\//.test(file), `${route} serves kept evidence (${file})`);
});

test('every read the catalogue names has an answer contract, and every command it names says what follows once it is published', () => {
  for (const r of R.commands.catalogue.reads) {
    if (r.answers) assert(answers.get(r.id), `${r.id}'s answer contract resolves`);
    assert(/^\/workspace\//.test(r.route), r.id);
  }
  // The routes are never runs/..., which a run's address would also match.
  for (const r of R.commands.catalogue.reads) assert(!/^\/workspace\/runs\//.test(r.route), r.id);
  for (const id of Object.keys(R.surface.platform.why)) assert([...R.commands.catalogue.reads, ...R.commands.catalogue.runs].some((/** @type {any} */ x) => x.id === id), `${id} is a command the catalogue names`);
  for (const x of [...R.commands.catalogue.reads, ...R.commands.catalogue.runs]) assert(R.surface.platform.why[x.id], `${x.id} says what follows once it is published`);
});

/** A read's route with its slots filled from the data: a grain, an object, a source, an ID, a digest. @param {string} route */
const filled = (route) => route
  .replace('{grain}', R.grains.order[0]).replace('{name}', 'schema_name.object_name').replace('{source}', 'lease')
  .replace('{id}', '00000000-0000-0000-0000-000000000000').replace('{digest}', '0'.repeat(64));

test('the workspace adapter forwards each read to its host route, and refuses a parameter the read does not take', async () => {
  for (const r of R.commands.catalogue.reads) {
    const path = filled(r.route);
    const search = r.id === 'read-run-grain' ? `?${new URLSearchParams({ query: JSON.stringify({ scope: 'all' }) })}` : r.id === 'find-run-request' ? '?correlation=c-1' : '';
    const host = runAnalysisRoute(path, search) ?? engineeringRoute(path, search);
    assert.equal(host, `/sfx/v1${path.slice('/workspace'.length)}${search}`, r.id);
    // Through the adapter itself, as both apps call it: the route leaves, nothing else.
    /** @type {string[]} */
    const asked = [];
    const res = await declaredWorkspaceResponse(new URL(`https://app.invalid${path}${search}`), 'GET', async (/** @type {string} */ to) => { asked.push(to); return Response.json({}); });
    assert.equal(res.status, 200, r.id);
    assert.deepEqual(asked, [host], r.id);
    // A parameter the read does not take is refused before it leaves.
    const refused = await declaredWorkspaceResponse(new URL(`https://app.invalid${path}${search ? `${search}&` : '?'}extra=1`), 'GET', async () => { throw new Error('left the client'); });
    assert.equal(refused.status, 400, `${r.id} refuses a parameter it does not take`);
  }
  // A grain's query is a JSON object, or nothing leaves.
  for (const query of ['', 'not json', '[]', 'null', '1']) assert.equal(runAnalysisRoute(`/workspace/run-grains/${R.grains.order[0]}`, `?${new URLSearchParams({ query })}`), null, query);
  assert.equal(runAnalysisRoute(`/workspace/run-grains/${R.grains.order[0]}`, ''), null);
  assert.equal(runAnalysisRoute('/workspace/run-grains/NOT-A-GRAIN', `?${new URLSearchParams({ query: '{}' })}`), null);
  assert.equal(runAnalysisRoute('/workspace/run-requests', ''), null, 'a request is found by a correlation or a key');
  assert.equal(runAnalysisRoute('/workspace/run-diagnostics/lease', '?from=yesterday'), null);
  assert.equal(runAnalysisRoute('/workspace/run-investigations/i-1', '?version=0'), null);
  assert.equal(runAnalysisRoute('/workspace/conversations', ''), undefined, 'another page\'s route is not Run analysis\'s');
});
