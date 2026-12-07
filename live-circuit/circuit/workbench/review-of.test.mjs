// The review lay-out ties out: laid out from the review of 2026-12-05's read (the retained API evidence in
// docs/ontology-maintenance/evidence/2026-12-05, made into the kept read the design's scripts/review.mjs read), with the
// platform's checks (data/review-checks.json), every document is the one the circuit maintenance design laid out from the
// same read (docs/maintenance/design/review.json.gz, sfx-website bb9a8b07), and each holds its platform contract.
// Nothing expected is typed here: the design's documents and the circuits it held when it laid them out are read from the
// reference, and the kept read from the evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { reviewOf } from './js/review-of.js';
import { problems, unknown } from '../contract-check.js';

const here = (/** @type {string} */ rel) => new URL(rel, import.meta.url);
const json = async (/** @type {URL} */ url) => JSON.parse(await readFile(url, 'utf8'));
const packed = async (/** @type {URL} */ url) => JSON.parse(gunzipSync(await readFile(url)).toString('utf8'));
const EVIDENCE = '../../../docs/ontology-maintenance/evidence/2026-12-05/';

/**
 * The kept read, as the design's readKept(dir) made it of the folder its scripts/review-read.mjs kept, from the evidence
 * of the same reads: the catalogue (circuits.json: the answer's list); every declaration read in full, in the order of its
 * file name (details/<id>.json); the sample's log (sample-log.json), each read with its status and, for a refusal, the
 * code its answer's body gave (the evidence keeps the body, review-read.mjs kept the code); the topology; when the first
 * declaration was read; and the host. A details read the evidence marks `sample: false` was read in full apart from the
 * sample: kept with the declarations, not in the sample's log.
 */
async function keptRead() {
  const index = await json(here(EVIDENCE + 'reads.json'));
  const body = await packed(here(EVIDENCE + 'circuits.json.gz'));
  const texts = await packed(here(EVIDENCE + 'details.json.gz'));
  /** @type {Record<string, any>} */
  const details = {};
  for (const file of Object.keys(texts).map(id => `${id}.json`).sort()) details[file.slice(0, -5)] = JSON.parse(texts[file.slice(0, -5)]);
  const log = index.reads.filter((/** @type {any} */ r) => r.id && r.sample !== false)
    .map((/** @type {any} */ r) => ({ id: r.id, status: r.status ?? 'unread', code: r.body?.error?.code }));
  return {
    catalogue: Array.isArray(body) ? body : body.circuits ?? [], details, log,
    topology: await packed(here(EVIDENCE + 'topology.json.gz')),
    readAt: Object.values(details).map(d => d.readAt).filter(Boolean).sort()[0] ?? null,
    host: index.host ?? null,
  };
}

const want = await packed(here('../../../docs/maintenance/design/review.json.gz'));
const checks = await json(here('data/review-checks.json'));
const registry = await json(here('registry.json'));
// The design laid its review out with --environment Staging, beside the circuits it held then (its data/circuits).
const got = reviewOf(await keptRead(), checks, { environment: 'Staging', held: want.held });

// The design names its draft contracts by their path from the document (../../contracts/review.draft.schema.json); the
// platform names its own from the workbench folder (contracts/review.schema.json). That is the only rewrite.
const platformed = (/** @type {any} */ doc) => {
  const $schema = doc.$schema.replace(/^(?:\.\.\/)+contracts\/([a-z-]+)\.draft\.schema\.json$/, 'contracts/$1.schema.json');
  assert.notEqual($schema, doc.$schema, `the design names ${doc.$schema}`);
  return { ...doc, $schema };
};

test('the read the review is laid out from is the one the design read: 862 entries, 68 tried, 62 read', () => {
  assert.deepEqual([got.review.read.at, got.review.read.catalogue.entries, got.review.read.sample.tried, got.review.read.sample.read],
    [want.review.read.at, want.review.read.catalogue.entries, want.review.read.sample.tried, want.review.read.sample.read]);
});

test('the review is the design\'s: what was read, its figures, its levels and every finding', () => {
  assert.deepEqual(got.review, platformed(want.review));
});

test('the vocabulary is the design\'s', () => {
  assert.deepEqual(got.vocabulary, platformed(want.vocabulary));
});

test('the classification is the design\'s', () => {
  assert.deepEqual(got.classification, platformed(want.classification));
});

test('the version families are the design\'s, in the order the checks draw them', () => {
  assert.deepEqual(got.families.map((/** @type {any} */ f) => f.id), checks.drawn.families);
  assert.deepEqual(got.families, want.families.map(platformed));
});

test('the providers are the design\'s, in the order the checks draw them', () => {
  assert.deepEqual(got.providers.map((/** @type {any} */ p) => p.id), checks.drawn.providers);
  assert.deepEqual(got.providers, want.providers.map(platformed));
});

const laidOut = [['review', got.review], ['vocabulary', got.vocabulary], ['classification', got.classification],
  ...got.families.map((/** @type {any} */ f) => [`family ${f.id}`, f]), ...got.providers.map((/** @type {any} */ p) => [`provider ${p.id}`, p])];
for (const [name, doc] of laidOut) test(`the ${name} holds the registered contract it names`, async () => {
  assert(registry.contracts.includes(doc.$schema), `${name} names ${doc.$schema}`);
  const schema = await json(here(doc.$schema));
  assert.deepEqual(unknown(schema), []);
  assert.deepEqual(problems(schema, doc), []);
});
