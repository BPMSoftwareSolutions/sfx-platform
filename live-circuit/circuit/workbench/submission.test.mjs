// Submit: Maintenance's change set as the estate's governed change takes it (submit-ontology-change-set), and what the estate answered.
// The answers are the two runs sfx-api retained on 2026-12-06, read through the client's workspace adapter as the page reads a run it
// admitted (docs/maintenance/evidence/2026-12-07/submit-ontology-change-set): ebf1ac9b SUBMITTED, cec8b1a5 HELD. The staged changes are
// staged by the workbench's own model (js/model.js apply and stage) on a circuit made from the design's blank, as the page stages them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems, unknown } from '../contract-check.js';
import { SUBMIT, fieldOf, changeSetOf, answerOf, settled } from './js/submission.js';
import { apply, stage, itemOf } from './js/model.js';

const here = (/** @type {string} */ rel) => new URL(rel, import.meta.url);
const json = async (/** @type {string} */ rel) => JSON.parse(await readFile(here(rel), 'utf8'));
const EVIDENCE = '../../../docs/maintenance/evidence/2026-12-07/submit-ontology-change-set/';
const kept = JSON.parse(gunzipSync(await readFile(here(EVIDENCE + 'runs.json.gz'))).toString('utf8'));
const CHANGE_SET = await json('contracts/change-set.schema.json');
const SUBMISSION = await json('contracts/submission.schema.json');
const D = { kinds: await json('data/kinds.json'), checks: await json('data/checks.json') };
const WORDS = (await json('data/surface.json')).panels.changes;

/** The workbench's estate with one circuit, made from the design's blank, with a provider and an outcome declared. */
function estate() {
  let E = { circuits: {}, roles: [], mcp: { servers: [], tools: [], tooling: [] } };
  E = apply(E, { verb: 'create', cap: 'read-ledger' }, D).estate;
  const c = E.circuits['read-ledger'];
  delete c._state;
  c.words = { intent: 'Read the ledger.', outcome: 'The ledger as read.', promise: 'Read the ledger.' };
  c.providers = [{ id: 'sql-database-reader', name: null, role: 'overlay', declared: true, fixture: false, via: null, emblem: null }];
  c.then = { contract: null, variants: [{ id: 'READ', classification: 'success' }], named: [] };
  return E;
}

/** Stage edits as the page does: each applied to the estate, each change staged into the one change set. @param {any[]} edits */
function staged(edits) {
  let E = estate(), set = /** @type {any[]} */ ([]);
  for (const e of edits) { const r = apply(E, e, D); E = r.estate; set = stage(set, r.changes); }
  return { E, set };
}

const EDITS = [
  { verb: 'set', cap: 'read-ledger', kind: 'capability', field: 'words.intent', value: 'Read the general ledger.' },
  { verb: 'set', cap: 'read-ledger', kind: 'provider', key: 'sql-database-reader', field: 'role', value: 'platform' },
  { verb: 'add', cap: 'read-ledger', kind: 'field', value: { name: 'account', type: 'string', required: true } },
  { verb: 'set', cap: 'read-ledger', kind: 'variant', key: 'READ', field: 'classification', value: 'failure' },
  { verb: 'add', cap: 'read-ledger', kind: 'operation', value: { name: 'read', kind: 'statement', slot: null, provider: null, calls: null, dispatch: false, language: null, binding: null, digest: null } },
];
const O = { serial: 7, day: new Date('2026-12-07T19:00:00Z'), cleared: [], keep: {}, blocking: 0, run: '8de5b103-a54b-4e5a-a0c1-4f3a1df1a7c2', words: WORDS, by: 'sfx-platform Maintenance' };

test('the contracts use only what the contract check holds', () => {
  assert.deepEqual(unknown(CHANGE_SET), []);
  assert.deepEqual(unknown(SUBMISSION), []);
});

test('Submit admits submit-ontology-change-set, the host capability sfx-api publishes for it', () => {
  assert.deepEqual(SUBMIT, { capability: 'submit-ontology-change-set', contract: 'submit-ontology-change-set-request.v1' });
});

test('each staged change goes where the estate’s change set names its field, and the rest stays kept', () => {
  const { set } = staged(EDITS);
  assert.deepEqual(set.map((ch) => fieldOf(ch)?.field ?? null), ['intent', 'role', 'given', 'then', null]);
  assert.deepEqual(set.map((ch) => fieldOf(ch)?.subject ?? null), ['read-ledger', 'sql-database-reader', 'read-ledger', 'read-ledger', null]);
  const { changeSet, sent, kept: left } = changeSetOf(set, O);
  assert.deepEqual(problems(CHANGE_SET, changeSet), []);
  assert.deepEqual(sent, set.slice(0, 4).map((ch) => ch.id));
  assert.deepEqual(left, [set[4].id]);
  assert.equal(changeSet.id, 'cs-0007');
  assert.equal(changeSet.drafted, '07 Dec 2026');
  assert.deepEqual(changeSet.subject, { id: 'read-ledger', kind: 'capability', to: 'maintenance?open=read-ledger' });
  assert.deepEqual(changeSet.changes, [
    { field: 'intent', subject: 'read-ledger', current: 'Read the ledger.', proposed: 'Read the general ledger.' },
    { field: 'role', subject: 'sql-database-reader', current: 'overlay', proposed: 'platform' },
    { field: 'given', subject: 'read-ledger', current: null, proposed: '{"name":"account","type":"string","required":true}' },
    { field: 'then', subject: 'read-ledger', current: 'READ classification: success', proposed: 'READ classification: failure' },
  ]);
  assert.deepEqual(changeSet.targets, [{ key: 'read-ledger-affordance' }, { key: 'sql-database-reader-physical' }, { key: 'read-ledger-scenario' }]);
  // It clears no finding and keeps none from coming back: it says so, and makes up no rule.
  assert.equal(changeSet.finding, 'none');
  assert.deepEqual(changeSet.recurrence, {});
  assert.deepEqual(changeSet.checks, [{ id: 'no-finding-blocks', title: WORDS.noBlocking, line: WORDS.noBlocking, state: 'passed' }]);
});

test('a change set that clears findings names the first, holds each as a check passed, and carries the rule kept from coming back', () => {
  const { set } = staged(EDITS.slice(0, 1));
  const rule = D.checks.rules.find((/** @type {any} */ r) => r.id === 'promise-template');
  const { changeSet } = changeSetOf(set, { ...O, cleared: [{ cap: 'read-ledger', rule, key: null }], keep: { 'promise-template': 'block' } });
  assert.deepEqual(problems(CHANGE_SET, changeSet), []);
  assert.equal(changeSet.finding, 'promise-template');
  assert.equal(changeSet.level, rule.level);
  assert.deepEqual(changeSet.recurrence, { rule: 'promise-template', scope: 'catalogue', on: 'block' });
  assert.deepEqual(changeSet.checks.map((/** @type {any} */ k) => [k.id, k.state]), [['no-finding-blocks', 'passed'], ['clears-promise-template', 'passed']]);
});

test('a finding that blocks a run is sent as a check pending, which the estate holds', () => {
  const { set } = staged(EDITS.slice(1, 2));
  const { changeSet } = changeSetOf(set, { ...O, blocking: 2 });
  assert.deepEqual(changeSet.checks[0], { id: 'no-finding-blocks', title: WORDS.noBlocking, line: WORDS.blocking.replace('{n}', '2'), state: 'pending' });
  assert.deepEqual(changeSet.subject, { id: 'sql-database-reader', kind: 'provider', to: 'maintenance?open=read-ledger' });
});

test('a change set with no change the estate’s change set can name sends nothing', () => {
  const { set } = staged(EDITS.slice(4));
  assert.deepEqual(changeSetOf(set, O), { changeSet: null, sent: [], kept: [set[0].id] });
});

test('the estate’s answers hold the submission contract, each change read back to the change it was sent as', () => {
  const submitted = kept['ebf1ac9b-2f04-1524-de34-cdd9d8153e81'].output, held = kept['cec8b1a5-b8ae-0d87-f2bd-239eeea3a08f'].output;
  assert.deepEqual(problems(SUBMISSION, submitted), []);
  assert.deepEqual(problems(SUBMISSION, held), []);
  const a = answerOf(submitted, ['read-ledger|provider|sql-database-reader|role']);
  assert.equal(a.status, 'SUBMITTED');
  assert.equal(a.code, null);
  assert.deepEqual(a.committed, ['read-ledger|provider|sql-database-reader|role']);
  assert.deepEqual(a.changes.map((/** @type {any} */ c) => [c.id, c.field, c.subject, c.code, c.disposition, c.action]),
    [['read-ledger|provider|sql-database-reader|role', 'role', 'sql-database-reader', null, 'COMMITTED', 'already_declared']]);
  assert.deepEqual(a.recurrence, { rule: 'provider-role-declared', registered: false, code: 'ONTOLOGY_RECURRENCE_UNREGISTERED' });
  const h = answerOf(held, ['read-ledger|capability||words.intent']);
  assert.equal(h.status, 'HELD');
  assert.equal(h.code, 'ONTOLOGY_CHANGE_SET_HELD');
  assert.deepEqual(h.holds, ['ONTOLOGY_CHANGE_SET_CHECKS_OPEN', 'ONTOLOGY_CHANGE_UNWRITABLE']);
  assert.deepEqual(h.openChecks, ['role-read']);
  assert.deepEqual(h.committed, []);
  assert.deepEqual(h.changes.map((/** @type {any} */ c) => [c.id, c.code, c.disposition]), [['read-ledger|capability||words.intent', 'ONTOLOGY_CHANGE_UNWRITABLE', null]]);
});

test('what is not an answer is read as none, with the code it came with', () => {
  assert.deepEqual(answerOf(null, []), { status: null, code: null, holds: [], openChecks: [], changes: [], committed: [], recurrence: null, changeSetId: null });
  assert.equal(answerOf({ error: 'x' }, [], 'GOVERNED_CHANGE_NOT_AUTHORIZED').code, 'GOVERNED_CHANGE_NOT_AUTHORIZED');
});

test('what the estate committed is settled: its part is the estate as read again, and the rest stays staged', () => {
  const { E, set } = staged(EDITS.slice(0, 2));
  const role = set.find((ch) => ch.field === 'role');
  const after = settled(E, [role], D);
  const provider = itemOf(after, 'read-ledger', 'provider', 'sql-database-reader', D);
  assert.equal(provider.role, 'platform');
  assert.equal(provider._state, undefined);
  assert.equal(provider._edits, undefined);
  assert.deepEqual(after.circuits['read-ledger']._edits, ['words.intent']);
  // The estate it was given is not changed.
  assert.equal(itemOf(E, 'read-ledger', 'provider', 'sql-database-reader', D)._state, 'edited');
});
