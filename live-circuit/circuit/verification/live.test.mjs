// The same published command in the shared strip, Verify and Ledger. No scene or retained verdict is supplied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { retained } from '../../../tools/live-circuit/catalogue-index.mjs';
import { ACTIVE, verifiedActiveRead } from '../api-catalogue/js/publication.js';
import { commandInspection } from '../api-catalogue/js/app.js';
import { inspectionOf } from '../sej/js/inspection.js';
import { inspectionQuery } from '../sej/js/verify-circuit.js';
import { inspectedPage, readInspection } from './js/live.js';
import { apply, dockHtml, gainOf, pageHtml } from './js/view.js';
import { bundle } from './design.mjs';

const { surface, cm, glyphs, look, shell, languages, rules } = bundle();
const data = { surface, cm, glyphs, look, shell, languages, rules, acts: [], scenes: {} };
const capability = 'arrange-agent-conversation';
const query = new URLSearchParams({ capability, source: 'catalogue' });
const signal = new AbortController().signal;

test('The catalogue strip and Verify pin only the selected command, its graph and fixtures', async () => {
  const response = retained();
  const active = await verifiedActiveRead(response, new Date().toISOString());
  const cap = 'author-capability';
  const board = { cap, E: active, sources: { unrelated: active.circuits[capability] } };
  const context = commandInspection(board, { liveCatalogue: true, active });
  const link = inspectionQuery(inspectionOf({ ...context, D: cm }), context);
  const opened = await readInspection(link, { signal, read: () => response });
  const digest = link.get('digest');
  for (const view of ['verify', 'ledger']) assert.equal(inspectedPage(data, opened, view, digest).state.cap, cap);
  assert.throws(() => inspectedPage(data, { ...opened, cases: [] }, 'verify', digest), /REVISION_MISMATCH/);
});

test('Both live views bind the exact selection, start idle and keep fixture payloads out of evidence', async () => {
  const paths = [];
  const context = await readInspection(query, { signal, read: path => { paths.push(path); return retained(); } });
  assert.deepEqual(paths, [ACTIVE]);
  const link = inspectionQuery(inspectionOf(context), context);
  assert.deepEqual([...link.keys()].sort(), ['capability', 'digest', 'source']);
  assert.equal(link.get('capability'), capability);
  const digest = link.get('digest');
  const { D, state } = inspectedPage(data, context, 'verify', digest);
  assert.equal(gainOf(D, state), null);
  const direct = inspectedPage(data, context, 'ledger', digest);
  assert.equal(gainOf(direct.D, direct.state), null);
  assert.equal(state.cap, capability);
  assert.equal(state.scene, null);
  assert.deepEqual(state.ran, []);
  assert.deepEqual(inspectedPage(data, context, 'ledger', digest).state.ran, []);
  assert.throws(() => inspectedPage(data, { ...context, cases: context.cases.slice(1) }, 'verify', digest), /REVISION_MISMATCH/);
  const derived = apply(D, state, 'derive');
  const single = dockHtml(D, apply(D, derived, 'gain'));
  assert.match(single, />1 check</);
  assert.match(single, />1 press</);
  const selected = ['derive', 'ob:examples'].reduce((s, t) => apply(D, s, t), state);
  assert.deepEqual(selected.ran, []);
  const done = apply(D, selected, 'run:fixtures');
  assert.equal(done.ran.length, 1);
  const evidence = dockHtml(D, apply(D, done, 'item:1'));
  assert.match(evidence, /success/);
  assert.doesNotMatch(evidence, /"(given|answers|response)"|data-form="ask"/);
  // Examples 3 and 4 reach RETURNED, the outcome they expect, with a refusal as the answer (the audit of December 20, D6). That is
  // evidence, never a pass and never a counterexample: the obligation claims nothing, and says why.
  const ledger = pageHtml(D, apply(D, done, 'view:ledger'));
  assert.doesNotMatch(ledger, /COUNTEREXAMPLE/);
  assert.match(ledger, /Nothing claimed · EXPECTED_REFUSAL/);
  assert.doesNotMatch(ledger, /data-t="act:/);
  assert.match(ledger, /data-t="gain"/);
  const g = gainOf(D, done);
  assert.equal(g.before, 6);
  assert.equal(g.here, 2);
  assert.equal(g.records.inspection, digest);
  assert.deepEqual(g.records.runs[0].checks.map(x => x.state), ['success','success','failed','failed','success']);
  assert.deepEqual(g.records.runs[0].checks.map(x => x.reason), [null, null, 'EXPECTED_REFUSAL', 'EXPECTED_REFUSAL', null]);
  assert.equal(g.records.runs[0].disposition, null);
  assert.equal(g.records.runs[0].reason, 'EXPECTED_REFUSAL');
  const panel = dockHtml(D, apply(D, done, 'gain'));
  assert.match(panel, /2 presses/);
  assert.doesNotMatch(panel, /COUNTEREXAMPLE/);
  assert.doesNotMatch(panel, /simulated|"(given|answers|response)"/);
  const repeated = gainOf(D, apply(D, done, 'run:fixtures'));
  assert.equal(repeated.before, 6);
  assert.equal(repeated.here, 3);
  assert.deepEqual(repeated.records.runs.map(r => r.counted), [5, 0]);
  let many = done;
  for (let i = 0; i < 6; i++) many = apply(D, many, 'run:fixtures');
  const bars = dockHtml(D, apply(D, many, 'gain'));
  assert.match(bars, />8 presses</);
  assert.deepEqual([...bars.matchAll(/--fv-w: (\d+)%/g)].map(m => Number(m[1])), [75, 100]);
  assert.deepEqual(gainOf(D, apply(D, done, 'view:ledger')), g);
});

test('No unqualified catalogue substitution on a failed, ambiguous or mismatched estate read', async () => {
  const q = new URLSearchParams({ capability, namespace: 'sidefx:capabilities' });
  for (const status of [403, 404, 503]) {
    const paths = [];
    const read = path => { paths.push(path); throw Object.assign(Error('UNREAD'), { status }); };
    await assert.rejects(readInspection(q, { signal, read }), /UNREAD/);
    assert.equal(paths.length, 1);
  }
  await assert.rejects(readInspection(q, { signal, read: () => ({ capabilityId: capability }) }), /SELECTION_MISMATCH/);
  const paths = [];
  const read = path => {
    paths.push(path);
    if (path === ACTIVE) return retained();
    throw Object.assign(Error('CAPABILITY_NOT_FOUND'), { status: 404 });
  };
  const context = await readInspection(q, { signal, read });
  assert.equal(context.doc.id, capability);
  assert.deepEqual(paths.map(p => p.split('?')[0].split('/').at(-1)), ['scenario', 'details', 'active']);
});
