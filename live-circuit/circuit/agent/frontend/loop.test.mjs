import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTurn, rounds, turnOf } from '../js/frontend-loop.js';
import { kept, mine, moduleOf, modules, serving } from '../../../../tools/frontend-kernel/compose.mjs';

for (const id of modules()) {
  const m = moduleOf(id), writing = serving(id);
  const context = { ...writing, reading: kept().reading[m.file], mechanics: kept().mechanics, fixtures: mine(`fixtures/${id}.json`).fixtures };
  const turn = turnOf(m.model);
  test(`${id}: the accepted model share agrees with the writing and the spec`, () => {
    assert.equal(checkTurn(turn, context), null);
  });

  test(`${id}: replies are held to one check at a time`, () => {
    const [source] = Object.keys(turn.feature.specs);
    const invalid = (/** @type {string} */ code, /** @type {(t: any) => void} */ mutate) => {
      const t = structuredClone(turn);
      mutate(t);
      assert.equal(checkTurn(t, context), code);
    };
    invalid('contract', (t) => { delete t.types; });
    invalid('contract', (t) => { t.feature.specs[source].steps = writing.sources[source].steps; });
    invalid('form', (t) => { t.failures[0].when.op += '-unknown'; });
    invalid('form', (t) => { t.failures[0].when.provider = Object.keys(m.model.providers)[0]; });
    invalid('part', (t) => { t.names[source + '#extra'] = Object.values(t.names)[0]; });
    invalid('part', (t) => { t.feature.providers[Object.keys(m.model.providers)[0]].kind += '-other'; });
    invalid('part', (t) => { t.types[source].extra = Object.values(t.types[source])[0]; });
    invalid('part', (t) => { t.holes.push({ line: context.reading.found[0].line, kind: context.reading.found[0].of, reading: t.failures[0].when }); });
    invalid('spec', (t) => { t.feature.specs[source].scenarios[0].ends += '_OTHER'; });
    const classified = turn.feature.specs[source].purpose;
    assert.equal(checkTurn(turn, { ...context, privateValue: (v) => v === classified }), 'classified');
  });

  test(`${id}: rejection returns only the failed check, stopping when an answer no longer changes`, async () => {
    const bad = structuredClone(turn);
    bad.failures[0].when.op += '-unknown';
    const replies = [bad, turn, structuredClone(turn)], seen = [];
    const result = await rounds(context, async (given) => {
      assert.ok(replies.length);
      seen.push(given);
      return replies.shift();
    });
    assert.deepEqual(result, { turn });
    assert.deepEqual(seen.map((x) => x.failed), [null, 'form', null]);
    for (const given of seen) {
      assert.deepEqual(Object.keys(given).sort(), ['counts', 'failed', 'holes', 'outline']);
      assert.ok(!JSON.stringify(given).includes(bad.failures[0].when.op));
    }
    assert.deepEqual(await rounds(context, async () => bad), { failed: 'form' });
    const blocked = { ...context, privateValue: (/** @type {any} */ v) => v === Object.values(writing.sources)[0].given[0].name };
    const classifiedKey = { ...context, privateValue: (/** @type {any} */ v) => v === Object.keys(writing.sources)[0] };
    assert.deepEqual(await rounds(classifiedKey, async () => assert.fail('classified key sent')), { failed: 'classified' });
    assert.deepEqual(await rounds(blocked, async () => assert.fail('classified input sent')), { failed: 'classified' });
  });
}
