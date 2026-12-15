// The API catalogue as the page reads it (js/catalogue-of.js), from the receipts publish-host-capabilities answered on
// api-staging (the retained API evidence in docs/maintenance/evidence/2026-12-07/publish-host-capabilities): every
// publication is a generation, named by its number and its digest, following the catalogue it was published after; the
// pointer stands where the newest activation, rollback or read put it; a rolled-back generation names its rollback; what
// no receipt carries is drawn as not read yet; and the catalogue holds its contract. Nothing expected is typed here: each
// expectation is read from the receipts themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, contracts } from './js/data.js';
import { holds } from '../workbench/js/data.js';
import { catalogueOf, publisherHistory } from './js/catalogue-of.js';
import { initial, step, view } from './js/app.js';
import { generationsOf, moveBlock, publishableOf } from './js/model.js';
import { liveD, retainedActive } from './retained.mjs';
import { engineeringParts } from './js/engineering-of.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/publish-host-capabilities/', import.meta.url);
const receipts = JSON.parse(gunzipSync(await readFile(new URL('receipts.json.gz', EVIDENCE))).toString('utf8'));
// Each receipt as the run that answered it: an earlier receipt names no run of its own.
const outputs = receipts.map((r) => ({ ...r.output, runId: r.runId }));
const C = catalogueOf(A.catalogue, receipts);

test('opening checks the newest output first, bounds the initial history and preserves every older receipt in order', async () => {
  const asked = [], received = [];
  let inFlight = 0, peak = 0;
  const history = publisherHistory(receipts, async id => {
    asked.push(id);
    peak = Math.max(peak, ++inFlight);
    await Promise.resolve();
    inFlight--;
    return receipts.find(r => r.runId === id);
  }, batch => {
    if (!received.length) assert.deepEqual(batch, [receipts[0]]);
    received.push(...batch);
  });
  const opening = history.more();
  assert.deepEqual(asked, [receipts[0].runId]);
  await Promise.all([opening, history.more()]);
  assert.equal(asked.length, 4);
  assert.equal(history.state.busy, false);
  assert.deepEqual(received, receipts.slice(0, 4));
  await history.more();
  assert.equal(asked.length, 12);
  while (history.state.read < history.state.total) await history.more();
  await history.more();
  assert.equal(peak, 2);
  assert.equal(history.state.missing, 0);
  assert.deepEqual(asked, receipts.map(r => r.runId));
  assert.deepEqual(catalogueOf(A.catalogue, received), C);
});

test('unreadable history and a missing latest receipt are explicit and never promote an older receipt to latest', async () => {
  const missing = publisherHistory(null, assert.fail, assert.fail);
  await missing.more();
  assert.equal(missing.state.unavailable, true);
  const received = [];
  const history = publisherHistory(receipts, async runId => runId === receipts[0].runId ? { runId, output: null }
    : receipts.find(r => r.runId === runId), batch => received.push(...batch));
  await history.more();
  assert.equal(history.state.missing, 1);
  assert.deepEqual(received[0], { runId: receipts[0].runId, output: null });
  assert.equal(received[1], receipts[1]);
});

test('the live toolbar, navigation and editor work while the active read is outstanding', () => {
  const D = { ...liveD(null, null, {}, []), readingActive: true, readingLatest: true };
  let S = initial(D, { framed: true });
  const html = view(S, D);
  assert.match(html, /data-t="top:new"/);
  assert.match(html, /data-t="act:read"[^>]*disabled/);
  assert(html.includes(A.surface.catalogue.page.commands));
  assert(!html.includes('could not be read'));
  assert(!html.includes('data-t="command:'));
  assert.match(view(step(S, { sql: true }, D), D), /stage v-sql/);
  S = step(S, { edit: 'new' }, D);
  S = step(S, { form: { id: 'read-active-host-catalog' } }, D);
  D.catalogue = catalogueOf(A.catalogue, receipts.slice(0, 4));
  S = { ...S, ...generationsOf(D) };
  assert(S.pointer);
  assert.match(view(S, D), /data-t="ok"[^>]*disabled/);
  assert.equal(S.form.id, 'read-active-host-catalog');
  assert.equal(moveBlock(S, D, S.gens[0], 'activate'), D.surface.catalogue.page.reading);
});

test('verified commands can be drawn before history, and the latest receipt is awaited before choosing the wire contract', () => {
  const D = { ...liveD(retainedActive(), null, {}, []), readingLatest: true };
  const S = initial(D);
  const command = S.E.commands[0].id;
  assert(view(S, D).includes('data-t="command:' + command + '"'));
  const draft = step(step(step(S, { sel: 'command:' + command }, D), { act: 'retire' }, D), { commit: true }, D);
  assert(draft.changes.length);
  assert.equal(publishableOf(draft, D), 0);
  assert.match(view(draft, D), /data-t="top:publish"[^>]*disabled/);
  assert(publishableOf(draft, { ...D, readingLatest: false }));
});

test('the receipts are the publisher\'s, newest first', () => {
  assert(receipts.length > 0);
  for (const o of outputs) assert.equal(o.contractId, 'host-catalog-receipt.v1');
  assert.equal(C.source.run, receipts[0].runId);
  assert.equal(C.source.runs, receipts.length);
});

test('the catalogue read from them holds its contract, and says what no receipt carries', () => {
  assert.deepEqual(holds(contracts, 'catalogue', C), []);
  for (const at of ['/host', '/commands', '/generations/commands']) assert(at in C.unread, at);
  assert.equal(C.host, null);
  assert.deepEqual(C.commands, []);
});

test('every publication is one generation, by its number and digest, following the catalogue it was published after', () => {
  const published = outputs.filter((o) => o.operation === 'publish' && o.status === 'PUBLISHED' && !o.failures?.length);
  assert.equal(C.generations.length, new Set(published.map((o) => o.candidateDigest)).size);
  for (const o of published) {
    const g = C.generations.find((x) => x.digest === o.candidateDigest);
    assert(g, o.candidateDigest);
    assert.equal(g.generation, o.generation);
    assert.equal(g.follows, o.previousCatalogDigest);
  }
});

test('the pointer stands where the newest activation, rollback or read put it, and on one generation only', () => {
  const newest = outputs.find((o) => !o.failures?.length && (o.status === 'ACTIVATED' || o.operation === 'read'));
  const digest = newest.operation === 'read' ? newest.previousCatalogDigest : newest.candidateDigest;
  const active = C.generations.filter((g) => g.state === 'active');
  assert.equal(active.length, 1);
  assert.equal(active[0].digest, digest);
  // The page stands on it: the state the screens start from names it as the pointer.
  assert.equal(initial({ ...A, catalogue: C, circuits: {}, estate: [], engine: {}, ...engineeringParts(A) }).pointer, active[0].id);
});

test('a generation rolled back from names the rollback that left it, and a refused activation moves nothing', () => {
  for (const o of outputs.filter((x) => x.operation === 'rollback' && x.status === 'ACTIVATED')) {
    const back = C.generations.find((g) => g.rolledBack?.run === o.runId);
    assert(back, `rollback ${o.runId} names no generation it left`);
    assert.equal(back.rolledBack.to, C.generations.find((g) => g.digest === o.candidateDigest)?.id);
  }
  for (const o of outputs.filter((x) => x.failures?.length)) assert(!C.generations.some((g) => g.activate?.run === o.runId), o.runId);
});
