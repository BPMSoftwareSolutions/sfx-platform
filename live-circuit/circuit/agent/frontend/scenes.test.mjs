// Test 4 of the frontend kernel plan (docs/frontend-kernel/README.md): every scene of the frontend kernel design, replayed beat by beat
// against the Frontend kernel view (agent/js/frontend.js), as the kept evidence holds them (docs/frontend-kernel/design/scenes.json.gz:
// each scene's beats and SEJ edits, the reading of the files, the rules and each edit's form trace; never served). Each beat begins as
// the view begins it (its SEJ edits land), then each act is held to the screen the state before it draws (the view and, while it is
// open, the shell's dock beside it): every part it presses or rests on is drawn and enabled, and the shell's Agent is the dock's panel.
// Nothing is answered by a model and nothing is admitted: the reading and the rules are the kept ones, parity is kernel/parity/, and the
// fixtures run through node-page for real. After every beat the view draws exactly the targets the view's targets() gives (the shared
// strip's own landmarks aside), every word it draws is a word of agent/frontend/data/surface.json or the data (a word the surface lacks
// is drawn as ‹its path›, and found), and no screen draws undefined, NaN or an unfilled {name}. A scene that moves a file ends with parity
// run and held on its last revision and the file replaced, every source carrying its feature spec, in step with its SEJ, and every outcome of
// every source reached by a fixture holding through both runners. The scene that loads ends with each document it names opened, its seven
// checks holding, every fixture that carries its inputs held through node-page and every other one's inputs retained, as its proof counts
// them. Every circuit stands node-page over each host provider, wired to it once, and no tie a board reaches differs where the scene ends.
// The kept scenes are the plan's coverage map's (docs/coverage/frontend-kernel.json), each the document its digest names, and each beat
// names the hooks the map names. Run with SFX_COVERAGE=frontend-kernel, each beat is written to the plan's ledger
// (tools/coverage/evidence.mjs): held, each hook found or missing on the screen before its act, and the view's digest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { contracts } from '../js/data.js';
import * as F from '../js/frontend.js';
import { fill } from '../../sej/js/model.js';
import { kept, dataOfKept, loadDocument } from './replay.mjs';
import { conversionHtml } from '../js/repairs.js';
import { featureFindingsOf } from '../../sej/js/feature.js';
import { kernelOfProvider } from '../../sej/js/kernels.js';
import { fixtureRun, createKernel } from '../../kernel/js/kernel.js';
import * as IDE from '../js/ide.js';
import { admissionOf, composed, runApp, uiOf } from '../js/project.js';
import { canonical } from '../../sej/js/declaration.js';
import { navigation } from '../../shell-data.js';
import { problems } from '../../contract-check.js';
import { hooksOf, playScene, recorder } from '../../../../tools/coverage/evidence.mjs';
import { digestOf } from '../../../../tools/coverage/coverage.mjs';

const at = (/** @type {string} */ p) => new URL(p, import.meta.url);
const json = async (/** @type {string} */ p) => JSON.parse(await readFile(at(p), 'utf8'));
const text = async (/** @type {string} */ p) => (await readFile(at(p), 'utf8')).replace(/\r\n/g, '\n');

// The view's data as the page reads it (page.js frontendRead), with the kept evidence and each module's file as it is kept (replay.mjs,
// as the capture tool replays it too).
const D = dataOfKept();

test('the live inventory opens both comparisons and reuses only the fixtures for the loaded writing', async () => {
  const files = F.initial(D, { screen: 'files' });
  const html = F.viewHtml(D, files);
  for (const m of Object.values(D.modules)) {
    const target = 'file:' + m.file;
    assert.ok(html.includes('data-t="' + target + '"'));
    assert.ok(F.targets(D, files).has(target));
    const id = D.documents[m.file].id;
    const doc = await loadDocument(id);
    const fixtures = F.docFixtures(D, doc);
    assert.equal(fixtures.length, doc.proof.fixtures);
    assert.ok(fixtures.every(({ run }) => run.holds));
    for (const patch of [{ digest: 'stale' }, { revision: { digest: 'stale' } }, { loads: [{ holds: false }] }])
      assert.deepEqual(F.docFixtures(D, { ...doc, ...patch }), []);
  }
});

// The words the view names by their keys: every property its module reads (a word looked up by a value of the data, such as an action's
// own name, falls back to that value as the module says).
const NAMES = new Set([...(await text('../js/frontend.js')).matchAll(/\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
/**
 * The view's words, each read through: a word the module names that the surface doesn't hold is drawn as ‹its path›, so a screen that
 * draws one is found.
 * @param {any} o @param {string} path
 * @returns {any}
 */
const said = (o, path) => new Proxy(o, {
  get(t, k) {
    if (typeof k === 'symbol' || k === 'toJSON' || k === 'then') return t[k];
    if (!(k in t)) return !Array.isArray(t) && NAMES.has(k) ? `‹${path}.${k}›` : undefined;
    const v = t[k];
    return v && typeof v === 'object' ? said(v, `${path}.${k}`) : v;
  },
});
D.surface = said(D.surface, 'surface');
const unavailable = D.surface.dock.unavailable;
/** The coding agent's conversation contract, whose lines the dock draws. */
const CONVERSATION = contracts.get('contracts/conversation.schema.json');

// The plan's coverage map, and its scenes.
const MAP = await json('../../../../docs/coverage/frontend-kernel.json');
const LISTED = MAP.scenes.filter((/** @type {any} */ s) => s.design === 'frontend-kernel');
const rec = recorder({ id: 'frontend-kernel-scenes', tool: 'live-circuit/circuit/agent/frontend/scenes.test.mjs' });

/** The shell's Agent: the dock's panel, which the shell's bar draws. */
const AGENT = navigation.dock.panel;
/** The screen a state draws: the view, and the shell's dock beside it while it is open. @param {any} S */
// A project's agent stands beside the IDE; a file's conversation is the dock adapter's.
const screenOf = (S) => F.viewHtml(D, S) + (S.dock ? (S.ide ? F.projectDock(D, S) : conversionHtml(D, S, { unavailable })) : '');
/** A part drawn: its data-t, and whether it is disabled. @param {string} html @param {string} t */
const partIn = (html, t) => {
  const m = new RegExp(`<[a-z]+\\b[^>]*\\bdata-t="${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"[^>]*>`).exec(html);
  return m ? { disabled: /\sdisabled(\s|=|>|$)/.test(m[0]) } : null;
};
/** The screen without what is the shared engine's own: the strip it draws, with its landmarks. @param {string} html */
function withoutStrip(html) {
  let out = html;
  for (let i = out.indexOf('<section class="sej-strip'); i >= 0; i = out.indexOf('<section class="sej-strip')) {
    let depth = 0, j = i;
    for (const m of out.slice(i).matchAll(/<(\/?)section\b/g)) { depth += m[1] ? -1 : 1; if (!depth) { j = i + /** @type {number} */ (m.index) + '</section>'.length; break; } }
    out = out.slice(0, i) + out.slice(j);
  }
  return out;
}
// The marks the shared engine draws in its own drawings (its strip, reveal and fixture runs), read from its modules: each mark it writes
// whole, and the start of each it writes from a value. They are the engine's, held by its own tests, and no target of the view's.
const ENGINE = { whole: new Set(), starts: /** @type {string[]} */ ([]) };
for (const f of (await readdir(at('../../sej/js/'))).filter((x) => x.endsWith('.js'))) for (const [, mark, from] of (await text(`../../sej/js/${f}`)).matchAll(/data-t="([^"$]*)(\$\{)?/g)) if (mark) { if (from) ENGINE.starts.push(mark); else ENGINE.whole.add(mark); }
const engines = (/** @type {string} */ t) => ENGINE.whole.has(t) || ENGINE.starts.some((x) => t.startsWith(x));
/** Every target the view draws. @param {string} html */
/** A screen without what can't be reached: a view another is laid over (inert), whole. @param {string} html */
const reachable = (html) => html.replace(/<style\b[\s\S]*?<\/style>/g, '').replace(/<section inert\b[\s\S]*?<\/section>(?=<\/div>|<section|<div class="fk-idlow")/g, '');
const drawnOf = (html) => new Set([...reachable(html).matchAll(/data-t="([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')).filter((t) => !engines(t)));
// What a screen draws is clean when every word is filled: code drawn in colour is the file's or the SEJ's own text, and is data; the
// shared strip's words and the answers it runs are the shared engine's (Maintenance's words, held by its own tests).
const bad = /‹[^›]+›|undefined|NaN|\[object |\{[a-zA-Z][a-zA-Z0-9.]*\}/;
const words = (/** @type {string} */ h) => withoutStrip(h).replace(/<(pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1>/g, '');

/**
 * A scene played through the view's own step: each beat begins first (its SEJ edits land), then each act, held to the screen before it.
 * @param {string} id
 */
function played(id) {
  const scene = kept.scenes[id];
  const beats = F.beatsOf(scene);
  let k = 0;
  const begun = { ...scene, chapters: scene.chapters.map((/** @type {any} */ ch) => ({ ...ch, beats: ch.beats.map((/** @type {any} */ b) => ({ ...b, do: [{ begin: k++ }, ...(b.do ?? [])] })) })) };
  const r = playScene({
    design: 'frontend-kernel',
    scene: begun,
    start: () => F.initial(D, { scene: id }),
    screen: screenOf,
    // A part drawn elsewhere is gone to first, each place on the way a part the screen before it draws.
    way: (S, a) => {
      const t = a.click ?? a.hover ?? a.type ?? a.on;
      if (!t || t === AGENT) return S;
      for (let n = 0, via; n < 6 && !F.targets(D, S).has(t) && (via = F.viaOf(D, S, t)); n++) {
        if (via !== AGENT && !partIn(screenOf(S), via)) throw new Error(`nothing to press at ${via}, on the way to ${t}`);
        S = F.apply(D, S, via);
      }
      return S;
    },
    act: (S, a, html) => {
      if (a.begin != null) return F.begin(D, S, a.begin);
      const t = a.click ?? a.hover ?? a.type ?? a.on;
      if (!t) return S;
      if (t !== AGENT) {
        const p = partIn(html, t);
        if (!p) throw new Error(`nothing to press at ${t}`);
        if (p.disabled && !a.hover) throw new Error(`${t} is disabled`);
      }
      if (a.key) {
        const target = F.inspectKey(D, S, a.key, a.on);
        if (!target || !F.targets(D,S).has(target)) throw Error('No action for ' + a.key + ' on ' + a.on);
        return F.apply(D,S,target);
      }
      if (a.click) return F.apply(D, S, a.click);
      if (a.type) return F.typeInto(D, S, a.type, a.text, a);
      return S;
    },
    found: (html, h) => h === AGENT || !!partIn(html, h),
    clean: (html) => {
      // The inspection names NaN in the original and in the comparison.
      // Treat the branch excerpts as source, as we do the code pane.
      // Selected lines in the live region can also include JSDoc types.
      const w = scene.inspects ? words(html)
        .replace(/\b(?:is)?NaN\b|@type \{[A-Za-z |]+\}/g, '')
        .replace(/<span class="fk-dw"><b>[^<]*<\/b>/g, '') : words(html);
      const m = bad.exec(w);
      return m ? `“${w.slice(Math.max(0, m.index - 60), m.index + 30).replace(/\s+/g, ' ')}”` : null;
    },
  });
  return { ...r, evidence: r.beats, scene, beats };
}

const PLAYED = new Map(Object.keys(kept.scenes).map((id) => [id, played(id)]));
for (const [id, p] of PLAYED) {
  for (const b of p.evidence) rec?.beat(b.id, { held: b.held, hooks: b.hooks, ...(b.view ? { view: b.view } : {}) });
  rec?.say(`scene ${id}: ${p.evidence.filter((b) => b.held).length}/${p.beats.length} beats held${p.stopped ? `, stopped at ${p.stopped}` : ''}`);
}
/** A scene played whole, or why it was not. @param {string} id */
function whole(id) {
  const p = /** @type {any} */ (PLAYED.get(id));
  assert.equal(p.stopped, null, `${id} plays ${p.evidence.filter((/** @type {any} */ b) => b.held).length} of its ${p.beats.length} beats`);
  return p;
}
/** The module a scene converts. @param {string} id */
const moduleOfScene = (id) => /** @type {any} */ (Object.values(D.modules).find((/** @type {any} */ m) => m.scene === id));
/** The ties of every source a state's screen can stand on, where none may differ. @param {any} S @param {string[]} ids */
function parted(S, ids) {
  return ids.flatMap((id) => {
    const s = F.apply(D, F.reach(D, S, `source:${id}`), `source:${id}`), src = F.boardSource(D, s), runs = F.sourceBoard(D, s, src).runs;
    return [s, ...runs.map((/** @type {any} */ _, /** @type {number} */ i) => F.apply(D, s, `fx:${id}:${i}`))].flatMap((x) => F.sourceBoard(D, x, src).ties.filter((/** @type {any} */ t) => t.reached && !t.same).map((/** @type {any} */ t) => `${id}: the tie ${t.id} differs`));
  });
}
/** Each host provider a source calls, stood under node-page by its profile and wired to it once. @param {any} src @param {string[]} out */
function standsUnder(src, out) {
  const { lay } = F.circuitOf(D, src), node = D.kernel.kernel.id, hosts = new Set((src.steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider));
  for (const h of hosts) {
    const k = kernelOfProvider(D.X.kernels, h, null);
    if (k?.kernel !== node || k.through !== 'profile') out.push(`${src.id}: ${h} stands under ${k?.kernel} by ${k?.through}, not ${node} by its profile`);
    if (!lay.parts.some((/** @type {any} */ x) => x.t === `provider:${h}`)) out.push(`${src.id}: its circuit draws no ${h}`);
    const wires = lay.wires.filter((/** @type {any} */ w) => w.kind === 'kernel' && [w.from, w.to].includes(`provider:${h}`) && [w.from, w.to].includes(`kernel:${node}`)).length;
    if (wires !== 1) out.push(`${src.id}: ${h} has ${wires} wires to ${node}, not one`);
  }
}

test('the use cases cover every listed file exactly once, including those without a scene', () => {
  const listed = D.inventory.files.map((/** @type {any} */ f) => f.id);
  const assigned = D.uses.flatMap((/** @type {any} */ u) => u.files);
  assert.equal(new Set(assigned).size, assigned.length);
  assert.deepEqual(assigned.sort(), listed.sort());
});

test('selecting a mechanic or effect lights precisely its detected lines in both files', () => {
  for (const m of Object.values(D.modules)) {
    const S = F.initial(D, { screen: 'file', file: m.file });
    const groups = new Set(m.reading.found.map((/** @type {any} */ d) => d.of));
    for (const group of groups) {
      const target = `mech:${group}`;
      assert(F.targets(D, S).has(target));
      const expected = new Set();
      for (const d of m.reading.found) {
        if (d.of === group) for (let n = d.line; n <= d.end; n++) expected.add(n);
      }
      const html = F.viewHtml(D, F.apply(D, S, target));
      const rows = [...html.matchAll(/class="fk-l( is-lit)?"/g)];
      assert.equal(rows.length, m.code.split('\n').length);
      assert.deepEqual(new Set(rows.flatMap((r, i) => r[1] ? [i + 1] : [])), expected, `${m.file} ${group}`);
    }
  }
});

test('the kept scenes are the map\'s, each the document its digest names, every beat naming the hooks the map names', () => {
  assert.deepEqual(LISTED.map((/** @type {any} */ s) => s.id.slice('frontend-kernel/'.length)).sort(), Object.keys(kept.scenes).sort());
  for (const s of LISTED) {
    const id = s.id.slice('frontend-kernel/'.length), scene = kept.scenes[id];
    // The map hashes the scene's selections. The kept evidence also carries the edits they produced.
    const picks = structuredClone(scene);
    for (const b of F.beatsOf(scene)) assert.equal(!!b.sej?.length, !!(b.write || b.mend), b.id);
    for (const c of picks.chapters) for (const b of c.beats) delete b.sej;
    assert.equal(digestOf(picks), s.digest, `${s.id} is another document than the map's`);
    const mapped = s.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => [b.id, b.hooks]));
    const ours = scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => [`${s.id}/${c.id}/${b.id}`, [...new Set((b.do ?? []).flatMap(hooksOf))]]));
    assert.deepEqual(ours, mapped);
  }
});

test('every kept scene holds the view\'s scene contract', () => {
  const C = contracts.get('frontend/contracts/scene.schema.json');
  assert(C, 'the agent registers no scene contract');
  // A kept scene names the design's contract; the view's is the same grammar under the platform's name.
  for (const [id, scene] of Object.entries(kept.scenes)) assert.deepEqual(problems(C, { ...scene, $schema: C.properties.$schema.const }), [], id);
});

/**
 * A project's fixture run by the kernel itself, as decision 15's preview runs it: the fixture's answers as its hosts, the project opened on
 * its given, and each press raised at the port its element names, toggles tracked as the browser tracks them. Its state and its page.
 * @param {any} c the IDE's screen worked out (IDE.here) @param {any} fx
 */
async function kernelRun(c, fx) {
  const R = c.RR, views = [], profiles = { ...D.X.kernels.profiles, ...c.P.kernels.profiles };
  const hosts = new Proxy({}, { get: (_, id) => (/** @type {any} */ req) => { if (req?.view) { views.push(req.view); return { drawn: true }; } return fx.answers?.[/** @type {string} */ (id)]; } });
  const k = createKernel({ app: R.app, sources: R.sources, profiles, hosts });
  for (const v of R.app.views) k.mountSync(v.region, {});
  const opened = R.shape.kind === 'view' ? 'open' : D.mechanics.writes.boundary.machine.load;
  await k.raise(opened, composed(c.P, fx.given));
  const open = new Set();
  for (const t of fx.do ?? []) {
    const ui = uiOf(views.at(-1) ?? [], open).get(t.replace(/^ui:/, ''));
    if (!ui) return { missing: t };
    if (ui.event === 'toggle') { if (ui.data.open) open.add(ui.key); else open.delete(ui.key); }
    await k.raise(ui.port, ui.data);
  }
  return { state: k.state(), page: views.at(-1) ?? [] };
}

/** A scene that opens a project in the IDE (decision 15): what it must leave. @param {string} id */
function project(id) {
  test(`${id}: it ends on a draft that reads whole and is the revision last run, nothing found, every fixture added and holding, every property holding, no tie open`, () => {
    const p = whole(id), S = p.S, c = IDE.here(D, S), M = IDE.boardOf(D, S), out = [];
    const board = F.viewHtml(D, S);
    assert.ok(board.includes(`data-sej-target="${M.src.id}" data-sej-mode="verify"`), `${id}: the displayed project source carries Verify`);
    if (!c.R.ok || c.R.holes.length) out.push('the draft does not read whole');
    if (!c.same) out.push('the draft is not the revision last run');
    for (const f of c.draft.findings) out.push(`found ${f.id}`);
    if (canonical([...S.ide.fixtures].sort()) !== canonical(c.P.fixtures.map((/** @type {any} */ f) => f.id).sort())) out.push('a fixture the project declares was never added');
    for (const r of c.draft.runs) if (!r.holds) out.push(`"${r.f.label}" ends at ${r.outcome}, not ${r.f.expect.outcome}`);
    for (const x of c.draft.properties) if (x.breaks.length) out.push(`${x.word} breaks at ${x.breaks.map((/** @type {any} */ b) => b.step).join(', ')}`);
    for (const t of M.ties) if (t.reached && !t.same) out.push(`the tie ${t.id} differs`);
    if (c.P.live && canonical(S.ide.receipt?.admission ?? null) !== canonical(admissionOf(c.P, c.R))) out.push('the receipt does not cover the draft');
    // Every provider of every circuit stands under the kernel its profile names, the project's own operations among them.
    for (const src of Object.values(c.B.sources)) {
      const { lay } = IDE.circuitFor(D, c.P, src);
      for (const h of new Set((/** @type {any} */ (src).steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))) {
        const k = c.P.kernels.profiles[h]?.kernel ?? D.X.kernels.profiles[h]?.kernel ?? null;
        if (!k) { out.push(`${h} has no kernel`); continue; }
        if (lay.wires.filter((/** @type {any} */ w) => w.kind === 'kernel' && [w.from, w.to].includes(`provider:${h}`) && [w.from, w.to].includes(`kernel:${k}`)).length !== 1) out.push(`${h} is not wired once to ${k}`);
      }
    }
    assert.deepEqual(out, []);
  });

  test(`${id}: each of its fixtures runs through kernel.js itself to the state and the page the IDE's run reaches`, async () => {
    const p = whole(id), c = IDE.here(D, p.S), out = [];
    for (const fx of c.P.fixtures.filter((/** @type {any} */ f) => p.S.ide.fixtures.includes(f.id))) {
      const ide = runApp(D, c.P, c.RR, fx, fx.do ?? []), own = await kernelRun(c, fx);
      if (own.missing) { out.push(`"${fx.label}": nothing to press at ${own.missing}`); continue; }
      if (canonical(own.state) !== canonical(ide.state)) out.push(`"${fx.label}": the kernel keeps another state`);
      if (canonical(own.page) !== canonical(ide.tree)) out.push(`"${fx.label}": the kernel draws another page`);
    }
    assert.deepEqual(out, []);
  });

  test(`${id}: a press traced to what it drew opens at one line`, () => {
    const p = whole(id), out = [];
    for (const b of p.beats) for (const a of b.do ?? []) {
      if (!/^hop:(draw|shows)$/.test(a.click ?? '')) continue;
      const S = p.after[b.id], hit = S.ide.hit;
      if (!hit?.file || !Number.isInteger(hit.line)) out.push(`${b.id}: ${a.click} opens no line`);
    }
    assert.deepEqual(out, []);
  });

  test(`${id}: each view given the whole screen leaves the others out of reach, offers only what it draws, and comes back as it was`, () => {
    const p = whole(id), S = p.S, before = F.viewHtml(D, S), out = [];
    for (const v of Object.keys(D.ide.wide.what)) {
      const W = F.apply(D, S, `wide:${v}`), html = F.viewHtml(D, W), drawn = drawnOf(html), want = new Set([...F.targets(D, W)].filter((t) => t !== AGENT));
      const extra = [...drawn].filter((t) => !want.has(t)), lack = [...want].filter((t) => !drawn.has(t));
      if (extra.length || lack.length) out.push(`${v}: draws ${extra.join(', ') || 'nothing more'}; lacks ${lack.join(', ') || 'nothing'}`);
      const inert = (html.match(/<section inert\b/g) ?? []).length, beside = v === 'board' ? 1 : 0;
      if (inert !== 4 - beside) out.push(`${v}: ${inert} other views are out of reach`);
      if (F.viewHtml(D, F.apply(D, W, `wide:${v}`)) !== before) out.push(`${v}: put back, the screen is not as it was`);
    }
    assert.deepEqual(out, []);
  });
}

/** A scene that loads: what it must leave. @param {string} id */
function loads(id) {
  test(`${id}: it ends with every document it names opened, checked and proven, and writes nothing`, () => {
    const p = whole(id), opened = new Set(p.beats.map((/** @type {any} */ b) => p.after[b.id]).filter((/** @type {any} */ S) => S.screen === 'doc').map((/** @type {any} */ S) => S.doc)), out = /** @type {string[]} */ ([]);
    assert.deepEqual([...opened].sort(), [...p.scene.loads].sort());
    assert(p.beats.every((/** @type {any} */ b) => !b.sej && !b.write && !b.mend));
    for (const doc of p.scene.loads) {
      const d = D.loaded[doc], S = F.apply(D, p.S, `doc:${doc}`), kept = new Set(d.retained.map((/** @type {any} */ r) => r.hash));
      for (const x of d.loads) if (!x.holds) out.push(`${doc}: the check ${x.id} does not hold`);
      const fixtures = F.docFixtures(D, d);
      for (const { f, named, run } of fixtures) {
        if (named.length) { for (const h of named) if (!kept.has(h)) out.push(`${doc}: "${f.label}" names an input nothing retains`); continue; }
        if (!run?.holds || run.outcome !== f.expect.outcome) out.push(`${doc}: "${f.label}" does not hold: ${run?.outcome}`);
        if (!run?.steps.filter((/** @type {any} */ s) => s.provider && !s.skipped).every((/** @type {any} */ s) => s.resolution?.kernel === D.kernel.kernel.id)) out.push(`${doc}: "${f.label}" has a call node-page did not resolve`);
      }
      assert.equal(fixtures.length, d.proof.fixtures, `${doc}: its proof counts other fixtures`);
      for (const src of Object.values(d.sources)) standsUnder(src, out);
      out.push(...parted(S, d.order));
      const html = F.viewHtml(D, S), unspecified = d.order.filter((/** @type {string} */ s) => !d.sources[s].feature);
      for (const { f, named } of fixtures) {
        if (!named.length) continue;
        const expected = F.esc(D.surface.sejFile.proof.expected.replace('{outcome}', f.expect.outcome));
        assert.ok(html.includes(expected) && html.includes(F.esc(D.surface.sejFile.proof.retained)));
      }
      for (const s of unspecified) if (!F.viewHtml(D, F.apply(D, F.apply(D, S, `source:${s}`), 'part:then')).includes(F.esc(D.surface.sejFile.noSpec))) out.push(`${s}: the screen does not say it carries no spec`);
      for (const x of d.loads) if (!html.includes(`data-check="${x.id}"`)) out.push(`${doc}: the check ${x.id} is not drawn`);
    }
    assert.deepEqual(out, []);
  });
}

for (const id of Object.keys(kept.scenes)) {
  test(`${id}: every beat plays on a clean screen, every part it presses drawn and enabled`, () => {
    const p = /** @type {any} */ (PLAYED.get(id));
    assert.deepEqual(p.stopped ? [`${p.evidence.filter((/** @type {any} */ b) => b.held).length}/${p.beats.length} beats play; it stops at ${p.stopped}`] : [], []);
  });

  if (kept.scenes[id].inspects) {
    test(id + ': each inspection action resolves against the saved writing', () => {
      const p = whole(id);
      for (const b of p.beats) {
        const S = p.after[b.id];
        if (S.screen !== 'inspect') continue;
        const html = screenOf(S);
        assert.match(html, /class="fk-board fk-ins/);
        assert.ok(S.insp.id === kept.scenes[id].inspects);
        assert.ok(!html.includes('data-t="convert:start"'));
      }
    });
    continue;
  }
  test(`${id}: after every beat the view draws exactly the targets targets() gives`, () => {
    const p = whole(id), out = [];
    for (const b of p.beats) {
      const S = p.after[b.id], drawn = drawnOf(screenOf(S)), want = new Set([...F.targets(D, S)].filter((t) => t !== AGENT));
      const extra = [...drawn].filter((t) => !want.has(t)), lack = [...want].filter((t) => !drawn.has(t));
      if (extra.length || lack.length) out.push(`${b.id}: draws ${extra.join(', ') || 'nothing more'}; lacks ${lack.join(', ') || 'nothing'}`);
    }
    assert.deepEqual(out, []);
  });

  if (kept.scenes[id].project) { project(id); continue; }
  if (!moduleOfScene(id)) { loads(id); continue; }

  test(`${id}: after every beat the dock's lines are the conversation's, each edit written by then marked by who wrote its forms`, () => {
    const p = whole(id), m = moduleOfScene(id), out = [];
    const line = { $defs: CONVERSATION.$defs, type: 'array', items: { $ref: '#/$defs/line' } };
    for (const b of p.beats) {
      const S = p.after[b.id], lines = F.linesOf(D, S);
      for (const x of problems(line, lines)) out.push(`${b.id}: ${x}`);
      if (new Set(lines.map((/** @type {any} */ l) => l.lineId)).size !== lines.length) out.push(`${b.id}: two lines share an identity`);
      if (!S.asked) continue;
      // The reading's counts are the kept reading's; each edit written by now is one line, its forms the kept trace's, in order.
      const reading = lines.filter((/** @type {any} */ l) => l.counts), r = m.reading;
      if (reading.length !== 1 || JSON.stringify(reading[0].counts) !== JSON.stringify({ found: r.found.length, plain: r.plain, model: r.model.length })) out.push(`${b.id}: the reading line is not the kept reading`);
      const written = F.beatsOf(kept.scenes[id]).slice(0, S.at).flatMap((/** @type {any} */ x) => (x.sej ?? []).map((/** @type {any} */ _, /** @type {number} */ i) => m.authored[x.id]?.[i] ?? { lacking: `${x.id} #${i + 1}` }));
      const drawn = lines.filter((/** @type {any} */ l) => l.edit).map((/** @type {any} */ l) => l.edit);
      if (JSON.stringify(drawn) !== JSON.stringify(written)) out.push(`${b.id}: the edits' lines are not the edits written by now, each with its kept forms`);
      // What the dock draws of them: each edit's marks, and the ask.
      const h = conversionHtml(D, S, { unavailable });
      if (!h.includes(`<b>${F.esc(S.form.ask)}</b>`)) out.push(`${b.id}: the dock does not draw the ask`);
      const groups = new Set(lines.filter((/** @type {any} */ l) => l.edit).map((/** @type {any} */ l) => `${l.at}/${l.edit.source}`));
      if ((h.match(/class="fk-marks fk-by"/g) ?? []).length !== groups.size) out.push(`${b.id}: the dock does not mark each edited source per turn`);
    }
    assert.deepEqual(out, []);
  });

  test(`${id}: it ends with parity held on its last revision and the file replaced`, () => {
    const { S } = whole(id), m = moduleOfScene(id), last = m.revisions.at(-1);
    assert(S.approved, 'the file is not replaced');
    assert.equal(S.parity, last.n, 'parity did not run on the last revision');
    const kept = m.parity.revisions.find((/** @type {any} */ r) => r.n === last.n);
    assert(kept?.holds && kept.examples.every((/** @type {any} */ e) => e.steps.every((/** @type {any} */ s) => s.same)), 'its last revision does not hold');
  });

  test(`${id}: every source carries its spec in step with its SEJ, and stands node-page over each host provider, wired once`, () => {
    const { S } = whole(id), m = moduleOfScene(id), out = /** @type {string[]} */ ([]);
    for (const src0 of Object.values(F.sourcesAt(D, S))) {
      const src = { ...src0, examples: m.fixtures.filter((/** @type {any} */ f) => f.source === src0.id).map((/** @type {any} */ f) => ({ label: f.label, given: F.givenOf(m, f), answers: f.answers, expect: f.expect })) };
      for (const f of featureFindingsOf(src.feature, src)) out.push(`${src.id}: its spec and SEJ disagree, ${f.rule}`);
      standsUnder(src0, out);
    }
    out.push(...parted(S, Object.keys(F.sourcesAt(D, S))));
    assert.deepEqual(out, []);
  });

  test(`${id}: every outcome of every source is reached by a fixture holding through the fixture law and node-page alike`, async () => {
    const { S } = whole(id), m = moduleOfScene(id), node = D.kernel.kernel.id, sources = F.sourcesAt(D, S), out = [];
    const shown = F.fixtureRuns(D, S), world = F.runnable(D, sources);
    for (const src of Object.values(sources)) for (const o of /** @type {any} */ (src).outcomes) if (!shown.some((x) => x.key === `${/** @type {any} */ (src).id}#${o.id}`)) out.push(`no fixture reaches ${/** @type {any} */ (src).id}#${o.id}`);
    for (const x of shown) {
      if (!x.run?.holds) { out.push(`"${x.f.label}" does not hold by the fixture law: ${x.run?.outcome}`); continue; }
      if (!x.run.steps.filter((/** @type {any} */ s) => s.provider && !s.skipped).every((/** @type {any} */ s) => s.resolution?.kernel === node)) out.push(`"${x.f.label}" has a call not resolved by ${node}`);
      const k = await fixtureRun(world[x.f.source], { ...x.f, given: F.givenOf(m, x.f) }, { contractsOf: (/** @type {string} */ p) => D.kernel.contracts[p] ?? { request: null, answer: null }, resolutionOf: (/** @type {string} */ p) => D.kernel.profiles[p] ?? null, world });
      if (!k.holds || k.outcome !== x.run.outcome) out.push(`"${x.f.label}" ends at ${k.outcome} through node-page, ${x.run.outcome} by the fixture law`);
    }
    assert.deepEqual(out, []);
  });
}

test('outside a scene every file with a document is named by it, opens it and is counted, and a shared helper stays', () => {
  const data = dataOfKept();
  const page = F.viewHtml(data, F.initial(data, { screen: 'files', folder: 'circuit' }));
  const row = file => page.split('data-file="' + file + '"')[1].split('</tr>')[0];
  const here = data.inventory.files.filter((/** @type {any} */ f) => f.folder === 'circuit' && data.documents[f.id]);
  assert(here.length > 1);
  for (const f of here) {
    const d = data.documents[f.id];
    assert.ok(row(f.id).includes(data.surface.files.states.document.label) && row(f.id).includes(`data-t="doc:${d.id}"`), f.id);
  }
  assert.ok(page.includes(String(Object.keys(data.documents).length)));
  const at = F.addressOf(F.apply(data, F.initial(data, { screen: 'files' }), `doc:${data.documents['circuit/footer.js'].id}`));
  assert.equal(new URL(at, 'http://local').searchParams.get('doc'), 'footer');
  assert.equal(F.initial(data, { screen: 'doc', doc: 'nothing-here' }).screen, 'files');
  assert.ok(row('circuit/dom.js').includes(data.surface.files.states.staying.label));
});

test('every file that is still code offers Convert to SEJ, and a converted one shows what was written and what was left', () => {
  const data = dataOfKept(), W = data.surface.convert;
  const folder = F.initial(data, { screen: 'files', folder: 'circuit' }), page = F.viewHtml(data, folder), offered = F.targets(data, folder);
  const code = data.inventory.files.filter((/** @type {any} */ f) => f.folder === 'circuit' && F.convertible(data, folder, f.id));
  assert(code.length > 20);
  for (const f of code) assert.ok(offered.has(`rules:${f.id}`) && page.includes(`data-t="rules:${f.id}"`) && offered.has(`file:${f.id}`), f.id);
  for (const file of Object.keys(data.documents)) assert.ok(!offered.has(`rules:${file}`), file);
  // Opened before anything is asked of it: its code, and the press.
  const id = 'circuit/dom.js', S = F.apply(data, folder, `file:${id}`);
  data.codes[id] = { text: 'const a = 1;\nexport const b = () => a;\n' };
  assert.ok(F.viewHtml(data, S).includes(F.esc(W.none)) && F.targets(data, S).has(`rules:${id}`));
  assert.equal(F.initial(data, { screen: 'file', file: id }).screen, 'file');
  // Converted: its source on its circuit, its lines left marked, and said not to be proven.
  const source = { id: 'dom-b', intent: 'Return the value of b to its caller.', given: [{ name: 'x', type: 'string' }], steps: [{ name: 'answer', expression: { op: 'object', fields: { value: 1 } } }], outcomes: [{ id: 'B_DONE', classification: 'success', when: true }] };
  data.converted[id] = { id: 'dom', path: 'dom.js', file: id, code: data.codes[id].text, digest: 'sha256:0', bytes: 40, kind: 'library', revision: 23, order: ['dom-b'], sources: { 'dom-b': source }, ports: { b: { says: 'b', source: 'dom-b' } }, views: [],
    original: { construct: [] }, trace: { 'dom-b': [{ form: 'op:object', by: 'plain', line: 2, at: 'answer' }] }, holes: [{ source: 'dom-c', line: 1, node: 'CallExpression' }], callers: {}, unresolved: [{ dependency: 'circuit/x.js', reason: 'cycle' }], functions: 2, whole: 1, fixtures: [], examples: [], retained: [] };
  const shown = F.viewHtml(data, S), targets = F.targets(data, S);
  for (const words of [W.unproven, W.kinds.CallExpression, W.reasons.cycle, 'circuit/x.js']) assert.ok(shown.includes(F.esc(words)), words);
  assert.ok(targets.has('left:CallExpression') && targets.has('source:dom-b') && /class="fk-l is-lit"/.test(shown));
  const lit = F.viewHtml(data, F.apply(data, S, 'left:CallExpression'));
  assert.ok(/aria-pressed="true"/.test(lit));
  // The runtime controller's reading had no complete port. A missing
  // drawing must not disable line inspection, navigation or a retry.
  data.converted[id] = { ...data.converted[id], sources: {}, ports: {}, order: [], trace: {}, whole: 0, functions: 1 };
  const empty = F.targets(data, S);
  assert.ok(empty.has('left:CallExpression') && empty.has('rules:' + id));
  assert.ok(![...empty].some(x => x.startsWith('part:')));
  assert.ok(F.viewHtml(data, S).includes(F.esc(W.review.empty)));
  const dependency = code.find((/** @type {any} */ f) => f.id !== id).id;
  data.converted[id].unresolved = [{ dependency, reason: 'incomplete dependency', names: ['readSomething'] }];
  const open = 'file:' + dependency;
  assert.ok(F.targets(data, S).has(open));
  assert.ok(F.viewHtml(data, S).includes('data-t="' + open + '"'));
  assert.equal(F.apply(data, S, open).file, dependency);
  data.converted[id] = { failed: 'INVALID_SYNTAX' };
  assert.ok(F.viewHtml(data, S).includes(F.esc(W.failedAbout)) && F.targets(data, S).has(`rules:${id}`));
});

test('a conversion says whether it is kept for the next time its file opens, and a file opened with one kept draws it', () => {
  const data = dataOfKept(), W = data.surface.convert, K = W.kept, id = 'circuit/dom.js';
  const S = F.apply(data, F.initial(data, { screen: 'files', folder: 'circuit' }), `file:${id}`);
  data.codes[id] = { text: 'export const b = () => 1;\n' };
  const source = { id: 'dom-b', intent: 'Return 1.', given: [], steps: [{ name: 'answer', expression: { op: 'literal', value: 1 } }], outcomes: [{ id: 'B_DONE', classification: 'success', when: true, value: { op: 'path', path: 'answer' } }] };
  const doc = { id: 'dom', path: 'dom.js', file: id, code: data.codes[id].text, digest: 'sha256:0', bytes: 26, kind: 'library', revision: 31, order: ['dom-b'],
    sources: { 'dom-b': source }, ports: { b: { says: 'b', source: 'dom-b' } }, views: [], original: { construct: [] }, trace: { 'dom-b': [] }, holes: [],
    callers: {}, unresolved: [], linked: {}, members: [], functions: 1, whole: 1, fixtures: [], examples: [], retained: [] };
  const when = '2026-12-14 19:05 UTC';
  for (const [kept, words] of [
    [{ state: 'keeping' }, K.keeping],
    [{ state: 'kept', at: '2026-12-14T19:05:00Z' }, fill(K.kept, { when })],
    [{ state: 'opened', at: '2026-12-14T19:05:00Z' }, fill(K.opened, { when })],
    [{ state: 'absent' }, K.absent],
    [{ state: 'refused', code: 'FRONTEND_CONVERSION_NOT_KEPT' }, fill(K.refused, { code: 'FRONTEND_CONVERSION_NOT_KEPT' })],
  ]) {
    data.converted[id] = { ...doc, kept };
    const shown = F.viewHtml(data, S);
    assert.ok(shown.includes(F.esc(words)), words);
    assert.ok(shown.includes(F.esc(W.again)));
    assert.equal(F.targets(data, S).has(`rules:${id}`), kept.state !== 'keeping', 'retry only once the previous save has settled');
  }
  // Nothing kept for it, or no kept one could be read: the file as code, said why, and the press.
  for (const [kept, words] of [[{ state: 'absent' }, K.absent], [{ state: 'unread', code: 'KEPT_DIGEST_MISMATCH' }, fill(K.unread, { code: 'KEPT_DIGEST_MISMATCH' })]]) {
    data.converted[id] = { kept };
    const shown = F.viewHtml(data, S);
    assert.ok(shown.includes(F.esc(W.none)) && shown.includes(F.esc(words)), words);
    assert.ok(F.targets(data, S).has(`rules:${id}`));
  }
  // A kept one being read draws nothing of it yet, and nothing at all once none is kept.
  data.converted[id] = { kept: { state: 'reading' } };
  assert.ok(F.viewHtml(data, S).includes(F.esc(K.reading)));
  data.converted[id] = { kept: { state: 'none' } };
  assert.ok(!Object.values(K).some((w) => F.viewHtml(data, S).includes(F.esc(fill(w, { when: '', code: '' })))));
});
