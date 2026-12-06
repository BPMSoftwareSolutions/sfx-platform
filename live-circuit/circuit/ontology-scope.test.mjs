// Every ontology maintenance screen's scope, built as both clients build it (ontology-scope.js) over the kept evidence's
// reads (ontology-kept.mjs): every subject a screen's address opens is the one its control offers first, every subject
// and graph it names is projected and holds its contract, an index over the subjects a screen opens finds them once they
// are read, the address sets an input only to a value it takes, and before the sample is read every screen still builds.
// Nothing expected is typed here: what a screen offers comes from the review of the same reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, keptReads } from './ontology-kept.mjs';
import { scopeOf, projectionsOf, SELECT } from './ontology-scope.js';
import { resolve } from './console-blocks.js';
import { checks, surface, pages, files, held } from './ontology-data.js';

const measures = pages.trends.inputs.measure.options;
// The subjects and graphs a page names by its inputs alone (@subjects/<kind>-{@inputs/<name>}…), each with its contract.
const heads = page => [...new Set([...JSON.stringify(page).matchAll(/@(subjects|graphs)\/([a-z]+-(?:\{@inputs\/[a-z]+\}|-|[a-z0-9])+)/g)]
  .map(m => `@${m[1]}/${m[2].replace(/-$/, '')}`))].filter(h => h.includes('{@inputs/'));
const build = (page, P, query = '') => scopeOf(page, { files, projections: P.projections, query: new URLSearchParams(query) });

for (const day of DAYS) {
  const reads = await keptReads(day);
  const full = () => projectionsOf(reads, { checks, surface, measures });
  const unsampled = () => projectionsOf({ catalogue: reads.catalogue, catalogueAt: reads.catalogueAt, topology: reads.topology }, { checks, surface, measures });

  for (const page of Object.values(pages)) test(`${day}: ${page.id} opens what it offers first, and every subject it names is projected`, () => {
    const P = full(), { scope, found } = build(page, P);
    assert.deepEqual(found, [], 'every index places what it reads');
    for (const [name, d] of Object.entries(page.inputs ?? {})) {
      const c = scope.control[name];
      // The change sets are the person's own: holding none, the screen offers none and opens none.
      if (d.from === '@open/changes') assert.equal(scope.inputs[name], c.options[0]?.id ?? '', name);
      else if (d.from) {
        assert(c.options.length, `${name}: the review offers a subject`);
        assert.equal(scope.inputs[name], c.options[0].id, `${name}: opens the first it offers`);
        assert.deepEqual(c.options.filter(o => o.selected).map(o => o.id), [scope.inputs[name]], `${name}: its control lights it`);
      } else if (d.kind === 'choice') assert(d.options.some(o => o.id === scope.inputs[name]), name);
    }
    for (const head of heads(page)) {
      const v = resolve(head, scope);
      assert(v !== undefined, `${head} is projected (${resolve(head.replace(/^@[a-z]+\//, ''), scope)})`);
      held(head.startsWith('@subjects/') ? 'subject' : 'graph', v);
    }
  });

  test(`${day}: an index over the subjects a screen opens finds them once they are made`, () => {
    const P = full(), page = pages.declarations;
    const first = build(page, P).scope;
    assert(resolve('@subjects/declaration-{@inputs/decl}', first));
    const again = build(page, P).scope;
    assert(resolve('@lvl/{@inputs/decl}-{@inputs/level}/item', again), 'the level of the declaration open is found');
  });

  test(`${day}: the address sets an input only to a value it takes`, () => {
    const P = full(), offered = P.projections.open.declarations;
    const at = q => build(pages.declarations, P, q).scope;
    assert.equal(at('decl=' + offered[1].id).inputs.decl, offered[1].id);
    for (const bad of ['../x', 'A', 'x/y', '{@inputs/level}', '']) assert.equal(at('decl=' + encodeURIComponent(bad)).inputs.decl, offered[0].id, bad);
    const other = P.projections.open.relationships.map(o => o.id).find(id => !offered.some(o => o.id === id));
    const s = at('decl=' + other);
    assert.equal(s.inputs.decl, other, 'a subject the review does not offer is opened all the same');
    assert.equal(s.control.decl.options[0].id, other, 'and its control names it first');
    assert.equal(at('level=nowhere').inputs.level, pages.declarations.inputs.level.default);
    const f = build(pages.findings, P, 'scope=topology&severity=nowhere').scope;
    assert.equal(f.inputs.scope, 'topology');
    assert.equal(f.inputs.severity, pages.findings.inputs.severity.default);
    assert.equal(f.inputs.f, P.projections.review.findings[0].id, 'the worst finding opens first');
    assert.equal(build(pages.explorer, P, 'incoming=on').scope.inputs.incoming, true);
    assert.equal(build(pages.explorer, P, 'incoming=yes').scope.inputs.incoming, pages.explorer.inputs.incoming.default);
  });

  test(`${day}: before the sample is read, every screen builds and opens what it can`, () => {
    const P = unsampled();
    held('open', P.projections.open);
    for (const page of Object.values(pages)) {
      const { scope, found } = build(page, P);
      assert.deepEqual(found, [], page.id);
      for (const [name, d] of Object.entries(page.inputs ?? {})) if (d.from)
        assert.equal(scope.inputs[name], scope.control[name].options[0]?.id ?? '', `${page.id}: ${name}`);
    }
  });
}

test('@select holds where its two names are one', () => {
  const s = { select: SELECT, inputs: { f: 'a' } };
  assert.equal(resolve('@select/{@inputs/f}/a?', s), true);
  assert.equal(resolve('@select/{@inputs/f}/b?', s), undefined);
});
