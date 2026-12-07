// The runs Maintenance and the API catalogue admit on the person's word on host capabilities sfx-api publishes (Submit, Run checks' two runs,
// and the catalogue's Activate, Roll back and Read again), each admitted as the capability reads its input: its request object whole, at the
// input's root. A host capability reads no { contractId, payload } envelope: it refused every run Maintenance admitted with one. The inputs each
// capability accepted and refused are retained API evidence (docs/maintenance/evidence/2026-12-07/host-capability-inputs): nothing expected is
// typed here but the members the host adds to an input itself (the principal and the run).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RUNS, SETS, declarationsAdmission, reviewAdmission } from './js/runs.js';
import { submitAdmission } from './js/submission.js';
import { publisherAdmission } from '../api-catalogue/js/catalogue-of.js';

const kept = JSON.parse(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-07/host-capability-inputs/inputs.json', import.meta.url), 'utf8')).runs;
const HOST_ADDS = ['principalId', 'runId'];
const keysOf = (/** @type {any} */ o) => Object.keys(o ?? {}).filter((k) => !HOST_ADDS.includes(k)).sort();
const accepted = (/** @type {string} */ cap) => kept.filter((/** @type {any} */ k) => k.capability === cap && k.as === 'accepted');

/** Each admission names the capability and its namespace, and carries the request at its input's root, as every accepted run of it did. */
function holds(/** @type {any} */ admission, /** @type {string} */ cap) {
  assert.equal(admission.object, 'capability');
  assert.equal(admission.operation, 'observe');
  assert.equal(admission.subject, cap);
  assert.equal(admission.namespace, 'sidefx:capabilities');
  const runs = accepted(cap);
  assert(runs.length > 0, `no accepted run of ${cap} is retained`);
  for (const r of runs) assert.deepEqual(keysOf(admission.input), keysOf(r.input), `${cap}: as run ${r.runId.slice(0, 8)} read it`);
  assert(!('contractId' in admission.input && 'payload' in admission.input), `${cap} is admitted in an envelope it reads no request from`);
}

test('the envelope is what the host capabilities refused, every time', () => {
  const refused = kept.filter((/** @type {any} */ k) => k.as === 'refused');
  assert(refused.length > 0);
  for (const r of refused) {
    assert.deepEqual(keysOf(r.input), ['contractId', 'payload']);
    assert.equal(r.answer.status, 'REFUSED');
  }
});

test('Submit admits submit-ontology-change-set with the change set at its input\'s root, as the estate held and committed it', () => {
  const changeSet = accepted('submit-ontology-change-set')[0].input.changeSet;
  const a = submitAdmission(changeSet);
  holds(a, 'submit-ontology-change-set');
  assert.deepEqual(a.input.changeSet, changeSet);
});

test('Run checks admits read-ontology-declaration-set with the page of IDs and the sets at its input\'s root', () => {
  const r = accepted(RUNS.declarations.capability)[0].input;
  const a = declarationsAdmission(r.capabilityIds);
  holds(a, RUNS.declarations.capability);
  assert.deepEqual(a.input, { capabilityIds: r.capabilityIds, sets: [...SETS] });
  assert.deepEqual([...SETS], r.sets);
});

test('Run checks keeps the review with keep-ontology-review, the review at its input\'s root', () => {
  const review = accepted(RUNS.review.capability)[0].input.review;
  const a = reviewAdmission(review);
  holds(a, RUNS.review.capability);
  assert.deepEqual(a.input.review, review);
});

test('Activate, Roll back and Read again admit publish-host-capabilities with the command at its input\'s root', () => {
  const command = accepted('publish-host-capabilities')[0].input.command;
  const a = publisherAdmission(command);
  holds(a, 'publish-host-capabilities');
  assert.deepEqual(a.input, { command });
  assert.deepEqual(publisherAdmission({ operation: 'read' }).input, { command: { operation: 'read' } });
});
