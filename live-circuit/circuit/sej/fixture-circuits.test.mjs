import assert from 'node:assert/strict';
import test from 'node:test';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { RUNS, keptReads } from '../experience-kept.mjs';
import { fixtureCircuits, selectionPath, projectedDecks, declarationsOf } from './js/fixture-circuits.js';
import { restoreFixtures, boardDrafts, boardSelection } from './js/fixture-controls.js';
import { loadSaved, verifyFixture } from './js/inspection.js';
import { revisionOf } from './js/fixture-records.js';
import { publishedBoard } from '../workbench/js/fixtures.js';
import { evidenceComparison } from './js/circuit-fixture.js';
import { sha256 } from './js/declaration.js';

const read = await keptReads(RUNS[0]);
const { subject: capability, namespace } = (await read('/workspace/runs/' + RUNS[0].id)).capability;
const deck = await read('/workspace/circuits/' + capability + '/scenario');
const a = { capability, namespace, scenario: deck.scenarioId };

test('comparisons reuse identical bytes but reject an edited value or a different reference', () => {
  const compare = evidenceComparison();
  const value = structuredClone(deck.observationMap);
  const shape = { payloadRef: { digest: sha256(JSON.stringify(value)) } };
  assert.equal(compare(value, shape), true);
  assert.equal(compare(structuredClone(value), shape), true);
  assert.equal(compare(value, { payloadRef: { digest: sha256(JSON.stringify(deck)) } }), false);
  value.snapshotDigest = null;
  assert.equal(compare(value, shape), false);
});
const { identity, scenarios } = deck;
const model = Number(identity.estateModelId);
const body = {
  contractId: 'fixture-circuits.v1', stamp: deck.snapshotDigest, model,
  boards: [deck],
  capabilities: [{
    operations: { contractId: 'capability-operations.v1', capabilityId: capability, model,
      digest: identity.definitionDigest, versionPk: identity.capabilityVersionPk,
      scenarios: scenarios.map(s => ({ id: s.id, versionPk: s.versionPk, digest: s.definitionDigest })) },
    fixtures: { contractId: 'capability-fixtures.v1', capabilityId: capability, model, fixtures: [] },
  }],
};

test('the shared route only passes a bounded list of capability and scenario pairs', async () => {
  const path = selectionPath([a]), calls = [];
  const route = url => declaredWorkspaceResponse(new URL(url, 'http://client'), 'GET', async p => {
    calls.push(p);
    return Response.json(body);
  });
  assert.equal((await route(path)).status, 200);
  assert.deepEqual(calls, [path.replace('/workspace/', '/sfx/v1/')]);
  for (const invalid of [path + '&principalId=someone', path + '&selections=[]',
    '/workspace/fixture-circuits?selections=bad', '/workspace/fixture-circuits?selections=[]',
    '/workspace/fixture-circuits?selections=' + JSON.stringify([['../other','a']])]) {
    assert.equal((await route(invalid)).status, 400);
  }
  assert.equal(calls.length, 1);
  assert.equal(selectionPath(Array(25).fill(a)), null);
  assert.equal(selectionPath([{ ...a, namespace: 'other' }]), null);
});

test('one selection shares the exact drawing and declaration revisions, failed batches retry', async () => {
  let reads = 0;
  const project = fixtureCircuits(async () => { if (!reads++) throw Error(); return body; });
  assert.equal(await project([a]), null);
  const [[first], [same]] = await Promise.all([project([a]), project([a])]);
  assert.equal(first, same);
  assert.equal(reads, 2);
  assert.equal(revisionOf(publishedBoard(first)), revisionOf(publishedBoard(deck)));
  assert.deepEqual(declarationsOf(publishedBoard(first).pin.identity), [body.capabilities[0].fixtures, body.capabilities[0].operations]);
  assert.throws(() => projectedDecks([a], { ...body, model: model + 1 }));
  assert.throws(() => projectedDecks([{ ...a, scenario: a.scenario + '-turn' }], body));
  const wrong = structuredClone(body);
  wrong.capabilities[0].operations.scenarios.find(s => s.id === a.scenario).digest = null;
  assert.throws(() => projectedDecks([a], wrong));
});

test('direct Maintenance restores only the requested occurrence and loads another once on selection', async () => {
  const context = { ...publishedBoard(deck), held: { key: 'current', drafts: [] }, fixtureTrace: {}, fixtureId: 'selected' };
  const rows = RUNS.slice(0, 2).map((run, i) => ({ id: i ? 'selected' : 'older', board: 'current', evidence: { id: run.id, cursor: 12 } }));
  const loaded = [];
  await restoreFixtures(context, new AbortController().signal, { load: async () => rows }, async row => {
    loaded.push(row.id);
    return { recordId: row.id, label: row.id, evidence: row.evidence };
  });
  assert.deepEqual(loaded, ['selected']);
  assert.equal(boardSelection(context).recordId, 'selected');
  const [older] = boardDrafts(context);
  assert.equal(verifyFixture({}, older).state, 'notRun');
  await Promise.all([loadSaved(older), loadSaved(older)]);
  assert.deepEqual(loaded, ['selected', 'older']);
  assert.equal(older.label, 'older');
  assert.equal(older.loadFixture, undefined);
  assert.equal(boardSelection(context).recordId, 'selected');
});
