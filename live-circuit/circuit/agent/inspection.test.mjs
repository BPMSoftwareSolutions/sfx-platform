import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { navigation } from '../shell-data.js';
import { W, contracts } from './js/data.js';
import { initial, read, step, render, outputRead, outputFailed, programOf } from './js/app.js';
import { inspectionNode } from './js/inspection.js';
import { conversationSteps, destination } from './js/links.js';
import { R, answers } from '../run-analysis/js/data.js';
import { initial as analysis, readsOf, step as update, view } from '../run-analysis/js/app.js';

const E = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))));
const schema = contracts.get('contracts/inspection.schema.json');
const conversations = Object.values(E.scenes).flatMap((/** @type {any} */ s) => Object.values(s.final));
const lines = conversations.flatMap(c => c.turns.flatMap((/** @type {any} */ t) => t.lines.flatMap((/** @type {any} */ l) => l.members ?? [l])));
const inspected = lines.filter(l => l.object?.inspection);
const ctx = (/** @type {any} */ doc) => ({ W, L: W.languages.languages, key: 'line', read: () => doc });

test('Run Analysis reads the claim, shows absence or the cited rows, and refuses a different originating run', () => {
  for (const value of Object.values(E.claims)) {
    const { id, run } = value.claim;
    const S = analysis(R, { tabs: [{ kind: 'claim', claim: id, run }] });
    const r = readsOf(S, R).find(x => x.path.endsWith('/' + id));
    assert(r);
    assert.deepEqual(problems(answers.get(r.id), value), []);
    const draw = (/** @type {any} */ answer) => {
      const next = update(S, { answered: { key: r.key, ...answer } }, R);
      assert.deepEqual(next.send, []);
      return view(next, R);
    };
    assert(draw({ state: 'absent', code: 'OPERATION_NOT_DECLARED' }).includes(r.id));
    const html = draw({ state: 'ok', value });
    assert(html.includes(value.claim.text));
    assert.equal((html.match(/data-t="finding:/g) ?? []).length, value.findings.length);
    assert(draw({ state: 'ok', value: { ...value, claim: { ...value.claim, run: value.findings[0].run } } }).includes('CLAIM_IDENTITY_MISMATCH'));
  }
});

test('every retained inspection is pinned, has content at every depth and opens only its own relations', () => {
  for (const doc of Object.values(E.inspections)) assert.deepEqual(problems(schema, doc), []);
  assert(inspected.length);
  /** @param {any} node */
  function walk(node) {
    assert(node.body || node.more.length);
    assert(!node.body.includes(W.surface.inspect.mismatch));
    assert.doesNotMatch(node.body, /undefined|\[object Object\]/);
    for (const r of node.more) walk(r.node());
  }
  for (const l of inspected) walk(inspectionNode(ctx(E.inspections[l.run]), l, ''));
});

test("with the SEJ engine in, every spec, fixtures and strip fact an inspection holds is drawn by it, never said to be reading", async () => {
  const { WX } = await import('./replay.mjs');
  const programs = Object.values(E.programs);
  const sej = (/** @type {any} */ doc) => ({ W: WX, L: WX.languages.languages, key: 'line', read: () => doc, cm: WX.cm, programs: () => programs });
  let n = 0;
  /** @param {any} node */
  function walk(node) {
    assert(!node.body.includes(WX.surface.program.reading), 'nothing waits for the engine once it is in');
    assert.doesNotMatch(node.body, /undefined|\[object Object\]/);
    n += (node.body.match(/data-t="(?:spec|fixtures|strip)"/g) ?? []).length;
    for (const r of node.more) walk(r.node());
  }
  for (const l of inspected) walk(inspectionNode(sej(E.inspections[l.run]), l, ''));
  // Every fact of every relation, at any depth.
  const factsIn = (/** @type {any} */ v) => (Array.isArray(v) ? v.flatMap(factsIn) : v && typeof v === 'object' ? [...(Array.isArray(v.facts) ? v.facts : []), ...Object.values(v).flatMap(factsIn)] : []);
  const facts = factsIn(Object.values(E.inspections)).filter((/** @type {any} */ f) => f?.spec || f?.fixtures || f?.strip);
  assert(facts.length, 'the kept inspections hold SEJ facts');
  assert(n >= facts.length, 'each SEJ fact an inspection holds is drawn');
});

test('only expansion reads the evidence, a refusal can be retried, and a wrong or ambiguous pin reveals nothing', () => {
  const c = Object.values(E.scenes.blocked.final)[0], t = c.turns[0], l = t.lines.find((/** @type {any} */ x) => x.object?.kind === 'claim');
  const key = t.turnId + '/' + l.lineId, doc = E.inspections[l.run];
  let S = read(initial(c.conversationId), c);
  assert.deepEqual(render(S, W).wanted, []);
  S = step(S, { open: key }, W).S;
  assert.deepEqual(render(S, W).wanted, [{ as: 'inspection', run: l.run }]);
  S = outputFailed(S, l.run, 'inspection', 'READ_FAILED');
  assert.match(render(S, W).html, /READ_FAILED/);
  S = step(S, { reread: l.run }, W).S;
  assert.equal(render(S, W).wanted[0].run, l.run);
  S = outputRead(S, l.run, 'inspection', programOf({ output: { contractId: 'agent-occurrence.v1', inspection: doc } }));
  assert.deepEqual(render(S, W).wanted, []);
  assert(render(S, W).html.includes('open:' + key + '/analysis'));
  const entry = doc.entries.find((/** @type {any} */ x) => x.key === l.object.inspection);
  for (const entries of [[], [entry, entry], ...['key','kind','id','revision','digest'].map(k => [{ ...entry, [k]: 'wrong' }])]) {
    const n = inspectionNode(ctx({ entries }), l, '');
    assert(n.body.includes(W.surface.inspect.mismatch));
    assert.deepEqual(n.more, []);
  }
});

test('evidence cannot supply markup, commands or arbitrary destinations', () => {
  const l = inspected[0], doc = structuredClone(E.inspections[l.run]);
  const node = doc.entries.find((/** @type {any} */ e) => e.key === l.object.inspection).evidence;
  node.facts = [{ text: '<img onerror="bad">' }];
  assert.deepEqual(problems(schema, doc), []);
  assert.match(inspectionNode(ctx(doc), l, '').body, /&lt;img/);
  for (const f of [{ html: '<script>' }, { href: 'https://example.org' }, { claim: 'x', command: 'send' }]) {
    node.facts = [f];
    assert(problems(schema, doc).length);
  }
});

test('a destination keeps its exact run and part, and only a canonical conversation can be handed back', () => {
  const back = '/circuit/agent?conversation=' + conversations[0].conversationId;
  assert.equal(conversationSteps(back, navigation)[0].href, back);
  for (const bad of [null, '//example.org', back + '&run=x', back + '#x', '/circuit/agent?conversation=../x']) {
    assert.deepEqual(conversationSteps(bad, navigation), []);
  }
  const run = inspected[0].run;
  for (const fact of [{ claim: 'a&b' }, { capability: 'c', part: 'step:x/y' }]) {
    const u = new URL(destination(fact, run, back), 'https://local.invalid');
    assert.equal(u.searchParams.get('back'), back);
    assert.equal(u.searchParams.get('run'), run);
    if (fact.claim) assert.equal(u.searchParams.get('claim'), fact.claim);
    else {
      assert.equal(u.searchParams.get('open'), fact.capability);
      assert.equal(u.searchParams.get('sel'), fact.part);
    }
  }
});
