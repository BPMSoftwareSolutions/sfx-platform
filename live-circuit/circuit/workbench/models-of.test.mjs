// The model roles and their providers as Maintenance reads them (js/models-of.js): from the outputs of
// analysis-read-capability-model-invocation-declaration's retained runs on api-staging (the retained API evidence in
// docs/maintenance/evidence/2026-12-07/model-invocation-declarations), each one capability's model invocations as the estate resolved them
// when the run read them. The newest read of each capability is drawn; a role for each invocation it declares, a provider for each provider
// a role selects, and every value from the read. Nothing expected is typed here but what the declaration names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems, unknown } from '../contract-check.js';
import { MODELS_CAPABILITY, modelsOf } from './js/models-of.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/model-invocation-declarations/', import.meta.url);
const index = JSON.parse(await readFile(new URL('reads.json', EVIDENCE), 'utf8'));
const kept = JSON.parse(gunzipSync(await readFile(new URL('runs.json.gz', EVIDENCE))).toString('utf8'));
const SCHEMA = JSON.parse(await readFile(new URL('contracts/models.schema.json', import.meta.url), 'utf8'));
const reads = kept.list.runs.filter((/** @type {any} */ r) => r.state === 'completed').map((/** @type {any} */ r) => ({ run: r.runId, at: r.completedAt, output: kept.outputs[r.runId] }));
const M = modelsOf(reads, 'Read from {n} runs');
const declaration = (/** @type {string} */ cap) => {
  const r = reads.find((x) => x.output.rows[0].capability_id === cap);
  return { run: r.run, at: r.at, ...JSON.parse(r.output.rows[0].resolution_json) };
};

test('the roles are read from analysis-read-capability-model-invocation-declaration, and hold the models contract', () => {
  assert.equal(MODELS_CAPABILITY, 'analysis-read-capability-model-invocation-declaration');
  assert.equal(index.capability, MODELS_CAPABILITY);
  assert.deepEqual(unknown(SCHEMA), []);
  assert.deepEqual(problems(SCHEMA, M), []);
});

test('each invocation the newest read of a capability declares is a role, as the estate resolved it', () => {
  const ov3 = declaration('request-capability-from-objective-v3');
  // The newest of the six reads of OV3 is the one drawn, and it says when it was read.
  assert.equal(ov3.run, reads.filter((x) => x.output.rows[0].capability_id === 'request-capability-from-objective-v3')[0].run);
  const invocations = ov3.model_invocations.filter((/** @type {any} */ m) => m.row_state === 'ROW');
  assert.equal(M.roles.length, invocations.length);
  for (const m of invocations) {
    const role = M.roles.find((/** @type {any} */ r) => r.id === m.request_id);
    assert(role, m.request_id);
    const policy = ov3.response_policies.find((/** @type {any} */ p) => p.invocation_id === m.invocation_id);
    const conf = (/** @type {string} */ name) => ov3.model_configuration.find((/** @type {any} */ c) => c.invocation_id === m.invocation_id && c.value_name === name)?.value;
    assert.equal(role.capability, 'request-capability-from-objective-v3');
    assert.deepEqual(role.ops, [m.operation_id.slice('request-capability-from-objective-v3.'.length)]);
    assert.equal(role.format, policy.response_format);
    assert.match(role.schema, new RegExp(policy.response_schema_sha256_utf16le.slice(0, 12)));
    const provider = M.providers.find((/** @type {any} */ p) => p.id === role.selection);
    assert.equal(provider.name, m.provider_id);
    assert.equal(provider.model, conf('configuredModel'));
    assert.equal(provider.dialect, conf('adapterIdentity'));
    // Its instructions are its declared segments in order: each static text as written, each input by its name.
    const segs = ov3.instruction_segments.filter((/** @type {any} */ s) => s.invocation_id === m.invocation_id && s.row_state === 'ROW');
    for (const s of segs) assert(role.instructions.includes(s.segment_kind === 'static' ? s.static_text.slice(0, 60) : `{${s.input_name}}`), `${m.invocation_id} ${s.segment_ordinal}`);
  }
});

test('a capability whose declaration names no model invocation has no role, and the reads are said', () => {
  assert.equal(declaration('design-feature-gherkin').model_invocation_summary[0].declaration_state, 'NOT_DECLARED');
  assert(!M.roles.some((/** @type {any} */ r) => r.capability === 'design-feature-gherkin'));
  assert.equal(M.about, `Read from ${reads.length} runs`);
  assert.deepEqual(modelsOf([], 'none').roles, []);
});
