// Clone and decompose reproduce the estate copy's composed clone of csharp-widest-vertical-path
// (qualification/clone-candidate-sandbox.json) from its byte-exact source state, and refuse as qualify.sql expects.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeClone, decomposeCapability} from '../index.mjs';
import {sha256} from '../sql-json.mjs';
import {cloneSource, read} from './fixtures.mjs';
import {documentCompiler} from './document-compiler.mjs';

const request = read('delivery/20-clone-request.json');

test('the recovered source state hashes to the digests the estate copy recorded', async () => {
  const {sandbox, dsl, definition} = await cloneSource();
  assert.equal(sha256(dsl), sandbox.clone.source.dslDigest);
  assert.equal(sha256(definition), sandbox.clone.source.definitionDigest);
});

test('qualify.sql: decompose source is DECOMPOSED, scaffold conformant, with its lineage', async () => {
  const {sandbox, estate} = await cloneSource();
  const outcome = await decomposeCapability({capabilityId: 'csharp-widest-vertical-path'}, {estate, compiler: documentCompiler});
  assert.equal(outcome.status, 'DECOMPOSED');
  assert.deepEqual(outcome.scaffold, {id: 'sql-procedure-capability-scaffold.v1', conformant: true, deviations: []});
  assert.equal(outcome.source.dslDigest, sandbox.clone.source.dslDigest);
  assert.equal(outcome.source.definitionDigest, sandbox.clone.source.definitionDigest);
  assert.equal(outcome.source.procedureName, sandbox.clone.source.procedureName);
  assert.equal(outcome.source.declaredFromRetainedDsl, true);
  assert.deepEqual(outcome.source.declaration, sandbox.clone.source.declaration);
  assert.equal(outcome.source.dsl, undefined, 'the DSL is included only on request');
  assert.deepEqual(outcome.mechanic, {procedureName: sandbox.clone.source.procedureName,
    from: {procedureName: sandbox.clone.source.procedureName, renames: []}});
});

test('the clone equals the estate copy\'s candidate, except what the stand-in compiler derives', async () => {
  const {sandbox, estate} = await cloneSource();
  const clone = await composeClone(request, {estate, compiler: documentCompiler});
  assert.deepEqual(clone.diagnostics, []);
  assert.equal(clone.status, 'COMPOSED');
  assert.deepEqual(clone.clone.fidelity.map(f => [f.altitude, f.verdict]),
    [['feature', 'EQUIVALENT'], ['contracts', 'EQUIVALENT'], ['scenario', 'EQUIVALENT'], ['binding', 'EQUIVALENT'], ['document', 'EQUIVALENT']]);
  // Digests of compiled documents are the stand-in's own; every other member must be the estate copy's.
  const expected = structuredClone(sandbox);
  const compiled = clone.compile.documentDigest;
  expected.compile.documentDigest = compiled;
  expected.altitudes.find(a => a.altitude === 'compile').digest = compiled;
  expected.clone.source.documentDigest = clone.clone.source.documentDigest;
  expected.clone.fidelity.forEach((f, i) => { f.targetDigest = clone.clone.fidelity[i].targetDigest; });
  assert.deepEqual(clone, expected);
});

test('qualify.sql: the clone of an unretained source refuses with DECOMPOSE_SOURCE_DSL_NOT_RETAINED', async () => {
  const {estate} = await cloneSource();
  const clone = await composeClone({...request, sourceCapabilityId: 'no-such-capability', targetCapabilityId: 'no-such-capability-copy'},
    {estate, compiler: documentCompiler});
  assert.equal(clone.status, 'REFUSED');
  assert.equal(clone.diagnostics[0].code, 'DECOMPOSE_SOURCE_DSL_NOT_RETAINED');
  assert.deepEqual(clone.clone.source, {declaredFromRetainedDsl: false});
});

test('a source the target cannot reproduce is refused at the altitudes that differ', async () => {
  const {estate} = await cloneSource({mutateDsl: text => text.replace('cli display outcome as json', 'cli display outcome as text')});
  const clone = await composeClone(request, {estate, compiler: documentCompiler});
  assert.equal(clone.status, 'REFUSED');
  assert.deepEqual(clone.diagnostics.map(x => [x.altitude, x.code]), [['contracts', 'CLONE_NOT_EQUIVALENT'], ['document', 'CLONE_NOT_EQUIVALENT']]);
  assert.deepEqual(clone.clone.fidelity.map(f => f.verdict), ['EQUIVALENT', 'DIFFERENT', 'EQUIVALENT', 'EQUIVALENT', 'DIFFERENT']);
});

test('the clone needs two distinct identities', async () => {
  const {estate} = await cloneSource();
  const same = await composeClone({...request, targetCapabilityId: 'CSharp-Widest-Vertical-Path'}, {estate, compiler: documentCompiler});
  assert.deepEqual(same.diagnostics.map(x => x.code), ['CLONE_IDENTITY_NOT_DISTINCT']);
  const missing = await composeClone({sourceCapabilityId: 'csharp-widest-vertical-path'}, {estate, compiler: documentCompiler});
  assert.deepEqual(missing.diagnostics.map(x => x.code), ['CLONE_IDENTITY_REQUIRED']);
  // With no target the procedure's placeholder candidate omits capabilityId, and status follows contractId.
  assert.deepEqual(Object.keys(missing).slice(0, 2), ['contractId', 'status']);
  assert.equal(missing.capabilityId, undefined);
});
