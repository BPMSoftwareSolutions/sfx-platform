// Compare observed JSON calls with the original exports and the same stand-in
// both clients boot. The writer supplies executable forms and their trace.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { createKernel } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { standIn } from '../../../live-circuit/circuit/kernel/js/stand-in.js';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { preview } from '../../../live-circuit/circuit/sej/js/sej.js';
import { CIRCUIT, KERNEL, runsDigest, text } from '../compose.mjs';
import { verifyOutcomes } from '../migration.mjs';
import { documentOf } from '../retire.mjs';

const hash = value => sha256(canonical(value));
const digest = value => typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value);
const filename = /^(?:[a-z][a-z0-9-]*\/)*[a-z][a-z0-9-]*\.js$/;

function jsonCopy(value, where) {
  const encoded = JSON.stringify(value);
  assert.ok(typeof encoded === 'string', where + ': expected JSON');
  const copy = JSON.parse(encoded);
  assert.ok(isDeepStrictEqual(copy, value), where + ': expected JSON');
  return copy;
}

function observe(api, name, args, identity, callbacks) {
  const copy = structuredClone(args);
  const actual = [...copy];
  for (const i of Object.values(callbacks ?? {})) {
    assert.ok(Number.isSafeInteger(i) && i >= 0 && i < args.length);
    assert.deepEqual(args[i], { $callback: i });
    actual[i] = () => { throw Error('Unexpected callback invocation'); };
  }
  let value;
  try {
    value = typeof api[name] === 'function' ? api[name](...actual) : api[name];
  } catch (error) {
    assert.ok(typeof error?.message === 'string', name + ': no error message');
    return { error: error.message };
  } finally {
    assert.ok(isDeepStrictEqual(copy, args), name + ': changed its arguments');
  }
  for (const [key, i] of Object.entries(callbacks ?? {})) {
    assert.ok(Object.hasOwn(value, key) && value[key] === actual[i], name + ': callback identity changed');
    value = { ...value, [key]: args[i] };
  }
  const observation = { value: jsonCopy(value, name + ' result') };
  if (identity) observation.argument = value && typeof value === 'object' ? copy.indexOf(value) : -1;
  return observation;
}

function pureSources(sources) {
  const active = new Set();
  const checked = new Set();
  function visit(id) {
    assert.ok(Object.hasOwn(sources, id) && !active.has(id), 'Missing or cyclic source: ' + id);
    if (checked.has(id)) return;
    const source = sources[id];
    assert.equal(source.id, id);
    active.add(id);
    for (const step of source.steps) {
      assert.ok(!step.provider && !step.statement && !step.carrier, 'Effect in pure source: ' + id);
      if (step.runs) visit(step.runs);
    }
    active.delete(id);
    checked.add(id);
  }
  Object.keys(sources).forEach(visit);
}

// An inner scenario is executed inside the real caller run. Its input can be
// recovered from the executed prefix and the same expression evaluator.
function collect(sources, fixtures, id, given, run, from) {
  const source = sources[id];
  const outcome = source.outcomes.find(outcome => outcome.id === run?.outcome);
  assert.ok(outcome && !run.caught, 'No completed outcome: ' + id);
  assert.ok(['success', 'failure'].includes(outcome.classification), 'Unclassified outcome: ' + id);
  const key = id + '#' + outcome.id;
  if (!fixtures.has(key)) fixtures.set(key, {
    source: id, given, answers: {}, label: key, from, expect: { outcome: outcome.id },
  });

  const input = { ...given };
  const named = Object.fromEntries((source.named ?? []).map(item => [item.id, item]));
  for (const [i, step] of source.steps.entries()) {
    const observed = run.steps[i];
    if (step.runs) {
      const request = step.expression ? preview(step.expression, { input }, named) : { value: { ...input } };
      assert.ok(request.value && typeof request.value === 'object' && !Array.isArray(request.value), 'Invalid scenario input: ' + id);
      collect(sources, fixtures, step.runs, request.value, observed.run, from);
      input[step.name] = observed.run.result;
    } else {
      input[step.name] = observed.value;
    }
  }
  return outcome;
}

/**
 * Prepare one pure module's candidate in memory. Calls contain JSON arguments,
 * observation provenance, and optionally the recorded return value.
 * An approval, when provided, must already name the three exact digests.
 */
export async function valueEvidence({ file, relative, answer, authority, bundleDigest, callers, imports = [], calls, approved }) {
  assert.ok(filename.test(relative) && !relative.startsWith('retirement/'), 'Invalid module path');
  assert.ok(answer?.file === file && answer.command === 'read-code-into-circuit', 'Wrong reading');
  const { app, original, sources, trace, holes, n } = answer.written ?? {};
  assert.ok(original?.kind === 'library' && original.construct?.length && holes?.length === 0, 'Incomplete pure writing');
  assert.ok(original.construct.every(entry => ['function', 'value'].includes(entry.type)
    && entry.params.every(param => param.mode === 'value')), 'Unsupported pure boundary');
  assert.ok(authority?.id && digest(authority.canonical ?? authority.digest) && digest(bundleDigest), 'Missing writer identity');
  assert.ok(isDeepStrictEqual(answer.authority, authority), 'Reading authority changed');
  assert.ok(Array.isArray(imports) && Array.isArray(calls) && calls.length > 0, 'Missing calls');
  assert.ok(callers && Object.keys(callers).length, 'Missing caller boundary');
  const names = Object.keys(original.out);
  for (const exports of Object.values(callers)) {
    assert.ok(Array.isArray(exports) && exports.length && exports.every(name => names.includes(name)), 'Invalid caller boundary');
  }
  const ports = new Map(original.construct.map(entry => [entry.port, entry]));
  assert.ok(names.every(name => calls.some(call => call.name === name)), 'Missing observed export');
  assert.ok(Object.keys(sources).every(id => trace[id]?.length), 'Missing form trace');
  pureSources(sources);

  const active = path.join(CIRCUIT, relative);
  const retired = path.join(CIRCUIT, 'retirement', relative);
  assert.notEqual(existsSync(active), existsSync(retired), 'Expected one original module');
  const location = existsSync(active) ? active : retired;
  const sourceText = text(location);
  const originalDigest = sha256(sourceText);
  assert.equal(answer.reading?.digest, originalDigest, 'Reading is stale');
  const legacy = await import(pathToFileURL(location).href);
  assert.deepEqual(Object.keys(legacy).sort(), [...names].sort(), 'Export names changed');

  const module = relative.slice(0, -3).replaceAll('/', '-');
  const revision = { n, digest: runsDigest(sources) };
  const written = { $schema: '../contracts/written.schema.json', module, revision, app, original, sources: Object.keys(sources) };
  const digests = { original: originalDigest, writing: revision.digest, boundary: hash(written) };
  if (approved) assert.ok(isDeepStrictEqual(approved, digests), 'Approval does not name this candidate');

  const kernel = createKernel({ app, sources, profiles: {}, hosts: {}, synchronous: true });
  const generated = standIn(written, () => kernel);
  const fixtures = new Map(), examples = [], callList = [], successes = new Set();
  for (const [i, call] of calls.entries()) {
    const { name, from } = call, port = original.out[name];
    const entry = ports.get(port);
    assert.ok(Object.hasOwn(original.out, name) && entry && app.ports[port]?.source &&
      typeof from === 'string' && from.length && Array.isArray(call.args), 'Invalid observed call ' + i);
    assert.equal(typeof legacy[name] === 'function', entry.type === 'function', 'Export kind changed: ' + name);
    assert.ok(entry.type !== 'value' || !call.args.length, 'Arguments given to a value export: ' + name);
    const args = jsonCopy(call.args, name + ' arguments');
    const used = kernel.runs.length;
    if (call.callbacks) assert.ok(entry.projectArguments && Object.keys(call.callbacks).length, 'Expected a record projection');
    const legacyObservation = observe(legacy, name, args, entry.returnArgument, call.callbacks);
    const generatedObservation = observe(generated, name, args, entry.returnArgument, call.callbacks);
    if (Object.hasOwn(call, 'result'))
      assert.ok(Object.hasOwn(legacyObservation, 'value') && isDeepStrictEqual(legacyObservation.value, call.result), 'Recorded result changed: ' + name);
    if (Object.hasOwn(call, 'failure'))
      assert.ok(Object.hasOwn(legacyObservation, 'error') && sha256(legacyObservation.error) === call.failure,
        'Recorded failure changed: ' + name);
    assert.ok(isDeepStrictEqual(legacyObservation, generatedObservation), 'Call differs: ' + name);
    const runs = entry.type === 'value' ? kernel.runs.slice(0, used) : kernel.runs.slice(used);
    const run = runs.find(run => run.why === 'port:' + port);
    assert.ok(run && run.source === app.ports[port].source, 'Missing stand-in run: ' + name);
    const outcome = collect(sources, fixtures, run.source, run.given, run, from);
    if (Object.hasOwn(legacyObservation, 'error')) {
      assert.ok(outcome.classification === 'failure' && Object.hasOwn(original.throws ?? {}, legacyObservation.error)
        && original.throws[legacyObservation.error] === outcome.id, 'Undeclared failure: ' + name);
    } else {
      assert.equal(outcome.classification, 'success', 'Return did not reach success: ' + name);
      successes.add(name);
    }
    callList.push({ name, args, from, ...(entry.returnArgument ? { identity: true } : {}),
      ...(call.callbacks ? { callbacks: call.callbacks } : {}) });
    examples.push({ from, holds: true, steps: [{
      action: name, same: true,
      original: hash({ action: name, observation: legacyObservation }),
      generated: hash({ action: name, observation: generatedObservation }),
    }] });
  }
  assert.ok(names.every(name => successes.has(name)), 'An export has no observed success');
  const fixtureList = [...fixtures.values()];
  await verifyOutcomes(sources, fixtureList, examples);

  const boundary = { callers, approval: approved || {}, checks: ['values'] };
  return {
    file: relative, imports, written, sources, boundary,
    parity: {
      copy: { digest: originalDigest },
      kernel: sha256(text(path.join(KERNEL, 'js/kernel.js'))),
      hosts: sha256(text(path.join(KERNEL, 'js/hosts.js'))),
      revisions: [{ ...revision, holds: true, examples }],
    },
    evidence: {
      reading: { file, digest: originalDigest, bytes: Buffer.byteLength(sourceText), detections: answer.reading.found.length },
      writer: {
        command: answer.command, authority: authority.id, revision: n, origin: 'local declared-provider qualification',
        program: bundleDigest, mapping: authority.canonical ?? authority.digest,
      },
      trace, holes, examples, fixtures: fixtureList, scenario: { calls: callList },
    },
  };
}

export async function valueCandidate(options) {
  const result = await valueEvidence(options);
  return { ...documentOf(result), evidence: result.evidence };
}
