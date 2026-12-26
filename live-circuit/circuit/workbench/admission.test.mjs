// The runs Maintenance and the API catalogue admit on the person's word on host capabilities sfx-api publishes (Submit, Run checks' two runs,
// and the catalogue's Activate, Roll back and Read again), each admitted with the input the capability reads: no { contractId, payload }
// envelope, which every host capability refused. Where the host places the admitted input is read from the runs the pages admitted, whose
// sent input is kept beside what the capability read: at the input's root (Submit), or under the publisher's own `command`, beside the
// principal and the run the host adds. The inputs each capability accepted and refused are retained API evidence
// (docs/maintenance/evidence/2026-12-07/host-capability-inputs): nothing expected is typed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RUNS, SETS, admissionOf, declaredInputOf, inputAdmissionOf, declarationsAdmission, reviewAdmission } from './js/runs.js';
import { submitAdmission } from './js/submission.js';
import { publisherAdmission } from '../api-catalogue/js/catalogue-of.js';

test('Maintenance submits one envelope for a declared change and still wraps ordinary inputs', () => {
  const contractId = 'declared-change.v1', changeKind = 'model-declare-semantic-object';
  const form = { changeKind, contractId, payload: { contractId: changeKind + '-change.v1' } };
  const admission = admissionOf('apply-declared-change', RUNS.namespace, contractId, form);
  assert.deepEqual(admission.input, form);
  assert.deepEqual(admissionOf('other', RUNS.namespace, 'ordinary.v1', form).input,
    { contractId:'ordinary.v1', payload:form });
});

const kept = JSON.parse(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-07/host-capability-inputs/inputs.json', import.meta.url), 'utf8')).runs;
const accepted = (/** @type {string} */ cap) => kept.filter((/** @type {any} */ k) => k.capability === cap && k.as === 'accepted');
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

/** Where the host placed what a page sent, in the runs a page admitted: '' (the input's root) or a member's name; null where no page did. */
function placedBy(/** @type {string} */ cap) {
  const seen = kept.filter((/** @type {any} */ k) => k.capability === cap && k.admitted !== undefined).map((/** @type {any} */ k) => {
    if (same(k.input, k.admitted)) return '';
    const at = Object.keys(k.input).find((m) => same(k.input[m], k.admitted));
    assert(at, `${cap} run ${k.runId.slice(0, 8)}: what was sent is nowhere in what the capability read`);
    return at;
  });
  assert(new Set(seen).size <= 1, `${cap}: the host placed what was sent in more than one place`);
  return seen.length ? seen[0] : null;
}
/** The members the host adds beside what was sent, where it places it under a member: read from those runs. */
const hostAdds = [...new Set(kept.filter((/** @type {any} */ k) => k.admitted !== undefined && placedBy(k.capability)).flatMap((/** @type {any} */ k) => Object.keys(k.input).filter((m) => m !== placedBy(k.capability))))];
/** Where the host places an admitted input: as a page's run shows it, else the root, where no input the capability read carries a member the host adds. */
function placement(/** @type {string} */ cap) {
  const by = placedBy(cap);
  if (by !== null) return by;
  assert(hostAdds.length > 0, 'no run shows what the host adds to an input');
  const inputs = kept.filter((/** @type {any} */ k) => k.capability === cap).map((/** @type {any} */ k) => k.input);
  assert(inputs.length > 0 && inputs.every((i) => !hostAdds.some((m) => m in i)), `${cap}: an input carries what the host adds, and no page's run shows where`);
  return '';
}
/** What an accepted run's admission sent, given where the host places it. @param {string} cap @param {any} read */
const sentFor = (cap, read) => { const at = placement(cap); return at ? read[at] : read; };

/** The admission names the capability and its namespace, and sends what the accepted run it is made from was sent. */
function holds(/** @type {any} */ admission, /** @type {string} */ cap, /** @type {any} */ run) {
  assert.equal(admission.object, 'capability');
  assert.equal(admission.operation, 'observe');
  assert.equal(admission.subject, cap);
  assert.equal(admission.namespace, 'sidefx:capabilities');
  assert(!('contractId' in admission.input && 'payload' in admission.input), `${cap} is admitted in an envelope it reads no request from`);
  assert.deepEqual(admission.input, sentFor(cap, run.input), `${cap}: as run ${run.runId.slice(0, 8)} was sent it`);
}

test('what the pages sent before was refused: the envelope at Submit, the command inside a command at Read again', () => {
  const refused = kept.filter((/** @type {any} */ k) => k.as === 'refused');
  assert(refused.length > 0);
  for (const r of refused) {
    assert.equal(r.answer.status, 'REFUSED', r.runId);
    if (r.admitted === undefined) continue;
    const ok = accepted(r.capability).map((/** @type {any} */ a) => Object.keys(sentFor(r.capability, a.input)).sort().join());
    assert(!ok.includes(Object.keys(r.admitted).sort().join()), `${r.runId.slice(0, 8)} was sent as an accepted run was`);
  }
});

test('Submit admits submit-ontology-change-set with the change set at its input\'s root, as the estate held and committed it', () => {
  assert.equal(placement('submit-ontology-change-set'), '');
  const runs = accepted('submit-ontology-change-set');
  assert(runs.length > 0);
  for (const r of runs) holds(submitAdmission(r.input.changeSet), 'submit-ontology-change-set', r);
});

test('Run checks admits read-ontology-declaration-set with the page of IDs and the sets at its input\'s root', () => {
  const runs = accepted(RUNS.declarations.capability);
  assert(runs.length > 0);
  for (const r of runs) {
    holds(declarationsAdmission(r.input.capabilityIds), RUNS.declarations.capability, r);
    assert.deepEqual([...SETS], r.input.sets);
  }
});

test('Run checks keeps the review with keep-ontology-review, the review at its input\'s root', () => {
  const runs = accepted(RUNS.review.capability);
  assert(runs.length > 0);
  for (const r of runs) holds(reviewAdmission(r.input.review), RUNS.review.capability, r);
});

test('Activate, Roll back and Read again admit publish-host-capabilities with the command itself, which the host keeps under command', () => {
  assert.equal(placement('publish-host-capabilities'), 'command');
  const runs = accepted('publish-host-capabilities');
  assert(runs.length > 0);
  for (const r of runs) holds(publisherAdmission(r.input.command), 'publish-host-capabilities', r);
});

test('Run it sends the request as the capability declares it: bare where its contract is no envelope', () => {
  const schema = { type: 'object', additionalProperties: false, required: ['source'], properties: { source: { type: 'string' } } };
  const operations = { scenarios: [{ id: 'compile', inputs: [{ contract: 'compile.v1', state: 'RESOLVED', schema }] }] };
  const declared = declaredInputOf(operations, 'compile.v1');
  assert.deepEqual(inputAdmissionOf('compile', RUNS.namespace, declared, { source: 'capability x' }).input, { source: 'capability x' });
  assert.equal(declaredInputOf(operations, 'another.v1'), null);
  assert.equal(declaredInputOf(null, 'compile.v1'), null);
});
