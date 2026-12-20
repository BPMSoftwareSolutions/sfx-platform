// The same published command in the shared strip, Verify and Ledger. No scene or retained verdict is supplied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { retained } from '../../../tools/live-circuit/catalogue-index.mjs';
import { ACTIVE } from '../api-catalogue/js/publication.js';
import { inspectionOf } from '../sej/js/inspection.js';
import { inspectionQuery } from '../sej/js/verify-circuit.js';
import { inspectedPage, readInspection } from './js/live.js';
import { apply, dockHtml, pageHtml } from './js/view.js';
import { bundle } from './design.mjs';

const { surface, cm, glyphs, look, shell, languages, rules } = bundle();
const data = { surface, cm, glyphs, look, shell, languages, rules, acts: [], scenes: {} };
const capability = 'arrange-agent-conversation';
const query = new URLSearchParams({ capability, source: 'catalogue' });
const signal = new AbortController().signal;

test('Both live views bind the exact selection, start idle and keep fixture payloads out of evidence', async () => {
  const paths = [];
  const context = await readInspection(query, { signal, read: path => { paths.push(path); return retained(); } });
  assert.deepEqual(paths, [ACTIVE]);
  const link = inspectionQuery(inspectionOf(context), context);
  assert.deepEqual([...link.keys()].sort(), ['capability', 'digest', 'source']);
  assert.equal(link.get('capability'), capability);
  const digest = link.get('digest');
  const { D, state } = inspectedPage(data, context, 'verify', digest);
  assert.equal(state.cap, capability);
  assert.equal(state.scene, null);
  assert.deepEqual(state.ran, []);
  assert.deepEqual(inspectedPage(data, context, 'ledger', digest).state.ran, []);
  assert.throws(() => inspectedPage(data, { ...context, cases: context.cases.slice(1) }, 'verify', digest), /REVISION_MISMATCH/);
  const selected = ['derive', 'ob:examples'].reduce((s, t) => apply(D, s, t), state);
  assert.deepEqual(selected.ran, []);
  const done = apply(D, selected, 'run:fixtures');
  assert.equal(done.ran.length, 1);
  const evidence = dockHtml(D, apply(D, done, 'item:1'));
  assert.match(evidence, /success/);
  assert.doesNotMatch(evidence, /"(given|answers|response)"|data-form="ask"/);
  const ledger = pageHtml(D, apply(D, done, 'view:ledger'));
  assert.match(ledger, /COUNTEREXAMPLE/);
  assert.doesNotMatch(ledger, /data-t="gain"|data-t="act:/);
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
