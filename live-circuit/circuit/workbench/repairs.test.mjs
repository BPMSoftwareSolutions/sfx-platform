// The repair agent's dock on Maintenance's pages (js/repairs.js, over sej/js/dock.js), over the retained API evidence of run 321bffd5 as
// Maintenance reads it (experience-kept.mjs keptReads, js/reads.js, js/circuit-of.js): its world is every circuit read, as its SEJ source; the
// dock on each capability and across the estate is the engine's, drawn with this page's words; a spec no read carried is said to be unread,
// never clean; the circuit checks' own repairs are offered as the dock's fixes; the toolbar's Agent counts what the dock lists; and an
// approved source is declared whole as author-capability takes it, or held back where the page did not read it whole. Nothing expected is
// typed here: each expectation is read from the circuits, the engine and the words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keptReads, RUNS as KEPT } from '../experience-kept.mjs';
import { capabilitiesOf } from '../experience-timeline.js';
import { runRead, circuitRead } from './js/reads.js';
import { circuitOf } from './js/circuit-of.js';
import { runOf, resultOf } from './js/run-of.js';
import { W } from './js/data.js';
import { initial, step, view } from './js/app.js';
import { findingsOf } from './js/model.js';
import { worldOf, unreadOf, dockHtmlOf, repairsPanelOf, countOf, authorRequestOf, authoredHtmlOf, authoredAnswerOf } from './js/repairs.js';
import { RUNS } from './js/runs.js';
import * as dock from '../sej/js/dock.js';
import { stripOfSources } from '../sej/js/sej-strip.js';
import { circuitDocOfSej } from '../sej/js/from-sej.js';
import { J } from '../sej/js/data.js';
import { fill } from '../sej/js/model.js';

const R = KEPT.find((r) => r.id.startsWith('321bffd5'));
const read = await keptReads(R);
const { run, built } = await runRead(read, R.id);
const T = built.timeline;
/** @type {Record<string, any>} */
const circuits = {};
for (const c of capabilitiesOf(built)) circuits[c.capability] = circuitOf(await circuitRead(read, c, built.run), { checks: W['review-checks'] });
const D = { ...W, circuits, run: runOf(T, { file: `GET /sfx/v1/runs/${R.id}/events`, through: 'live-circuit/circuit/experience-timeline.js', state: String(run.state ?? 'completed') }), models: { providers: [], roles: [] }, review: null, scenes: {}, catalogue: { entries: null, digests: {} } };
D.result = resultOf(T, circuits);
const S0 = initial(D, { framed: true });
const caps = Object.keys(circuits);
const R0 = W.surface.agent.repair;

test('the world is every circuit read whole, each as its SEJ source', () => {
  const world = worldOf(S0, D);
  assert.deepEqual(Object.keys(world).sort(), caps.filter((k) => !circuits[k].unread?.['/']).sort());
  for (const [k, src] of Object.entries(world)) {
    assert.equal(src.id, k);
    assert.deepEqual(src.steps.map((/** @type {any} */ s) => s.name), circuits[k].operations.filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => o.name), k);
    // Each source draws again as a circuit, its unread statements drawn as their absence.
    const doc = circuitDocOfSej(src, { namespace: circuits[k].namespace, derives: J.sej.derives });
    for (const op of doc.operations.filter((/** @type {any} */ o) => o.kind === 'statement')) assert.equal(op.binding === null, src.steps.find((/** @type {any} */ s) => s.name === op.name).statement.text == null, `${k} ${op.name}`);
  }
});

test('the strip draws every source read, even where a statement went unread', () => {
  const world = worldOf(S0, D), E = { ...D, sej: J.sej, kernel: { sej: J.operators.sej } };
  for (const [k, src] of Object.entries(world)) assert(stripOfSources(src, src, { D: E }), k);
});

test('a capability whose spec no read carried is said to be unread in the dock, never clean', () => {
  for (const k of Object.keys(worldOf(S0, D))) {
    const S = step(S0, { open: k }, D);
    const html = dockHtmlOf(S, D);
    const why = unreadOf(S, D)(k);
    assert.equal(why, worldOf(S, D)[k].feature ? null : R0.unserved, k);
    if (why) {
      assert(html.includes('data-t="rp-unread"'), k);
      assert(!html.includes('class="ag-clean"'), `${k}: said to be clean with no spec read`);
    }
  }
});

test('the dock offers each circuit check that carries its own repair, and the toolbar counts what it lists', () => {
  for (const k of Object.keys(worldOf(S0, D))) {
    const S = step(S0, { open: k }, D);
    const fixes = findingsOf(S.E, k, D).filter((f) => !f.rule.test?.spec && f.rule.repair?.edit);
    const html = dockHtmlOf(S, D);
    for (const f of fixes) assert(html.includes(`data-t="rp-fix:${f.rule.id}"`), `${k} ${f.rule.id}`);
    const v = dock.dockViewOf(worldOf(S, D), k, { recipes: J.repairs.recipes, specs: {}, learned: [], stable: J.repairs.stable, drafts: R0.drafts, noStep: R0.noStep, state: {} });
    assert.equal(countOf(S, D), v.items.length + fixes.length, k);
    const top = view(S, D);
    assert(top.includes('data-t="top:agent"'), k);
  }
});

test('across the estate, the panel is the engine\'s over the world, with every unread spec said', () => {
  const S = step(S0, { repair: { estate: true } }, D);
  assert.equal(S.view, 'review');
  assert.equal(S.panel, 'repairs');
  const world = worldOf(S, D), unread = Object.keys(world).filter((k) => unreadOf(S, D)(k));
  const html = repairsPanelOf(S, D);
  assert(html.includes('data-t="repairs"'));
  assert.equal(html.includes('data-t="rp-unread"'), unread.length > 0);
  // The catalogue page, with no capability open, opens the dock on the estate's repairs.
  assert(dockHtmlOf(S0, D).includes('data-t="repairs"'));
});

test('the dock opens and closes by the toolbar\'s Agent, and the estate closes it', () => {
  const open = step(S0, { repair: { open: 'toggle' } }, D);
  assert.equal(open.repair.open, true);
  assert.equal(step(open, { repair: { open: 'toggle' } }, D).repair.open, false);
  assert.equal(step(open, { repair: { estate: true } }, D).repair.open, false);
});

test('an approved source is declared whole as author-capability takes it; one not read whole is never sent', () => {
  let sent = 0, held = 0;
  for (const k of Object.keys(worldOf(S0, D))) {
    const S = { ...step(S0, { open: k }, D), repair: { sources: { [k]: worldOf(S0, D)[k] } } };
    const q = authorRequestOf(S, D, k), c = circuits[k];
    // Read whole: every step's binding, every input's type and the intent, with no unread mark on what the declaration takes.
    const whole = !Object.keys(c.unread ?? {}).some((p) => p === '/' || /^\/(operations|slots|given|then|words\/intent)(\/|$)/.test(p))
      && c.operations.every((/** @type {any} */ o) => o.configuration || typeof o.binding === 'string') && (c.given?.fields ?? []).every((/** @type {any} */ f) => f.type) && !!c.words?.intent;
    if (!whole) {
      assert('why' in q, k);
      assert.equal(q.why, fill(R0.unreadWhole, { cap: k }));
      held += 1;
      continue;
    }
    assert(!('why' in q), k);
    sent += 1;
    // Nothing it sends is empty where the estate keeps something: every step with its configuration, every input with its type.
    for (const st of q.request.declaration.steps) assert(st.configuration && st.configuration.statement !== null, `${k} ${st.name}`);
    for (const f of q.request.declaration.given.fields) assert(f.type, `${k} ${f.name}`);
    assert.equal(q.command, RUNS.author.capability);
    assert.equal(q.request.declaration.id, k);
    assert.deepEqual(q.request.declaration.steps.map((/** @type {any} */ s) => s.name), c.operations.map((/** @type {any} */ o) => o.name));
    assert.deepEqual(q.request.declaration.then.variants, c.then.variants.map((/** @type {any} */ v) => v.id));
    assert(authoredHtmlOf(S, D).includes(`data-t="rp-authored:${k}"`), k);
  }
  // The kept details carry no input's type (the live details read publishes none), so no capability of the run is read whole: none is sent.
  assert.equal(sent + held, Object.keys(worldOf(S0, D)).length);
});

test('what author-capability answers is read by the statuses that say it did its work', () => {
  for (const status of RUNS.author.done) assert.equal(authoredAnswerOf({ output: { status } }).ok, true);
  assert.equal(authoredAnswerOf({ output: null, code: null }).ok, false);
});
