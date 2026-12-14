// A live model qualification over one locally qualified writing. No catalogue
// publication or installation. A replay never admits a run.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { configuration, execute } from '../../../clients/api/sfx-api.mjs';
import { completeWriting, conversationRounds, originalsOf, turnOf } from '../../../live-circuit/circuit/agent/js/frontend-loop.js';
import { W } from '../../../live-circuit/circuit/agent/js/data.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { CIRCUIT, mine, modules, runsDigest, text } from '../compose.mjs';
import { verifyOutcomes } from '../migration.mjs';
import { validateSEJ } from '../validate-sej.mjs';
import { resolveInputs } from '../retained.mjs';
import { fromCalls } from './generate.mjs';
import { graphOf } from './graph.mjs';
import { inventory, latest, qualifyModules } from './modules.mjs';

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/;

// Each invocation can consume a list of prior receipts, then admit at most
// one new round. Never pass a reply file or the observed calls to the service. The
// model reads each source's own lines of the original. A conversation retained from
// before it did is replayed with outlineOnly, as it was asked.
export async function modelTurns({ digest, revision, established = false, action, runs, report }, convert) {
  assert(['ask', 'verify'].includes(action) && runs.every(id => uuid.test(id)) &&
    new Set(runs).size === runs.length && (action === 'ask' || runs.length),
    'Expected ask or verify and unique, ordered run IDs');
  const config = configuration({ auth: 'user' });
  assert.equal(config.endpoint, 'https://api-staging.sidefx.io');
  const role = W.frontend.dock.round;
  const route = '/sfx/v1/circuits/' + encodeURIComponent(role.capability) + '/operations';
  const response = await fetch(config.endpoint + route, { redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + config.token } });
  assert(response.ok, 'Model operation read failed');
  const operation = await response.json();
  const scenario = operation.scenarios.find(s => s.id === role.capability);
  assert(operation.capabilityId === role.capability && scenario?.inputs.some(i => i.contract === role.contract && i.state === 'RESOLVED') &&
    scenario.outcomes.some(o => o.contract === role.outcome && o.terminal), 'Changed model contract');

  const records = [];
  let admitted = false;
  const pending = new Error('Incomplete sequence of model runs');
  const ask = conversationRounds({ digest, revision, established }, async submission => {
    const runId = runs[records.length];
    if (!runId && (action !== 'ask' || admitted)) throw pending;
    if (!runId) admitted = true;
    let output = '';
    const outcome = await execute({ ...(runId ? { runId } : { submission }), timeout: 300000 }, config, {
      out: text => { output += text; },
      err: message => {
        const match = /^\[sfx-api\] Run ([\da-f-]+)/.exec(message);
        if (match && !runId) report({ admitted: match[1] });
      },
    });
    assert(outcome.exitCode === 0 && (!runId || runId === outcome.runId), 'Unverified model run');
    return { runId: outcome.runId, output: JSON.parse(output) };
  }, record => { records.push(record); report(record); });

  const checked = async (given, accepted) => {
    if (records.length) report({ checked: records.at(-1).run, failed: given.failed });
    return ask(given, accepted);
  };
  let value;
  try {
    value = await convert(checked);
  } catch (error) {
    if (error === pending && action === 'ask') return { pending: true, runs: records.map(r => r.run) };
    throw error;
  }
  assert(records.length >= runs.length && (action !== 'verify' || records.length === runs.length), 'Unexpected extra runs');
  return { value, runs: records.map(r => r.run) };
}

// Active files and rehearsals of retired files use the same recorded-call
// path. Check the cheap prerequisites before admitting a paid round.
export async function modelFromCalls(input, { action, runs, report }) {
  const { graph, file, calls } = input;
  assert(!graph.bootstrap.has(file) && !graph.cycle.has(file), 'Cannot convert a startup or cyclic dependency');
  const answer = graph.read(file);
  assert(answer.written?.holes.length === 0, 'Unresolved writing');
  const { original, n: revision } = answer.written;
  // A recorder row has either result or failure. Retained inputs omit the
  // result and valueEvidence observes it again on the retired JavaScript.
  assert(original.kind === 'library' && Object.keys(original.out).length &&
    Object.keys(original.out).every(name => calls.some(c => c.name === name && !Object.hasOwn(c, 'failure'))),
    'Each export needs an observed success before asking the model');
  // The inventory's bulk pass intentionally skips detection. Bind the
  // question to the exact source that fromCalls reads for this file.
  const digest = answer.reading?.digest ?? sha256(text(graph.paths.get(file)));
  return modelTurns({ digest, revision, action, runs, report }, ask => fromCalls(input, ask));
}

export async function qualifyModel(file, action, runs, report, requested, outlineOnly = false) {
  const location = inventory({ includeRetired: true }).get(file);
  assert(location && !inventory().has(file), 'Expected a retired frontend module with observed calls');
  const relative = path.relative(path.join(CIRCUIT, 'retirement'), location).split(path.sep).join('/');
  const installed = JSON.parse(text(path.join(CIRCUIT, relative.slice(0, -3) + '.sej.json')));
  const digest = sha256(text(location));
  validateSEJ(installed);
  assert(installed.file === relative && installed.proof?.original === digest, 'Expected a proven original');
  const pilot = modules().map(id => mine('modules/' + id + '.json')).find(m => m.file === file);
  assert(pilot || installed.boundary.checks.includes('values'), 'Expected a pilot or an exported function');
  const revision = requested ?? (pilot ? installed.written.revision.n : latest);
  assert(pilot ? revision === installed.written.revision.n : Number.isSafeInteger(revision) && revision <= latest,
    'Invalid rule revision for this file');
  const reader = await qualifyModules(revision);
  const options = { action, runs, report };
  if (pilot) {
    const { names, types, failures } = turnOf(pilot.model);
    const source = text(location), answer = reader.read(file, source, { revision, includeSource: false, model: { names, types, failures } });
    assert(answer.written?.holes.length === 0, 'Unresolved writing');
    const result = await modelTurns({ digest, revision, established: true, ...options }, async checked => {
      const { fixtures } = mine('fixtures/' + pilot.id + '.json');
      const originals = outlineOnly ? undefined : originalsOf(source, answer.reading.members, answer.written.trace);
      const module = { ...pilot, ...installed.written, pinned: installed.sources, reading: answer.reading, fixtures, originals };
      const response = await completeWriting(module, reader.mechanics, answer.written, checked);
      if (response.failed) throw Error('Conversion failed: ' + response.failed);
      const sources = response.sources, writing = runsDigest(sources);
      assert.equal(writing, installed.written.revision.digest);
      for (const source of Object.values(sources)) validateSEJ(source, 'source');
      const run = mine('parity/' + pilot.id + '.json').revisions.find(r => r.n === revision && r.holds && r.digest === writing);
      assert(run && run.examples.length === pilot.examples.length, 'Missing parity examples');
      await verifyOutcomes(sources, fixtures, run.examples);
      return { sources: Object.keys(sources).length, writing, retainedExamples: run.examples.length, fixtures: fixtures.length };
    });
    return { file, revision, ...(result.pending ? { pending: true } : result.value), runs: result.runs };
  }
  const { calls } = resolveInputs(installed.evidence).scenario;
  const graph = await graphOf(reader, [file]);
  const result = await modelFromCalls({ reader, graph, file, relative, calls, outlineOnly }, options);
  if (result.pending) return { file, revision, ...result };
  const doc = result.value;
  return { file, revision, sources: doc.written.sources.length, writing: doc.written.revision.digest,
    calls: doc.evidence.examples.length, fixtures: doc.evidence.fixtures.length, runs: result.runs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { values, positionals: [action, file, ...runs] } = parseArgs({
    allowPositionals: true, options: { revision: { type: 'string' }, 'outline-only': { type: 'boolean' } },
  });
  qualifyModel(file, action, runs, record => console.log(JSON.stringify(record)),
    values.revision === undefined ? undefined : Number(values.revision), values['outline-only'])
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
