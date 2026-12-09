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
import { catalogueOf } from './js/catalogue-of.js';
import { initial } from './js/app.js';
import { engineeringParts } from './js/engineering-of.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/publish-host-capabilities/', import.meta.url);
const receipts = JSON.parse(gunzipSync(await readFile(new URL('receipts.json.gz', EVIDENCE))).toString('utf8'));
// Each receipt as the run that answered it: an earlier receipt names no run of its own.
const outputs = receipts.map((r) => ({ ...r.output, runId: r.runId }));
const C = catalogueOf(A.catalogue, receipts);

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
