// Parity: assembleCandidate reproduces every retained candidate exactly (build/candidates), and refuses each
// qualification fault at the altitude qualify.sql expects.
import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleCandidate} from '../assemble.mjs';
import {acceptingCompiler, estateCopy, read, retainedCompiler, sourceOf} from './fixtures.mjs';
import {sha256} from '../sql-json.mjs';

const spec = read('capabilities.json');
const manifest = read('build/build-manifest.json');
const golden = Object.fromEntries(spec.capabilities.map(c => [c.capabilityId, read(`build/candidates/${c.capabilityId}.json`)]));
const compiler = retainedCompiler(new Map(Object.values(golden).map(g =>
  [g.dslDigest, {status: g.compile.status, documentDigest: g.compile.documentDigest, document: {capabilityId: g.capabilityId}, diagnostics: []}])));

for (const c of spec.capabilities) {
  test(`${c.capabilityId}: the assembled candidate equals the procedure's, member for member`, async () => {
    const cases = manifest.capabilities.find(m => m.capabilityId === c.capabilityId).cases;
    // The request exactly as build.mjs wrote it for the estate copy.
    const request = JSON.stringify({capabilityId: c.capabilityId, feature: c.feature, contracts: c.contracts,
      mechanic: {procedureName: c.procedureName, source: sourceOf(c.procedureFile)}, proof: {cases}});
    const candidate = await assembleCandidate(request, {estate: estateCopy(), compiler});
    assert.equal(candidate.dslDigest, sha256(golden[c.capabilityId].dsl));
    assert.deepEqual(candidate, golden[c.capabilityId]);
  });
}

// qualify.sql's assemble cases: the customized base request and the six injected faults.
const feature = {intent: 'Report the number of items in an integer list', outcome: 'count-integer-items.v1 with status COUNTED and the item count',
  inquiries: ['How many integers are in this list?', 'Count the items in these numbers.', 'What is the length of this integer array?'],
  given: 'an integer list', when: 'the items are counted', then: 'the count'};
const contracts = {input: {schema: {type: 'object', additionalProperties: false, required: ['items'], properties: {items: {type: 'array', items: {type: 'integer'}}}}},
  output: {schema: {type: 'object', required: ['contractId', 'status'], properties: {contractId: {const: 'count-integer-items.v1'}, status: {enum: ['COUNTED', 'REFUSED']}, count: {type: 'integer'}}}},
  variants: [{variantId: 'COUNTED', classification: 'success'}, {variantId: 'REFUSED', classification: 'failure'}]};
const logic = "CREATE OR ALTER PROCEDURE analysis.count_integer_items\n @input nvarchar(max),@estate_model_pk bigint\nWITH EXECUTE AS OWNER\nAS\nBEGIN\n"
  + " SET NOCOUNT ON;\n SELECT (SELECT N'count-integer-items.v1' AS contractId,N'COUNTED' AS status,(SELECT COUNT(*) FROM OPENJSON(@input,'$.items')) AS [count] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;\nEND;";
const base = JSON.stringify({capabilityId: 'count-integer-items', feature, contracts, mechanic: {source: logic},
  proof: {cases: [{name: 'three', input: {items: [4, 5, 6]}, expectPath: '$.count', expectEquals: 3}]}});

const qualification = [
  ['customized mechanic composes', base, c => c.status, 'COMPOSED'],
  ['fault: mechanic returns another contract', base.replace("N'count-integer-items.v1'", "N'count-items.v1'"), c => c.diagnostics[0].code, 'MECHANIC_OUTCOME_CONTRACT_NOT_RETURNED'],
  ['fault: proof input off contract', base.replace('"input":{"items":[4,5,6]}', '"input":{"values":[1]}'), c => c.diagnostics[0].altitude, 'proof'],
  ['fault: variants without discriminator', base.replace('"enum":["COUNTED","REFUSED"]', '"enum":["DONE"]'), c => c.diagnostics[0].code, 'CONTRACTS_VARIANT_DISCRIMINATOR_MISSING'],
  ['fault: two inquiries', base.replace('"Count the items in these numbers.",', ''), c => c.diagnostics[0].code, 'FEATURE_INQUIRIES_INVALID'],
  ['fault: open input contract', base.replace('"additionalProperties":false,"required":["items"]', '"required":["items"]'), c => c.diagnostics[0].code, 'CONTRACTS_INPUT_NOT_CLOSED'],
  ['fault: capability id', base.replace('"capabilityId":"count-integer-items"', '"capabilityId":"Count_Items"'), c => c.diagnostics[0].code, 'FEATURE_CAPABILITY_ID_INVALID'],
];
for (const [name, request, actual, expected] of qualification) {
  test(`qualify.sql: ${name}`, async () => {
    assert.notEqual(name.startsWith('fault') ? request : null, base, 'the fault must change the request');
    const candidate = await assembleCandidate(request, {estate: estateCopy(), compiler: acceptingCompiler});
    assert.equal(actual(candidate), expected);
  });
}

test('an undeclared platform port refuses at the binding altitude', async () => {
  const estate = {...estateCopy(), capabilityDeclared: async (ns, id) => ns === 'sidefx:platform-capabilities' && id !== 'sfx-vault-host-read-port.v1'};
  const candidate = await assembleCandidate(base, {estate, compiler: acceptingCompiler});
  assert.equal(candidate.status, 'REFUSED');
  assert.deepEqual(candidate.diagnostics.map(x => [x.altitude, x.code]), [['binding', 'BINDING_PLATFORM_UNDECLARED']]);
  assert.equal(candidate.dsl, undefined);
});

test('a compiler failure refuses at the compile altitude with its message', async () => {
  const candidate = await assembleCandidate(base, {estate: estateCopy(), compiler: {compile: async () => { throw new Error('compiler unavailable'); }}});
  assert.deepEqual(candidate.compile, {status: 'REFUSED'});
  assert.deepEqual(candidate.diagnostics, [{altitude: 'compile', code: 'DSL_COMPILE_FAILED', message: 'compiler unavailable'}]);
});
