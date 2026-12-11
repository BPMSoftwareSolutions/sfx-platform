// The host the API catalogue draws, as the page reads it (js/host-of.js), from what api-staging answered (the retained API
// evidence in docs/maintenance/evidence/2026-12-07/api-catalogue-host): the hosted-execution profile the host publishes,
// the newest completed publish-host-capabilities run's events (read-api-host-configuration's answer inside it, the image
// it ran on, the bootstrap's pin and the bootstrap's capabilities) and the newest completed verify-capability-evolution
// run (its receipt and its run). Every member a read carried equals what that read carried; every member no read carried
// is null and named in `unread`; the catalogue holds its contract; and the host is drawn, its unread members as not read
// yet. Nothing expected is typed here: each expectation is read from the evidence itself, found the plain way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, SEJ, contracts } from './js/data.js';
import { W, holds } from '../workbench/js/data.js';
import { catalogueOf } from './js/catalogue-of.js';
import { hostOf } from './js/host-of.js';
import { initial, step, view } from './js/app.js';
import { engineeringParts } from './js/engineering-of.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/api-catalogue-host/', import.meta.url);
const kept = async (/** @type {string} */ f) => JSON.parse(gunzipSync(await readFile(new URL(f, EVIDENCE))).toString('utf8'));
const profile = await kept('profile.json.gz');
const events = (await kept('publisher-events.json.gz')).events;
const proof = { output: await kept('proof-output.json.gz'), run: await kept('proof-run.json.gz') };
const reads = JSON.parse(await readFile(new URL('reads.json', EVIDENCE), 'utf8'));
const C = hostOf(catalogueOf(A.catalogue, []), { profile, events, proof });

// What the reads carried, found the plain way: the profile's text, and the cells and events the run names.
const text = JSON.parse(profile.profileText);
const answer = events.find((e) => String(e.payload?.cellId ?? '').endsWith('read-api-host-configuration.answer'))?.payload.outcomeShape.payload;
const started = events.find((e) => e.kind === 'run.started').payload;
const exited = events.find((e) => e.kind === 'run.exited').payload;
const bootstrap = events.find((e) => String(e.payload?.cellId ?? '').endsWith('examine:expression.bindings.bootstrapCapabilities'))?.payload.outcomeShape.payload;

test('the evidence is the host\'s: its profile, the publisher\'s newest completed run, and the evolution proof\'s', () => {
  assert.equal(profile.contractId, 'hosted-execution-profile-reading.v1');
  assert.equal(events[0].payload.capability.subject, 'publish-host-capabilities');
  assert.equal(proof.output.contractId, 'capability-evolution-receipt.v1');
  assert.equal(proof.output.runId, reads.proof.runId);
  assert.equal(answer?.contractId, 'api-host-configuration.v1');
  assert(Array.isArray(bootstrap) && bootstrap.length > 0);
});

test('the catalogue with its host holds its contract', () => {
  assert.deepEqual(holds(contracts, 'catalogue', C), []);
});

test('the host is the one the profile names, on the image the publisher ran on, under the bootstrap pin it ran under', () => {
  assert.equal(C.host.origin, text.host.endpoint);
  assert.equal(C.host.cluster, text.host.deployment);
  assert.deepEqual(C.host.kernels, text.runtime.languages.map((/** @type {any} */ l) => l.language));
  assert.equal(C.host.image, started.imageDigest);
  assert.equal(C.host.pin, exited.authorities.find((/** @type {any} */ a) => a.capabilityId === 'publish-host-capabilities').snapshotId);
  // The proof's host files are this host's only where the proof ran on the same image.
  if (proof.output.imageDigest === started.imageDigest) assert.equal(C.host.files, proof.output.hostFilesDigest);
  else { assert.equal(C.host.files, null); assert('/host/files' in C.unread); }
  for (const k of ['namespace', 'revision', 'built', 'acceptance', 'routes']) {
    assert.equal(C.host[k], null, k);
    assert(`/host/${k}` in C.unread, k);
  }
});

test('the store and the governed lane are read-api-host-configuration\'s answer', () => {
  const H = answer.hostCatalog;
  assert.deepEqual({ ...C.host.store, documents: undefined }, { bucket: H.bucket, pointer: H.pointer, refreshSeconds: H.refreshSeconds, staleSeconds: H.staleSeconds, publisher: H.publisherCredentialReference, documents: undefined });
  assert.equal(C.host.store.documents, null);
  assert('/host/store/documents' in C.unread);
  assert.deepEqual(C.governed, { capabilities: answer.governedChanges.capabilities, languages: answer.governedChanges.languages });
  assert(!('/governed' in C.unread));
  assert(!('/host' in C.unread));
});

test('the evolution proof is verify-capability-evolution\'s receipt, timed by its run; what it does not carry is unread', () => {
  const o = proof.output;
  assert.equal(C.proof.run, o.runId);
  assert.equal(C.proof.contract, o.contractId);
  assert.equal(C.proof.disposition, o.disposition);
  assert.deepEqual(C.proof.properties, o.properties);
  assert.equal(C.proof.seconds, Math.round((Date.parse(proof.run.endedAt) - Date.parse(proof.run.startedAt)) / 1000));
  for (const k of ['pod', 'revision']) { assert.equal(C.proof[k], null, k); assert(`/proof/${k}` in C.unread, k); }
  assert(!('/proof' in C.unread));
});

test('the bootstrap is the capabilities the publisher examined a candidate against, their routes and documents unread', () => {
  assert.deepEqual(C.bootstrap.map((/** @type {any} */ b) => b.id), bootstrap);
  for (const b of C.bootstrap) for (const k of ['routes', 'callers', 'meaning', 'digest']) assert.equal(b[k], null, `${b.id} ${k}`);
  for (const k of ['routes', 'callers', 'meaning', 'digest']) assert(`/bootstrap/${k}` in C.unread, k);
  assert(!('/bootstrap' in C.unread));
});

test('what no read carries stays unread: the installed providers, the refusals, the incident, the commands', () => {
  for (const k of ['installed', 'refusals', 'incident']) { assert.equal(C[k], null, k); assert(`/${k}` in C.unread, k); }
  assert.deepEqual(C.commands, []);
  assert('/commands' in C.unread);
});

test('with nothing read, the host is as the base document leaves it', () => {
  const base = catalogueOf(A.catalogue, []);
  assert.deepEqual(hostOf(base, {}), base);
});

test('with only the profile read, the host stands on it and every other member says it is not read yet', () => {
  const P = hostOf(catalogueOf(A.catalogue, []), { profile });
  assert.deepEqual(holds(contracts, 'catalogue', P), []);
  assert.equal(P.host.origin, text.host.endpoint);
  for (const k of ['image', 'pin', 'store']) { assert.equal(P.host[k], null, k); assert(`/host/${k}` in P.unread, k); }
  for (const k of ['governed', 'proof', 'bootstrap']) { assert.equal(P[k], null, k); assert(`/${k}` in P.unread, k); }
});

// The page draws it: the host row with what was read, each part's lens with each member read or said as not read yet.
const D = { ...A, catalogue: C, circuits: {}, estate: [], engine: { ...W, models: { providers: [], roles: [] }, ...SEJ }, ...engineeringParts(A) };
const bad = /undefined|NaN|\[object |>null</;

test('the host row draws each part read, and nothing undefined', () => {
  const html = view(initial(D, { framed: true }), D);
  assert.doesNotMatch(html, bad);
  assert(html.includes(text.host.deployment), 'the cluster is not drawn');
  assert(html.includes(String(answer.hostCatalog.pointer)), 'the store\'s pointer is not drawn');
  assert(html.includes(`${answer.governedChanges.capabilities.length} `), 'the governed lane is not counted');
  assert(html.includes(`${bootstrap.length} `), 'the bootstrap is not counted');
});

test('each part of the host opens a lens with what was read, and says what was not', () => {
  const S0 = initial(D, { framed: true });
  for (const part of ['host', 'store', 'bootstrap', 'governed', 'installed', 'proof']) {
    const html = view(step(S0, { sel: `host:${part}` }, D), D);
    assert.doesNotMatch(html, bad, part);
    if (part === 'host') { assert(html.includes(C.host.image.slice(7, 19)) || html.includes(C.host.image), 'the image'); assert(html.includes(A.surface.catalogue.unread), 'the revision unread'); }
    if (part === 'store') { assert(html.includes(answer.hostCatalog.bucket)); assert(html.includes(A.surface.catalogue.unread), 'the documents unread'); }
    if (part === 'bootstrap') for (const id of bootstrap.slice(0, 3)) assert(html.includes(id), id);
    if (part === 'governed') assert(html.includes(answer.governedChanges.languages[0]));
    if (part === 'installed') assert(html.includes(A.surface.catalogue.unread));
    if (part === 'proof') { assert(html.includes(proof.output.runId.slice(0, 8))); for (const p of Object.keys(proof.output.properties)) assert(html.includes(p), p); }
  }
  // A bootstrap capability opens with what was read of it: its ID, its routes and document not read yet.
  const b = view(step(S0, { sel: `boot:${bootstrap[0]}` }, D), D);
  assert.doesNotMatch(b, bad);
  assert(b.includes(bootstrap[0]));
  assert(b.includes(A.surface.catalogue.unread));
});
