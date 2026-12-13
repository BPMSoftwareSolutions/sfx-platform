// A live model qualification over one locally qualified writing. No catalogue
// publication or installation. A replay never admits a run.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configuration, execute } from '../../../clients/api/sfx-api.mjs';
import { completeWriting, conversationRounds, turnOf } from '../../../live-circuit/circuit/agent/js/frontend-loop.js';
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

export async function qualifyModel(file, action, runs, report) {
  assert(['ask', 'verify'].includes(action) && runs.every(id => uuid.test(id)) &&
    new Set(runs).size === runs.length && (action === 'ask' || runs.length),
    'Use model.mjs ask|verify folder/file.js [prior run IDs in order]');
  const location = inventory({ includeRetired: true }).get(file);
  assert(location && !inventory().has(file), 'Expected a retired frontend module with observed calls');
  const relative = path.relative(path.join(CIRCUIT, 'retirement'), location).split(path.sep).join('/');
  const installed = JSON.parse(text(path.join(CIRCUIT, relative.slice(0, -3) + '.sej.json')));
  const digest = sha256(text(location));
  validateSEJ(installed);
  assert(installed.file === relative && installed.proof?.original === digest, 'Expected a proven original');
  const pilot = modules().map(id => mine('modules/' + id + '.json')).find(m => m.file === file);
  assert(pilot || installed.boundary.checks.includes('values'), 'Expected a pilot or an exported function');
  const revision = pilot ? installed.written.revision.n : latest;
  const reader = await qualifyModules(revision), graph = pilot ? null : await graphOf(reader, [file]);
  const share = pilot && turnOf(pilot.model);
  const answer = pilot ? reader.read(file, text(location), { revision, includeSource: false,
    model: { names: share.names, types: share.types, failures: share.failures } }) : graph.write(file).answer;
  assert(answer.written?.holes.length === 0, 'Unresolved writing');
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
  let admitted = false, pending = false;
  const ask = conversationRounds({ digest, revision }, async submission => {
    const runId = runs[records.length];
    if (!runId && (action !== 'ask' || admitted)) { pending = true; return; }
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
  let result;
  try {
    if (pilot) {
      const { fixtures } = mine('fixtures/' + pilot.id + '.json');
      const module = { ...pilot, ...installed.written, pinned: installed.sources, reading: answer.reading, fixtures };
      const response = await completeWriting(module, reader.mechanics, answer.written, checked);
      if (response.failed) throw Error('Conversion failed: ' + response.failed);
      const sources = response.sources, writing = runsDigest(sources);
      assert.equal(writing, installed.written.revision.digest);
      for (const source of Object.values(sources)) validateSEJ(source, 'source');
      const run = mine('parity/' + pilot.id + '.json').revisions.find(r => r.n === revision && r.holds && r.digest === writing);
      await verifyOutcomes(sources, fixtures, run.examples);
      result = { sources: Object.keys(sources).length, writing, retainedExamples: run.examples.length, fixtures: fixtures.length };
    } else {
      const { calls } = resolveInputs(installed.evidence).scenario;
      const doc = await fromCalls({ reader, graph, file, relative, calls }, checked);
      result = { sources: doc.written.sources.length, writing: doc.written.revision.digest,
        calls: doc.evidence.examples.length, fixtures: doc.evidence.fixtures.length };
    }
  } catch (error) {
    if (pending && action === 'ask') return { pending, runs: records.map(r => r.run) };
    throw error;
  }
  assert(records.length >= runs.length && (action !== 'verify' || records.length === runs.length), 'Unexpected extra runs');
  return { file, revision, ...result, runs: records.map(r => r.run) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [action, file, ...runs] = process.argv.slice(2);
  qualifyModel(file, action, runs, record => console.log(JSON.stringify(record)))
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
