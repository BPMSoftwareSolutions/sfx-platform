// The ontology review ties out: projected from the review of 2026-12-05's reads (the kept evidence, answered through the
// client's workspace adapter as both clients receive it), every document a screen draws is the one the design laid out
// from the same reads (docs/ontology-maintenance/evidence/<day>/design, sfx-website 1ddef256). The design draws a few
// subjects it picked; those picks are read from its own documents and handed to the engine, as a person opening them
// would, so nothing expected is typed here. Every projection also holds its contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { DAYS, keptReads, design } from './ontology-kept.mjs';
import { READS, readsOf, reviewOf, recordsOf, declarationOf, familyOf, providerOf, explorerOf, relationshipsOf, linker, sampleOf, openOf, idsOf, familiesOf, calledOf } from './ontology-review.js';
import { checks, surface, held } from './ontology-data.js';

for (const day of DAYS) {
  const dir = new URL(`../../docs/ontology-maintenance/evidence/${day}/design/`, import.meta.url);
  const names = async sub => (await readdir(new URL(sub + '/', dir))).filter(n => n.endsWith('.json')).sort();
  const subjects = await Promise.all((await names('subjects')).map(async n => [n, await design(day, 'subjects/' + n)]));
  const graphs = await Promise.all((await names('graphs')).map(async n => [n, await design(day, 'graphs/' + n)]));
  const ids = prefix => subjects.filter(([n]) => n.startsWith(prefix)).map(([, d]) => d.id);
  const titles = prefix => [...new Set(graphs.filter(([n]) => n.startsWith(prefix)).map(([, g]) => g.title))];
  // The subjects the design draws pages for, by the list a repair names.
  const prefer = { declarations: ids('declaration-'), providers: ids('provider-'), families: ids('family-'), explorer: titles('explorer-'), relationships: titles('relationships-') };
  const linkOf = linker((screen, id) => (prefer[screen] ?? []).includes(id));
  const want = await design(day, 'review/review.json');
  const K = readsOf(await keptReads(day));
  const P = reviewOf(K, checks, surface, { environment: want.read.environment, prefer });
  const R = recordsOf(K, checks);

  test(`${day}: the review is the design's`, () => {
    assert.deepEqual(P.review, want);
    held('review', P.review);
  });
  // The review says which route its catalogue was read from: the kept reads keep theirs (reads.json), and reads that
  // name none were read from the published backend the page reads (READS).
  test(`${day}: the review names the route its catalogue was read from`, async () => {
    const index = JSON.parse(await readFile(new URL(`../../docs/ontology-maintenance/evidence/${day}/reads.json`, import.meta.url), 'utf8'));
    assert.equal(P.review.read.catalogue.route, index.reads.find(r => r.file === 'circuits.json.gz').route);
    const live = reviewOf(readsOf({ ...(await keptReads(day)), catalogueRoute: undefined }), checks, surface, { environment: want.read.environment });
    assert.equal(live.review.read.catalogue.route, READS.catalogue);
    held('review', live.review);
  });
  test(`${day}: the status vocabulary and the classification are the design's`, async () => {
    assert.deepEqual(P.vocabulary, await design(day, 'review/vocabulary.json'));
    assert.deepEqual(P.classification, await design(day, 'review/classification.json'));
    held('review', P.vocabulary); held('review', P.classification);
  });
  for (const [name, want] of subjects.filter(([n]) => n.startsWith('declaration-'))) test(`${day}: ${name}`, () => {
    const got = declarationOf(want.id, K, R, checks, P.findings);
    assert.deepEqual(got, want); held('subject', got);
  });
  const newest = Math.max(...subjects.filter(([n]) => n.startsWith('family-')).map(([, f]) => f.lineage.length));
  for (const [name, want] of subjects.filter(([n]) => n.startsWith('family-'))) test(`${day}: ${name}`, () => {
    const got = familyOf(want.id, K, R, checks, newest);
    assert.deepEqual(got, want); held('subject', got);
  });
  for (const [name, want] of subjects.filter(([n]) => n.startsWith('provider-'))) test(`${day}: ${name} and its graph`, async () => {
    const got = providerOf(want.id, R, checks, linkOf);
    assert.deepEqual(got.subject, want); held('subject', got.subject);
    assert.deepEqual(got.graph, await design(day, 'graphs/' + name)); held('graph', got.graph);
  });
  for (const [name, want] of graphs.filter(([n]) => n.startsWith('explorer-'))) test(`${day}: ${name}`, () => {
    const [, hops, incoming] = /-hops-(\d)-(true|false)\.json$/.exec(name);
    const got = explorerOf(want.title, Number(hops), incoming === 'true', K, R, checks, linkOf);
    assert.deepEqual(got, want); held('graph', got);
  });
  for (const [name, want] of graphs.filter(([n]) => n.startsWith('relationships-'))) test(`${day}: ${name}`, () => {
    const got = relationshipsOf(want.title, R, checks, linkOf);
    assert.deepEqual(got, want); held('graph', got);
  });

  // The platform picks nothing: every finding opens the place its subject is repaired, and every subject a finding
  // names, every node of every graph laid out from it, opens where a thing of its kind is worked on.
  test(`${day}: with no picks, every finding opens its subject and every subject lays out`, () => {
    const own = reviewOf(K, checks, surface, { environment: want.read.environment });
    held('review', own.review);
    const opens = linker((screen, id, kind) => (screen === 'providers') === (kind === 'provider'));
    for (const f of own.review.findings.filter(f => f.found)) {
      const rule = checks.rules.find(r => r.id === f.id);
      assert.equal(f.opens, Boolean(rule.repair.query), f.id);
      assert.equal(f.subject, own.findings.find(x => x.id === f.id).keys[0], f.id);
    }
    for (const f of own.findings.filter(f => f.found && f.scope === 'sample')) {
      const rule = checks.rules.find(r => r.id === f.id);
      if (rule.repair.workspace === 'declarations') held('subject', declarationOf(f.subject, K, R, checks, own.findings));
      if (rule.repair.workspace === 'providers') {
        const p = providerOf(f.subject, R, checks, opens);
        held('subject', p.subject); held('graph', p.graph);
        assert(p.graph.nodes.every(n => n.kind === 'more' || n.to), f.id + ': every node opens');
      }
    }
  });

  // The sample is the one the checks name: the declarations they include that the catalogue holds, then every stride-th
  // entry of the catalogue from the offset, in that order, as the review asked for them.
  test(`${day}: the sample is the checks', in the order the review read it`, async () => {
    const { catalogue, tried } = await keptReads(day);
    assert.deepEqual(sampleOf(catalogue, checks), tried);
  });

  // What each screen offers to open is what the review names and what is read, never a pick: the subject each finding
  // names for the screen, the worst first; the explorer reaches every capability, those subjects first. Every option
  // carries the key its address takes.
  test(`${day}: every screen offers what the review names, and opens it by its key`, () => {
    const own = reviewOf(K, checks, surface, { environment: want.read.environment });
    const open = openOf(own, R, checks), ids = idsOf(R);
    held('open', open);
    for (const [list, options] of Object.entries(open)) {
      assert.equal(new Set(options.map(o => o.id)).size, options.length, list + ': each option once');
      for (const o of options) assert.equal(ids.get(o.id) ?? o.label, o.label, `${list}: ${o.id} opens ${o.label}`);
    }
    const subjects = list => [...new Set(own.findings.filter(f => f.found && checks.rules.find(r => r.id === f.id).repair.in === list).map(f => f.subject))];
    assert.deepEqual(open.declarations.map(o => o.label), subjects('declarations'));
    assert.deepEqual(open.providers.map(o => o.label), subjects('providers'));
    assert.deepEqual(open.capabilities.slice(0, open.declarations.length), open.declarations);
    for (const id of [...R.entries.map(e => e.id), ...R.mechanics.map(m => m.id)]) assert(open.capabilities.some(o => o.label === id), id);
    assert.deepEqual(open.families.map(o => o.label), familiesOf(R).map(f => f.id));
    assert.deepEqual(open.relationships.map(o => o.label), calledOf(R));
    assert.deepEqual(new Set(open.terms.map(o => o.id)), new Set(Object.keys(own.vocabulary.terms)));
    assert.deepEqual(open.terms.slice(0, Object.keys(own.vocabulary.reviews).length).map(o => o.id), Object.keys(own.vocabulary.reviews));
  });

  // Before the sample is read, a check over it is unread: neither found nor clean, and the review says what it read.
  test(`${day}: before the sample is read, its checks say so`, async () => {
    const { catalogue, catalogueAt, topology } = await keptReads(day);
    const own = reviewOf(readsOf({ catalogue, catalogueAt, topology }), checks, surface, { environment: want.read.environment });
    held('review', own.review);
    const sample = own.review.findings.filter(f => f.scope === 'sample');
    assert(sample.length && sample.every(f => f.read === false && !f.found), 'every sample check is unread');
    assert(own.review.findings.filter(f => f.scope !== 'sample').every(f => f.read === undefined), 'every other check is read');
    assert.equal(own.review.read.sample.read, 0);
  });
}
