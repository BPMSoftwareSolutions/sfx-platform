// Offline, deterministic: writes the live delivery inputs for the composition package build flight from the build
// output (build.mjs + the assembled candidates). Nothing is sent. Every file is the exact input of one capability
// call through the installed CLI, in order:
//   01-retain-*.json   apply-declared-change  content-artifact-change engineering-revision (procedure source)
//   02-preflight-*.json apply-declared-change engineering-revision preflight (gives the after digest)
//   03-promise.json    apply-declared-change  content-artifact-change flight-promise:<promiseId>
//   04-record.json     record-flight-plan     (prove steps use the preflight after digests)
//   05-review.json     review-flight-plan;  06-report.json generate-flight-plan-report-md
//   07-approve.json    approve-flight-plan (planDigest from 04, ownerStatement from the owner)
//   08-fly.json        fly-flight-plan;     09-closure.json read-flight-closure
// node plan.mjs <build dir> <after-digests.json> <output dir>
import fs from 'node:fs';
import path from 'node:path';

const [buildDir, afterFile, out] = process.argv.slice(2);
if (!out) throw new Error('usage: plan.mjs <build dir> <after-digests.json> <output dir>');
const owner = '565de6d4-ebcd-408b-9359-04d21dc62183';
const agentId = 'capability-composition-build-20261109';
const promiseId = 'cap-capability-composition-build-20261109';
const manifest = JSON.parse(fs.readFileSync(path.join(buildDir, 'build-manifest.json'), 'utf8')).capabilities;
const after = new Map(JSON.parse(fs.readFileSync(afterFile, 'utf8').replace(/^﻿/, '')).map(a => [a.capabilityId, a.afterDigest ?? a.predictedAfterDigest]));
const route = {resolvedDisposition: 'terminated'};
const verify = kind => ({verificationCapabilityId: 'read-harness-authoring-state', preflight: {input: {changeKind: kind, includeDefinitions: true}, expected: {disposition: 'terminated'}}, route});
fs.mkdirSync(out, {recursive: true});
const write = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value));
const steps = [{stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId, flightType: 'execution', workClass: 'capability-build', unknowns: []}];
const obligations = [];
manifest.forEach((m, i) => {
  const cand = JSON.parse(fs.readFileSync(path.join(buildDir, 'candidates', m.capabilityId + '.json'), 'utf8'));
  if (cand.status !== 'COMPOSED' || cand.compile?.status !== 'COMPILED') throw new Error('candidate not composed: ' + m.capabilityId);
  if (cand.procedure.sourceDigest !== m.sourceDigest) throw new Error('candidate source differs from the package source: ' + m.capabilityId);
  const afterDigest = after.get(m.capabilityId);
  if (!/^sha256:[0-9a-f]{64}$/.test(afterDigest ?? '')) throw new Error('after digest missing: ' + m.capabilityId);
  const o = 'O' + (i + 1), proc = m.procedureName, cap = m.capabilityId;
  write(`01-retain-${cap}.json`, {contractId: 'declared-change.v1', changeKind: 'content-artifact-change',
    payload: {contractId: 'content-artifact-change.v1', artifactKind: 'engineering-revision', text: cand.procedure.source, ...verify('content-artifact-change')}});
  write(`02-preflight-${cap}.json`, {contractId: 'declared-change.v1', changeKind: 'engineering-revision',
    payload: {contractId: 'engineering-revision.v1', revision: {contractId: 'engineering-change.v1', sourceDigest: m.sourceDigest, mode: 'preflight',
      note: `capability-composition 2026-11-09: preflight of ${proc}.`}, ...verify('engineering-revision')}});
  obligations.push({obligationId: o, statement: `${proc} is installed with EXECUTE for the reader at its preflighted definition and ${cap} is declared from its composed DSL.`,
    evidence: `engineering change COMMITTED; definition digest ${afterDigest}; operation ${cap}.vault declared`});
  const basis = 'flight 835f07b4 (2026-11-07) built verify-hosted-execution-receipt with this install, prove, declare and prove-declared sequence; closure PROMISE_CLOSED, 4 of 4 steps passed';
  steps.push(
    {stepId: `install-${cap}`, capabilityId: 'apply-engineering-change', historicalBasis: basis,
      input: {contractId: 'engineering-change.v1', sourceDigest: m.sourceDigest, mode: 'commit', note: `Install ${proc} for ${cap} (capability-composition 2026-11-09).`,
        grantExecuteOn: [proc], ...verify('engineering-change')}, obligationIds: [o], expect: {path: '$.disposition', equals: 'COMMITTED'}},
    {stepId: `prove-${cap}-procedure`, capabilityId: 'read-declared-object-source', historicalBasis: basis + '; the preflight measured this definition digest',
      input: {objectName: proc}, obligationIds: [o], expect: {path: '$.definitionDigest', equals: afterDigest}},
    {stepId: `declare-${cap}`, capabilityId: 'apply-declared-change', historicalBasis: basis + `; the DSL compiles COMPILED (${cand.compile.documentDigest})`,
      input: {contractId: 'declared-change.v1', changeKind: 'capability-from-dsl', payload: {contractId: 'capability-from-dsl-change.v1', source: cand.dsl, isMcpTooling: true, ...verify('capability-from-dsl')}},
      obligationIds: [o], expect: {path: '$.disposition', equals: 'COMMITTED'}},
    {stepId: `prove-${cap}-declared`, capabilityId: 'read-declared-capability-document', historicalBasis: basis,
      input: {capabilityId: cap}, obligationIds: [o], expect: {path: '$.document.scenarios[0].operations[0].operationId', equals: `${cap}.vault`}});
});
const promise = {contractId: 'flight-promise.v1', promiseId, workClass: 'capability-build',
  statement: 'The nine capability-composition capabilities are built from their maintained sources: each per-altitude composition procedure is installed at its preflighted definition and each capability is declared from the DSL the composition itself assembled and compiled.',
  obligations};
write('03-promise.json', {contractId: 'declared-change.v1', changeKind: 'content-artifact-change',
  payload: {contractId: 'content-artifact-change.v1', artifactKind: 'flight-promise:' + promiseId, text: JSON.stringify(promise), ...verify('content-artifact-change')}});
write('04-record.json', {principalId: owner, agentId, objective: 'Build the capability-composition package: nine per-altitude composition capabilities (feature, contracts, mechanic, proof, candidate, decompose, clone, scaffold, draft) from tools/capability-composition.', stepsJson: JSON.stringify(steps)});
write('05-review.json', {principalId: owner, agentId, promiseId});
write('06-report.json', {principalId: owner, agentId});
write('07-approve.template.json', {principalId: owner, agentId, planDigest: '<planDigest from 04>', ownerStatement: '<the owner\'s own words>'});
write('08-fly.json', {principalId: owner, agentId, promiseId, planRevision: '<planRevision from 04>'});
write('09-closure.json', {promiseId});
// After the build: first calls of the nine capabilities (they only read), the live clone request and the parity
// inputs the source and the clone are both called with.
const pkg = JSON.parse(fs.readFileSync(new URL('./capabilities.json', import.meta.url), 'utf8'));
const expectations = [];
for (const m of manifest) for (const k of m.cases) {
  const file = `10-firstcall-${m.capabilityId}-${k.name}.json`;
  write(file, k.input);
  expectations.push({capabilityId: m.capabilityId, input: file, expectPath: k.expectPath, expectEquals: k.expectEquals});
}
write('10-firstcall-expectations.json', expectations);
const clone = pkg.clone;
write('20-clone-request.json', {sourceCapabilityId: clone.sourceCapabilityId, targetCapabilityId: clone.targetCapabilityId, proof: {cases: clone.cases}});
for (const k of clone.cases) write(`30-parity-${k.name}.json`, k.input);
console.log(JSON.stringify({out, promiseId, agentId, steps: steps.length - 1, obligations: obligations.length, files: fs.readdirSync(out).length}));
