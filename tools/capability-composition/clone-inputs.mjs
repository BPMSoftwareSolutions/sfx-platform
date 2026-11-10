// Offline: writes the next CLI input of the live clone flow to stdout, from outputs saved by the earlier steps.
// Nothing is sent. Pipe the result into the installed CLI (see RUNBOOK.md, step 3).
//   node clone-inputs.mjs retain       <clone-candidate.json>
//   node clone-inputs.mjs preflight    <clone-candidate.json>
//   node clone-inputs.mjs draft        <clone-candidate.json> <preflight-receipt.json>
//   node clone-inputs.mjs retain-draft <draft-result.json>
//   node clone-inputs.mjs plan         <draft-retention-receipt.json>
//   node clone-inputs.mjs report       <plan-result.json>
//   node clone-inputs.mjs approve      <plan-result.json> "<owner statement>"
//   node clone-inputs.mjs fly          <plan-result.json>
//   node clone-inputs.mjs closure      <plan-result.json>
import fs from 'node:fs';

const owner = '565de6d4-ebcd-408b-9359-04d21dc62183';
const agentId = 'capability-composition-clone-20261109';
const [step, file, extra] = process.argv.slice(2);
const read = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const fail = m => { console.error(m); process.exit(1); };
const verify = kind => ({verificationCapabilityId: 'read-harness-authoring-state',
  preflight: {input: {changeKind: kind, includeDefinitions: true}, expected: {disposition: 'terminated'}}, route: {resolvedDisposition: 'terminated'}});
// A declared-change receipt carries the writer's own receipt as JSON text at result[0][0].value.
const inner = receipt => { const v = receipt?.result?.[0]?.[0]?.value; return typeof v === 'string' ? JSON.parse(v) : v; };
let out;
switch (step) {
  case 'retain': {
    const c = read(file);
    if (c.status !== 'COMPOSED') fail('the candidate is ' + c.status + '; compose it again first');
    out = {contractId: 'declared-change.v1', changeKind: 'content-artifact-change',
      payload: {contractId: 'content-artifact-change.v1', artifactKind: 'engineering-revision', text: c.procedure.source, ...verify('content-artifact-change')}};
    break;
  }
  case 'preflight': {
    const c = read(file);
    out = {contractId: 'declared-change.v1', changeKind: 'engineering-revision',
      payload: {contractId: 'engineering-revision.v1', revision: {contractId: 'engineering-change.v1', sourceDigest: c.procedure.sourceDigest, mode: 'preflight',
        note: `capability-composition clone of ${c.clone?.source?.procedureName ?? 'its source'}: preflight of ${c.procedure.name}.`}, ...verify('engineering-revision')}};
    break;
  }
  case 'draft': {
    if (!extra) fail('give the preflight receipt file');
    out = {ownerPrincipalId: owner, candidate: read(file), preflight: read(extra)};
    break;
  }
  case 'retain-draft': {
    const d = read(file);
    if (d.status !== 'RECORDABLE' || d.ready !== true) fail('the draft is ' + d.status + '; read its diagnostics');
    out = {contractId: 'declared-change.v1', changeKind: 'artifact-change',
      payload: {contractId: 'artifact-change.v1', artifact: {...d.retention, text: JSON.stringify(d.draft)}, ...verify('artifact-change')}};
    break;
  }
  case 'plan': {
    const r = inner(read(file));
    if (!r?.artifactId) fail('no artifactId in the retention receipt');
    out = {draftArtifactId: r.artifactId, ownerPrincipalId: owner, agentId, isMcpTooling: false};
    break;
  }
  case 'report': out = {principalId: owner, agentId: read(file).agentId ?? agentId}; break;
  case 'approve': {
    const p = read(file);
    if (!extra) fail('give the owner statement');
    if (p.reviewVerdict !== 'CONFORMANT') fail('the plan review is ' + p.reviewVerdict);
    out = {principalId: owner, agentId: p.agentId ?? agentId, planDigest: p.planDigest, ownerStatement: extra};
    break;
  }
  case 'fly': { const p = read(file); out = {principalId: owner, agentId: p.agentId ?? agentId, promiseId: p.promiseId, planRevision: p.planRevision}; break; }
  case 'closure': out = {promiseId: read(file).promiseId}; break;
  default: fail('unknown step: ' + step);
}
process.stdout.write(JSON.stringify(out));
