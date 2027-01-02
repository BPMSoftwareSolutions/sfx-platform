// Checks the whole life of a MongoDB revision on a MongoDB of your own, before any of it is declared. It changes nothing else and decides nothing.
// The circuits are the features' own. Each provider runs the program its binding declares, on the SDA kernel's Python source, against a real MongoDB.
// Two things are stood in for: who is asking, which the identity database answers, and the vault, which hands a local connection.
//   docker run -d --rm --name check-mongodb -p 127.0.0.1:27117:27017 mongo:8.0
//   SDA_PYTHON=<scenario-driven-architecture>/languages/python/src PYTHON=<a python with pymongo 4.20.3> \
//   node --import ./tools/frontend-kernel/register.mjs tools/estate-changes/invoke-from-mongodb/check-locally.mjs [mongodb://127.0.0.1:27117]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { casesIn } from '../../../live-circuit/circuit/agent/js/feature-cases.js';
import { openSej } from '../../../live-circuit/circuit/kernel/js/open-sej.js';
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

const ROOT = new URL('../../../', import.meta.url), HERE = fileURLToPath(new URL('./', import.meta.url)), TOOLS = 'tools/page-circuits/';
const read = (/** @type {string} */ f) => fs.readFileSync(new URL(f, ROOT), 'utf8'), same = (/** @type {any} */ a, /** @type {any} */ b) => canonical(a) === canonical(b);
const { SDA_PYTHON, PYTHON = 'python3' } = process.env;
if (!SDA_PYTHON) throw Error('Name the SDA kernel’s Python source in SDA_PYTHON.');
const server = (process.argv[2] ?? 'mongodb://127.0.0.1:27117').replace(/\/$/, ''), CALLER = 'sfx-mongodb-project-caller-port.v1', GRAPH = 'sfx-held-graph-run-port.v1';
const world = { uri: `${server}/check${Date.now()}`, people: 1, /** @type {any} */ bend: null, /** @type {any} */ cut: null };
let checks = 0; const held = (/** @type {string} */ what, /** @type {any} */ is) => { assert.ok(is, what); checks++; console.log('ok   ' + what); };

/** Runs one circuit as the page tools do, with what answers its providers. */
async function circuit(/** @type {string} */ file, /** @type {any} */ given, /** @type {any} */ answers) {
  const { call, construct } = JSON.parse(read(file)).module.original;
  return (await openSej((file.startsWith(TOOLS) ? '../../' + file : file.replace('live-circuit/circuit/', ''))))[call](...construct[0].params.map((/** @type {any} */ p) => given[p.name]), answers);
}
const prepared = (/** @type {string} */ id, /** @type {any} */ extra = {}) => circuit(`${TOOLS}${id}.sej.json`, { dependencyDigest: '1'.repeat(64), providerDigest: '2'.repeat(64), replaces: null, ...extra }, {});
const bindings = [await prepared('held-graph-provider'), ...await Promise.all(['keep', 'read', 'head', 'relate'].map((operation) => prepared('mongodb-project-providers', { operation })))].map((p) => JSON.parse(p.binding));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'revision-check-')); fs.writeFileSync(path.join(folder, 'bindings.json'), JSON.stringify(bindings));
const kernel = spawn(PYTHON, [path.join(HERE, 'local-providers.py'), path.join(folder, 'bindings.json'), SDA_PYTHON], { stdio: ['pipe', 'pipe', 'inherit'] }), /** @type {any[]} */ waiting = [];
createInterface({ input: kernel.stdout }).on('line', (l) => waiting.shift()(JSON.parse(l)));
const ask = (/** @type {string} */ port, /** @type {any} */ sent) => new Promise((ok, no) => { waiting.push((/** @type {any} */ a) => ('stopped' in a ? no(Error(a.stopped)) : ok(a.answer))); kernel.stdin.write(JSON.stringify({ port, sent }) + '\n'); });
const person = { answered: true, person: '00000000-0000-4000-8000-000000000001' };
const opened = (/** @type {any} */ context) => ({ contractId: 'vault-credential-result.v1', status: 'READ', value: world.uri, context });

/** One press of a tool, its providers answering. */
function press(/** @type {string} */ id, /** @type {any} */ given) {
  let calls = 0; const file = `${TOOLS}${id}.sej.json`, { original, sources } = JSON.parse(read(file)).module, steps = sources[original.out[original.call]].steps;
  return circuit(file, given, Object.fromEntries(steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.provider, async (/** @type {any} */ request) => {
    if (s.provider === CALLER) return { ...person, people: world.people };
    if (world.cut === ++calls) throw Error('INTERRUPTED');
    const { state, ...answer } = await ask(s.provider, s.provider === GRAPH ? { request, state: null } : opened({ request, state: null, credentialReference: 'SFX_PROJECT_STORE_MONGODB' }));
    return world.bend?.(s.provider, answer) ?? answer;
  }])));
}

/** The declaration the writer writes for the runner, run as its own operations say. Its start reads the vault, so the start is stood in for. */
const writer = casesIn(read('live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature')).find((c) => c.label === 'A circuit that runs a declaration from MongoDB');
let reads = 0; const written = await circuit('live-circuit/circuit/agent/js/prepare-capability-declaration.sej.json', writer.given, { 'read-declared-capability-document': async () => [writer.answers.selected, writer.answers.store][reads++] });
const [scenario] = JSON.parse(written.activate).document.scenarios, ports = new Map(scenario.portBindings.map((/** @type {any} */ p) => [p.portId, p]));
async function declared(/** @type {any} */ root, /** @type {string[]} */ log) {
  let input = root;
  for (const o of scenario.operations) {
    const { platformCapabilityId: port, configuration } = ports.get(o.portId), name = o.operationId.split('.').pop();
    const call = async (/** @type {any} */ v) => {
      if (name.startsWith('start-') && name !== 'start-sealed') return { vault: 'v', keyReference: 'k', keyService: 's' };
      if (port === 'sda-authority-transformation-port.v1') return evaluate(configuration.expression, { input: v, root });
      if (port === 'sfx-vault-reference-open-port.v1') { log.push('open ' + v.credentialReference); return opened(v.context); }
      if (port === CALLER) return { ...person, people: world.people, state: v.context.state };
      log.push(port + (JSON.stringify(v).includes(world.uri) ? ' with the connection' : '')); return ask(port, v);
    };
    if (o.kind !== 'for-each') input = await call(input);
    else { const rows = o.collectionValuePath ? input[o.collectionValuePath] : input; input = []; for (const r of rows) input.push(await call(r)); }
  }
  return input;
}

try {
  const source = JSON.parse(read('docs/maintenance/evidence/2027-01-02/mongodb-invocation/source-runs.json')), id = source.capability.split('/')[1];
  const pilot = casesIn(read(`${TOOLS}features/prepare-mongodb-revision.feature`)).find((c) => c.label === 'The pilot, pinned'), { keep } = await circuit(`${TOOLS}prepare-mongodb-revision.sej.json`, pilot.given, {});
  const invoke = (/** @type {string} */ stands, /** @type {any} */ run = source.runs[1]) => press('invoke-capability-from-mongodb', { capabilityId: id, stands, given: run.input });
  const all = async (/** @type {string} */ stands) => { for (const run of source.runs) { const r = await invoke(stands, run); held(`${stands}: ${run.fixture} answers as the source did`, r.status === 'RAN' && same(r.outcome, run.outcome)); } };
  const open = (/** @type {string} */ branch, /** @type {any} */ version = null) => press('open-project-version', { asks: 'files', project: keep.project, branch, version });
  const select = (/** @type {string} */ does, /** @type {any} */ revision, /** @type {any} */ stands, /** @type {any[]} */ runs = []) => press('select-mongodb-revision', { capabilityId: id, does, opened: revision, stands, runs });

  for (const at of [2, 3, 4, 5]) { world.cut = at; await assert.rejects(press('keep-project-version', keep), /INTERRUPTED/); } world.cut = null;
  const kept = await press('keep-project-version', keep); held('interrupted at four places and sent again, the candidate is kept with its 21 relationships', kept.status === 'KEPT' && kept.uses.kept && kept.uses.facts === 21);
  const again = await press('keep-project-version', keep); held('sent again, nothing is added', again.added === 0 && again.version === kept.version && again.stands.generation === 1);
  held('nothing is selected, so nothing runs', (await invoke('selected')).status === 'NOT_SELECTED');
  await all('candidate');
  const candidate = await open('candidate'), runs = []; held('the candidate is read back byte for byte', keep.files.every((/** @type {any} */ f) => candidate.files.some((/** @type {any} */ x) => x.path === f.path && x.text === f.text)));
  for (const run of source.runs) { const r = await invoke('candidate', run); runs.push({ fixture: run.fixture, source: { run: run.run, outcome: run.outcome }, target: { run: null, status: r.status, version: r.revision.version, outcome: r.outcome } }); }
  held('a case nobody ran holds the candidate', (await select('select', candidate, null, runs.slice(1))).status === 'HELD');
  const first = await press('keep-project-version', (await select('select', candidate, null, runs)).keep); held('selected, it names the same files', first.status === 'KEPT' && first.manifest === kept.manifest);
  await all('selected');
  held('a selection from a revision that no longer stands moves nothing', (await press('keep-project-version', { ...(await select('select', candidate, null, runs)).keep, expected: 'sha256:' + '1'.repeat(64) })).status === 'MOVED');
  for (const [code, bend] of /** @type {[string, any][]} */ ([['RUN_NOT_COMPLETED', { disposition: 'suspended' }], ['ROOT_NOT_REACHED', { scenarios: [] }], ['RUN_NOT_ANSWERED', { answered: false }]])) { world.bend = (/** @type {string} */ p, /** @type {any} */ a) => (p === GRAPH ? { ...a, ...bend } : a); const r = await invoke('selected'); held(`${code}: an unfinished run gives no answer`, r.code === code && r.outcome === null); } world.bend = null;
  const { uri } = world; world.uri = 'mongodb://127.0.0.1:1/none'; const away = await invoke('selected'); held('MongoDB away, nothing runs: ' + away.code, away.status === 'UNAVAILABLE' && away.outcome === null); world.uri = uri;
  const out = await press('keep-project-version', (await select('withdraw', null, first.version)).keep); held('withdrawn, nothing runs', (await invoke('selected')).code === 'REVISION_WITHDRAWN');
  const back = await press('keep-project-version', (await select('restore', await open('selected', first.version), out.version)).keep); held('restored, it names the same files', back.manifest === first.manifest && back.stands.generation === 3);
  await all('selected');
  for (const run of source.runs) { /** @type {string[]} */ const log = []; const r = await declared({ capabilityId: id, stands: 'selected', given: run.input }, log); held(`as declared: ${run.fixture} answers as the source did`, r.status === 'RAN' && same(r.outcome, run.outcome)); held('  the step that runs it is handed no connection', log.at(-1) === GRAPH); }
  world.people = 2; /** @type {string[]} */ const log = []; const refused = await declared({ capabilityId: id, stands: 'selected', given: source.runs[1].input }, log); held('as declared: nobody named, and MongoDB is not opened', refused.status === 'REFUSED' && same(log, ['open SFX_IDENTITY_DATABASE'])); world.people = 1;
  const graph = JSON.parse(keep.files.find((/** @type {any} */ f) => f.path === 'declaration.json').text), rules = JSON.parse(keep.files.find((/** @type {any} */ f) => f.path === 'bindings.json').text).providers.flatMap((/** @type {any} */ b) => b.operations.map((/** @type {string} */ o) => ({ mechanicId: o, providerProfileId: b.provider, providerProfileDigest: b.digest, implementationRef: b.provider })));
  for (const port of ['sda-embodiment-plan-port.v1', 'sfx-mongodb-project-read-port.v1', 'generic-capability-invocation.v1']) { const reaching = structuredClone(graph); reaching.interfaceAuthority.portBindings[0].platformCapabilityId = port; await assert.rejects(ask(GRAPH, { request: { run: { ...reaching, input: {} }, bindings: rules }, state: null }), /OVERLAY_BINDING_MISSING/); held('a declaration can’t reach ' + port, true); }
  console.log(`${checks} checks hold. The database ${uri.split('/').pop()} is left for you to look at.`);
} finally { kernel.stdin.end(); fs.rmSync(folder, { recursive: true }); }
