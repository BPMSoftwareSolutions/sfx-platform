// The Lifecycle view (decision 14 of the API catalogue plan: the capability foundation design at sfx-website 5bc7d284, adopted whole), held
// from its contracts, its documents (data/lifecycle) and the design's bundle (docs/maintenance/design/lifecycle.json.gz: its scenes, the runs
// they follow, the answers those runs read), as the design's scripts/check.mjs holds it, through the platform's own code and words:
//   - every Lifecycle document holds its contract, and so do the runs and scenes the replays read;
//   - every reference resolves: each sibling's place is one the shell's navigation opens, each circuit a lane, a run or a path names is kept,
//     each need a lane names is recorded or read where its design keeps it, each run a use case, a scene or a run names is one;
//   - no two readiness states share a receipt kind;
//   - every scene, replayed beat by beat on the page's own step, each press found on the screen the state before it draws (the page and,
//     while it is open, the shell's dock beside it), ends complete: its run ended at an outcome its circuit does not fail with, the readiness
//     it lit the run's own, the dock closed, and nothing over the view where the dock applied a repair;
//   - the view at every beat holds the view contract, every glyph it names drawn by the sprite, every screen clean;
//   - every spec this view keeps round-trips through gherkinOf and featureOfGherkin, every fixture a work runs ends where it is declared, and
//     every revealed part has its piece of the spec;
//   - every panel the Lifecycle's look declares (its scene player aside: the page has none) is drawn on a Lifecycle screen and sized by its
//     variable alone, the dock's (the shell's panel agent) included;
//   - every screen has Agent; where the dock is open, each repair it draws is repairOf's and each proof proveRepair's; the words the person
//     settles in the dock are kept as a learned example, and a pattern approved leaves its rule standing on nothing;
//   - every fixture a work runs is resolved through a kernel the host keeps, each call with its resolution; a refusal is never a pass.
// The runs, answers and scenes are the design's: design reference for these replays only. Neither client reads them; the page reads a run
// through the run output read (page.js). No expected word, amount, count or ID is typed here: every one is read from the documents.
// Run with SFX_COVERAGE=api-catalogue-maintenance, each beat is written to the plan's ledger (tools/coverage/evidence.mjs): held when it plays
// and its screen owes nothing and departs from nothing, and each hook it names found or missing on the screen once the page draws it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';
import { A, contracts, registry } from './js/data.js';
import { W, holds, registryData } from '../workbench/js/data.js';
import { initial, step, view } from './js/app.js';
import { targetIn } from './js/scene.js';
import { dockHtmlOf, focusOf, worldOf } from './js/dock.js';
import { endedRun, fixtureOf, lcOptsOf, lcWorldOf, main, placeOf, runOf, specStageOf, useOf, viewOf } from './js/lifecycle.js';
import { sceneD } from './design-answers.mjs';
import { problems } from '../contract-check.js';
import { featureFindingsOf, featureOfGherkin, gherkinOf, specOfPart } from '../sej/js/feature.js';
import { proveRepair, repairOf } from '../sej/js/repair.js';
import { rid } from '../sej/js/dock.js';
import { iconNames } from '../console-data.js';
import { beatIdsOf, hooksOf, recorder, viewDigest } from '../../../tools/coverage/evidence.mjs';

const gz = async (/** @type {string} */ p) => JSON.parse(gunzipSync(await readFile(new URL(p, import.meta.url))).toString('utf8'));
const json = async (/** @type {string} */ p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const design = await gz('../../../docs/maintenance/design/api-catalogue.json.gz');
const bundle = await gz('../../../docs/maintenance/design/lifecycle.json.gz');
// The page's D, with the design's runs and the answers they read where the page would have read them through the run output read.
const D = { ...sceneD(A, W, design), lifecycle: { ...A.lifecycle, runs: bundle.runs, capOf: bundle.capOf, answers: bundle.answers } };
const d = D.lifecycle, L = d.lifecycle, root = main(D), c = d.circuits[root];
const LC = 'data/lifecycle/';
const contractOf = (/** @type {string} */ n) => contracts.get(`contracts/lifecycle-${n}.schema.json`);
const viewContract = contractOf('view');
const sprite = new Set(iconNames);
const bad = /undefined|NaN|\[object |\{\w+\|[^}]*\}/;
/** Whether an outcome of the Lifecycle's circuit is one it fails with. @param {string} id */
const failing = (id) => c.then.variants.find((/** @type {any} */ v) => v.id === id)?.classification === 'failure';

// ------------------------------------------------------------------ replaying a scene on the page's own step

/** What is on the screen: the page's drawing, and the shell's dock beside it while it is open. @param {any} S */
const screen = (S) => view(S, D) + (S.R?.open ? dockHtmlOf(S, D) : '');
/** A target on the screen; a stage the circuit draws as its operation. @param {any} S @param {string} t */
const find = (S, t, html = screen(S)) => targetIn(html, t) ?? (t.startsWith('stage:') ? targetIn(html, 'operation:' + t.slice(6)) : null);
/** A press on what the screen draws: a target not drawn, or disabled, fails. @param {any} S @param {string} t */
function press(S, t) {
  const x = find(S, t);
  if (!x?.cmd) throw new Error(`nothing to press at ${t}`);
  if (x.disabled) throw new Error(`${t} is drawn disabled`);
  return step(S, x.cmd, D);
}
/**
 * The part a target is drawn in, where the page draws it behind a press: a decision's on its stage, a work's SEJ on its invocation, an
 * operation's SEJ on its stage, a spec on the stage that reads the subject's source, a work's fixtures on the stage that invoked it, and a
 * sibling's beat where the run carries it. @param {any} S @param {string} t
 */
function via(S, t) {
  const r = runOf(D, S.L);
  if (t.startsWith('act:')) return 'stage:' + useOf(D, S.L).decision.stage;
  if (t.startsWith('sej:')) return 'execution:' + t.slice(4);
  if (t.startsWith('opsej:')) return L.stages.some((/** @type {any} */ x) => x.id === t.slice(6)) ? 'stage:' + t.slice(6) : null;
  if (t.startsWith('spec:')) return 'stage:' + specStageOf(D).id;
  if (t.startsWith('fixtures:')) return 'stage:' + r.stages.find((/** @type {any} */ x) => x.invoked.includes(t.slice(9)))?.stage;
  if (!t.startsWith('frame:') || !r) return null;
  const src = t.slice(6), work = r.work.find((/** @type {any} */ x) => x.source === src), written = r.work.find((/** @type {any} */ x) => x.sej?.some((/** @type {any} */ y) => y.source === src)), st = r.stages.find((/** @type {any} */ x) => x.beat === src);
  return work ? 'execution:' + work.key : written ? 'sej:' + written.key : st ? 'stage:' + st.stage : null;
}
/** The state where a target is on the screen: a sibling's beat closed first, then the part it is drawn in, else the other display. @param {any} S @param {string} t @returns {any} */
function reach(S, t, depth = 0) {
  if (S.L.frame && !t.startsWith('frame:')) S = press(S, 'closeFrame');
  if (find(S, t)) return S;
  const v = via(S, t);
  if (v && depth < 4) { S = reach(S, v, depth + 1); S = press(S, v); if (find(S, t)) return S; }
  return press(S, 'estate');
}

/** What one screen owes: the way to the agent, and in the dock each repair repairOf's with proveRepair's proof. @param {any} S @param {string} html */
function owed(S, html) {
  const out = [];
  if (!html.includes('data-t="top:agent"')) out.push('its screen has no way to the agent');
  const key = S.R?.open && !S.R.estate ? focusOf(S, D) : null, w = key ? worldOf(S, D) : {}, o = key ? lcOptsOf(D, S) : null;
  if (key && w[key]?.feature) for (const f of featureFindingsOf(w[key].feature, w[key], { specs: d.specs })) {
    const rp = repairOf(f, w[key], { recipes: o.recipes, world: w }), it = rid(key, f), pr = rp.edits.length ? proveRepair(w, key, rp.edits, { specs: d.specs }) : null;
    if (S.R.items?.[it]?.state === 'approved') continue;
    if (rp.edits.length && !html.includes(`data-repair="${it}"`)) out.push(`the dock doesn't draw repairOf's repair of ${it}`);
    if (pr && !html.includes(`data-proof="${pr.cleared.length}:${pr.raised.length}:${pr.fixtures.changed.length}"`)) out.push(`the dock's proof of ${it} isn't proveRepair's`);
  }
  return out;
}

/** Each scene played once, from its start to its end or to the first beat it cannot do: the state after each beat, what each screen owed and
 *  did not draw, the view's departures from its contract, each part revealed without its piece of the spec, and every screen it drew.
 *  @type {Map<string, any>} */
const plays = new Map();
/** @param {string} id */
function played(id) {
  if (plays.has(id)) return plays.get(id);
  const scene = bundle.scenes[id], beats = scene.chapters.flatMap((/** @type {any} */ x) => x.beats), found = [], owes = [], departs = [], reveals = [], screens = [];
  /** Each beat's evidence, by its id: held, its hooks, and the view it left. @type {Record<string, any>} */
  const evidence = {};
  let S = initial(D, { view: 'lifecycle', lifecycle: { use: id, run: scene.start.run } });
  /** @param {string} at */
  const look = (at) => {
    const html = screen(S), v = viewOf(D, S);
    screens.push(html);
    owes.push(...owed(S, html).map((x) => `${at}: ${x}`));
    departs.push(...problems(viewContract, v).map((p) => `${at}: ${p}`));
    JSON.stringify(v, (k, x) => { if (k === 'glyph' && !sprite.has(x)) departs.push(`${at}: the view names ${x}, a glyph the sprite does not draw`); return x; });
    const m = bad.exec(html);
    if (m) departs.push(`${at}: the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
    if (v.dialog?.reveal && d.specs[v.dialog.reveal.cap] && specOfPart(d.specs[v.dialog.reveal.cap], v.dialog.reveal.part)?.at == null) reveals.push(`${at}: it reveals ${v.dialog.reveal.part} with no piece of its spec`);
    if (v.dialog?.is === 'spec' && v.dialog.gherkin !== gherkinOf(d.specs[v.dialog.cap])) reveals.push(`${at}: the spec drawn isn't ${v.dialog.cap}'s`);
  };
  look('its start');
  for (const [i, b] of beats.entries()) {
    /** @type {Record<string, 'found' | 'missing'>} */
    const hooks = {};
    try {
      S = step(S, { lcThrough: { run: b.through.run, execution: b.through.execution } }, D);
      for (const a of b.do) {
        const t = a.click ?? a.type;
        S = reach(S, t);
        const before = screen(S);
        for (const h of hooksOf(a)) if (hooks[h] !== 'found') hooks[h] = find(S, h, before) ? 'found' : 'missing';
        if (a.type) {
          const x = find(S, t);
          if (!x?.field) throw new Error(`nothing to type into at ${t}`);
          S = step(S, { form: { [x.field]: a.text } }, D);
        } else S = press(S, t);
      }
      if ((b.display === 'estate') !== S.L.estate) S = press(S, 'estate');
    } catch (e) {
      found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`);
      for (const a of b.do) for (const h of hooksOf(a)) hooks[h] ??= 'missing';
      evidence[b.id] = { held: false, hooks };
      break;
    }
    const was = owes.length + departs.length + reveals.length;
    look(`beat ${i + 1} (${b.id})`);
    evidence[b.id] = { held: owes.length + departs.length + reveals.length === was, hooks, view: viewDigest(screens.at(-1)) };
  }
  const out = { scene, beats, found, owes, departs, reveals, screens, S, evidence };
  plays.set(id, out);
  return out;
}

// Every scene played once, and each beat it reached written to the plan's ledger by the id its map names.
const rec = recorder({ id: 'lifecycle-scenes', tool: 'live-circuit/circuit/api-catalogue/lifecycle.test.mjs' });
if (rec) for (const id of Object.keys(bundle.scenes)) {
  const p = played(id);
  for (const { b, id: key } of beatIdsOf('capability-foundation', p.scene)) if (p.evidence[b.id]) rec.beat(key, p.evidence[b.id]);
  rec.say(`scene ${id}: ${Object.values(p.evidence).filter((e) => e.held).length}/${p.beats.length} beats held${p.found.length ? `, stopped at ${p.found[0]}` : ''}`);
}

// ------------------------------------------------------------------ the documents

test('every Lifecycle document holds its contract', async () => {
  // And so do the runs, scenes, circuits and SEJ sources the view and its replays read.
  const docs = registry.documents.filter((/** @type {any} */ x) => x.file.startsWith(LC));
  assert(docs.length, 'the registry lists no Lifecycle document');
  const off = [];
  for (const x of docs) off.push(...holds(contracts, x.file, await json(x.file)));
  for (const r of Object.values(bundle.runs)) off.push(...problems(d.contracts.run, r).map((p) => `run ${/** @type {any} */ (r).id} ${p}`));
  for (const [id, s] of Object.entries(bundle.scenes)) off.push(...problems(contractOf('scene'), s).map((p) => `scene ${id} ${p}`));
  for (const [id, x] of Object.entries(d.circuits)) off.push(...problems(d.contracts.circuit, x).map((p) => `circuit ${id} ${p}`));
  const sc = contracts.get('../sej/contracts/sej-source.schema.json');
  for (const [id, x] of Object.entries(d.sources)) off.push(...problems(sc, x).map((p) => `source ${id} ${p}`));
  assert.deepEqual(off, []);
});

/** Every need the documents of the place a design is in name, read where they are kept: a consumer the catalogue keeps there, and the
 *  place's own registry. @param {string} at */
async function namedAt(at) {
  const tail = at.split('/').pop(), names = new Set();
  for (const k of Object.values(A.consumers)) if (/** @type {any} */ (k).place === tail) for (const n of /** @type {any} */ (k).needs) names.add(n.id);
  const own = await registryData(new URL(`../${tail}/`, import.meta.url)).catch(() => null);
  if (own) JSON.stringify(Object.values(own.docs), (k, x) => { if (k === 'need' && typeof x === 'string') names.add(x); return x; });
  return names;
}

test('every reference (sibling place, circuit, need, run) resolves', async () => {
  const off = [];
  // Each sibling's place is one the shell's navigation opens.
  const nav = new Set();
  JSON.stringify(await json('../shell/data/navigation.json'), (k, x) => { if (k === 'address') nav.add(x); return x; });
  for (const [sibling, at] of Object.entries(d.places)) if (!nav.has(at)) off.push(`${sibling} is at ${at}, which the shell's navigation does not open`);
  // Each beat of a sibling a use case opens or a run carries happened at a place.
  const runs = /** @type {any[]} */ (Object.values(d.runs));
  const beats = [...d.uses.uses.flatMap((/** @type {any} */ u) => u.plays.opens), ...runs.flatMap((r) => [...r.work.flatMap((/** @type {any} */ w) => [w.source, ...(w.sej ?? []).map((/** @type {any} */ x) => x.source)]), ...r.stages.map((/** @type {any} */ x) => x.beat)])].filter(Boolean);
  assert(beats.length, 'no sibling beat is named');
  for (const ref of beats) if (!placeOf(D, ref)) off.push(`${ref} happened at no place`);
  // Each circuit a lane, a nested provider, a run or a path names is kept; each path is a document the registry lists.
  const listed = new Set(registry.documents.map((/** @type {any} */ x) => x.file));
  for (const p of [...L.foundations.flatMap((/** @type {any} */ f) => f.providers), ...L.nested]) if (p.circuit && !d.circuits[p.circuit.split('/').pop().slice(0, -5)]) off.push(`${p.capability}'s circuit ${p.circuit} is kept nowhere`);
  for (const r of runs) for (const x of r.executions) if (!d.circuits[x.capability]) off.push(`${r.id} invokes ${x.capability}, whose circuit is kept nowhere`);
  for (const [id, file] of Object.entries(d.paths)) if (!listed.has(file)) off.push(`${id} is kept at ${file}, which the registry does not list`);
  // Each need a lane names is recorded (data/lifecycle/needs.json): shared by the design that records it, or this design's own, each the
  // circuit of what it makes; the lifecycle itself relies on every lane. A need a lane's context names is read where its design keeps it.
  // This design is the one whose scenes every need is seen in.
  const register = d.needs, self = new Set([...register.needs, ...register.shared].flatMap((/** @type {any} */ x) => x.seen).map((/** @type {string} */ s) => s.split('/')[0]));
  assert.equal(self.size, 1, 'the needs are seen in more than one design’s scenes');
  const own = [...self][0], named = [...new Set(L.foundations.flatMap((/** @type {any} */ f) => f.providers).flatMap((/** @type {any} */ p) => (p.need ? [p.need] : [])))];
  const entries = [...register.shared.map((/** @type {any} */ x) => [x.need, x]), ...register.needs.map((/** @type {any} */ x) => [`${own}#${x.id}`, x])];
  assert.deepEqual(entries.map(([ref]) => ref).sort(), [...named, `${own}#${root}`].sort());
  for (const ref of named) { const [at, id] = ref.split('#'); if (at === own && !d.circuits[id]) off.push(`${ref} names a circuit kept nowhere`); }
  for (const [ref, x] of entries) {
    const lanes = ref.endsWith('#' + root) ? L.foundations.map((/** @type {any} */ f) => f.id) : L.foundations.filter((/** @type {any} */ f) => f.providers.some((/** @type {any} */ p) => p.need === ref)).map((/** @type {any} */ f) => f.id);
    if (JSON.stringify([...x.foundations].sort()) !== JSON.stringify([...lanes].sort())) off.push(`${ref} serves ${x.foundations.join(', ')}, and the lanes that name it are ${lanes.join(', ')}`);
    const stages = new Set(L.foundations.filter((/** @type {any} */ f) => x.foundations.includes(f.id)).flatMap((/** @type {any} */ f) => f.stages));
    for (const cite of x.seen) {
      const [, scene, beat] = cite.match(/^[a-z0-9-]+\/([a-z0-9-]+)#([a-z0-9-]+)$/) ?? [], b = bundle.scenes[scene]?.chapters.flatMap((/** @type {any} */ y) => y.beats).find((/** @type {any} */ y) => y.id === beat);
      if (!b) { off.push(`${ref} is seen at ${cite}, which is no beat`); continue; }
      const run = d.runs[b.through.run];
      let e = run.executions.find((/** @type {any} */ y) => y.key === b.through.execution);
      while (e.depth > 1) e = run.executions.find((/** @type {any} */ y) => y.key === e.parent);
      if (!stages.has(e.by)) off.push(`${ref} is seen at ${cite}, a stage of no lane it serves`);
    }
  }
  for (const item of L.foundations.flatMap((/** @type {any} */ f) => f.context).filter((/** @type {any} */ x) => x.ref)) {
    const [at, id] = item.ref.split('#');
    if (at === own ? !(d.circuits[id] || register.needs.some((/** @type {any} */ x) => x.id === id)) : !(entries.some(([ref]) => ref === item.ref) || (d.places[at] && (await namedAt(d.places[at])).has(id)))) off.push(`${item.ref} is read where it is kept nowhere`);
  }
  // Each run a use case, a scene or a run names is one; what a run follows and resumes is the run it names, as it was.
  for (const u of d.uses.uses) {
    for (const r of u.runs) if (!d.runs[r]) off.push(`${u.id} names the run ${r}, which is none`);
    const scene = bundle.scenes[u.id];
    if (!scene) { off.push(`${u.id} plays no scene`); continue; }
    for (const r of [scene.start.run, ...scene.chapters.flatMap((/** @type {any} */ x) => x.beats).map((/** @type {any} */ b) => b.through.run)]) if (!u.runs.includes(r)) off.push(`${u.id}'s scene follows ${r}, which is not one of its runs`);
  }
  for (const r of runs) {
    if (r.follows && d.runs[r.follows.run]?.digest !== r.follows.digest) off.push(`${r.id} follows ${r.follows.run} as it was not`);
    for (const w of r.work.filter((/** @type {any} */ x) => x.resume)) if (!d.runs[w.resume.run]?.work.some((/** @type {any} */ y) => y.checkpoint?.id === w.resume.checkpoint && y.checkpoint.digest === w.resume.digest)) off.push(`${r.id}/${w.key} resumes a checkpoint ${w.resume.run} did not keep`);
  }
  assert.deepEqual(off, []);
});

test('no two readiness states share a receipt kind', () => {
  assert.equal(new Set(L.states.map((/** @type {any} */ x) => x.receipt)).size, L.states.length);
  // And every receipt a run keeps proves the state its kind is, at that state's stage.
  for (const r of /** @type {any[]} */ (Object.values(d.runs))) for (const x of r.stages.filter((/** @type {any} */ y) => y.receipt)) {
    const state = L.states.find((/** @type {any} */ y) => y.receipt === x.receipt.kind);
    assert.equal(state?.id, x.receipt.proves, `${r.id} ${x.receipt.id}`);
    if (state) assert.equal(state.stage, x.stage, `${r.id} ${x.receipt.id}`);
  }
});

// ------------------------------------------------------------------ the scenes

test('every scene, replayed beat by beat with the page’s own step from the design’s runs, ends complete', () => {
  const off = [];
  for (const u of d.uses.uses) {
    const { found, S } = played(u.id);
    if (found.length) { off.push(`${u.id}: ${found.join('; ')}`); continue; }
    const r = runOf(D, S.L);
    if (!endedRun(D, S.L)) off.push(`${u.id}: its run ${r?.id} has not ended`);
    else if (failing(r.end.outcome)) off.push(`${u.id}: its run ends ${r.end.outcome}`);
    else {
      const lit = viewOf(D, S).canvas.rows.find((/** @type {any} */ x) => x.chips.some((/** @type {any} */ y) => L.states.some((/** @type {any} */ z) => z.id === y.id)))?.chips.filter((/** @type {any} */ x) => x.light !== 'off').map((/** @type {any} */ x) => x.id);
      if (JSON.stringify(lit) !== JSON.stringify(r.end.states)) off.push(`${u.id}: it lights ${lit}, and its run ends ${r.end.states}`);
    }
    if (S.R?.open) off.push(`${u.id}: it ends with the dock open`);
    if ((S.L.applied ?? []).length && (S.L.modal || S.L.frame)) off.push(`${u.id}: it ends with ${S.L.modal ?? S.L.frame} over the view`);
  }
  assert.deepEqual(off, []);
});

test('the view at every beat holds the view contract', () => {
  // Its glyphs too are ones the sprite draws, and the screen it draws is clean.
  const off = d.uses.uses.flatMap((/** @type {any} */ u) => played(u.id).departs.map((/** @type {string} */ x) => `${u.id} ${x}`));
  assert.deepEqual(off, []);
});

/** Every fixture a work runs, as the page draws it (the work's fixtures open over the view): the run, and the example it runs. */
const fixtureRuns = d.uses.uses.flatMap((/** @type {any} */ u) => u.runs.flatMap((/** @type {string} */ id) => d.runs[id].work.filter((/** @type {any} */ x) => x.fixtures).map((/** @type {any} */ w) => {
  const S0 = initial(D, { view: 'lifecycle', lifecycle: { use: u.id, run: id } }), z = viewOf(D, { ...S0, L: { ...S0.L, through: w.key, modal: 'fixtures:' + w.key } }).dialog;
  return { at: `${id}/${w.key}`, runs: z?.is === 'fixtures' ? z.runs.map((/** @type {any} */ x) => ({ ...x, ex: d.sources[x.cap].examples.find((/** @type {any} */ y) => y.label === x.run.label) })) : null };
})));

test('every spec this view keeps round-trips through gherkinOf and featureOfGherkin, every fixture a work runs ends where it is declared, and every revealed part has its piece of the spec', async () => {
  const off = [];
  const files = registry.features.filter((/** @type {string} */ f) => f.startsWith(LC));
  assert(files.length, 'the registry lists no Lifecycle spec');
  for (const f of files) {
    const text = await readFile(new URL(f, import.meta.url), 'utf8');
    if (gherkinOf(featureOfGherkin(text).spec) !== text) off.push(`${f} does not read back as it is written`);
  }
  for (const [id, spec] of Object.entries(d.specs)) if (!isDeepStrictEqual(featureOfGherkin(gherkinOf(spec)).spec, spec)) off.push(`${id}'s spec does not round-trip`);
  // Every capability a run specifies has its spec, and every spec a work changes is one it can read.
  const specify = specStageOf(D)?.id;
  assert(specify, 'no stage reads the subject’s source');
  for (const r of /** @type {any[]} */ (Object.values(d.runs))) {
    if (r.stages.some((/** @type {any} */ x) => x.stage === specify) && !d.specs[r.subject.id]) off.push(`${r.id} specifies ${r.subject.id}, which has no spec`);
    for (const w of r.work) for (const x of w.spec ?? []) if (!(x.after.source ? d.specs[x.after.source] : x.after.story)) off.push(`${r.id}/${w.key} changes a spec it cannot read`);
  }
  assert(fixtureRuns.length, 'no work runs a fixture');
  for (const { at, runs } of fixtureRuns) {
    if (!runs?.length) { off.push(`${at}: its fixtures are not drawn`); continue; }
    for (const { cap, run, ex } of runs) {
      if (!ex?.expect) off.push(`${at} ${cap} ${run.label}: expects nothing`);
      else if (!run.holds || run.caught || run.outcome !== ex.expect.outcome) off.push(`${at} ${cap} ${run.label}: ends ${run.outcome ?? 'nowhere'}${run.caught ? ` (caught at ${run.caught.step}, ${run.caught.side})` : ''}, not ${ex.expect.outcome}`);
      // A refusal is never a pass.
      for (const st of run.steps) if ('refused' in st || st.calls?.some((/** @type {any} */ x) => 'refused' in x)) off.push(`${at} ${cap} ${run.label}: ${st.name} is refused`);
    }
  }
  off.push(...d.uses.uses.flatMap((/** @type {any} */ u) => played(u.id).reveals.map((/** @type {string} */ x) => `${u.id} ${x}`)));
  assert.deepEqual(off, []);
});

// ------------------------------------------------------------------ panels

/** A selector's parts: each one's classes and attributes (:not() aside). @param {string} sel */
const panelTokens = (sel) => sel.replace(/:not\([^)]*\)/g, '').split(/\s*[>+~ ]\s*/).filter(Boolean).map((x) => ({ classes: [...x.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: [...x.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]) }));
/** Whether a screen draws a panel: each part of its selector's classes on one element. @param {string} sel @param {string} html */
const draws = (sel, html) => panelTokens(sel).every((x) => x.attrs.every((a) => html.includes(a)) && (!x.classes.length || [...html.matchAll(/class="([^"]*)"/g)].some((m) => x.classes.every((k) => m[1].split(/\s+/).includes(k)))));

test('every panel it declares, but player, is drawn and sized by its variable, the dock’s agent included', async () => {
  const look = d.look, page = D.look.panels;
  // The scene player is the panel the look sizes from its own section: the page has no player.
  const panels = look.panels.filter((/** @type {any} */ p) => look[p.id]?.height !== p.size);
  assert(panels.length < look.panels.length, 'the look declares no scene player');
  const screens = d.uses.uses.flatMap((/** @type {any} */ u) => played(u.id).screens);
  // A revision tried is opened on the person's word, from the trial the head offers.
  const S0 = initial(D, { view: 'lifecycle', lifecycle: { use: d.uses.uses[0].id } }), trial = /data-t="(trial:[^"]+)"/.exec(screen(S0))?.[1];
  assert(trial, 'the Lifecycle offers no trial');
  screens.push(screen(press(S0, trial)));
  const css = (await Promise.all(['../api-catalogue.css', '../shell.css'].map((f) => readFile(new URL(f, import.meta.url), 'utf8')))).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const off = [];
  for (const p of panels) {
    const q = page.find((/** @type {any} */ x) => x.id === 'lc-' + p.id) ?? page.find((/** @type {any} */ x) => x.id === p.id);
    if (!q) { off.push(`${p.id} is no panel of the page's look`); continue; }
    if (q.edge !== p.edge && !['left', 'right'].includes(q.edge) === ['left', 'right'].includes(p.edge)) off.push(`${p.id} is dragged along another axis`);
    if (!screens.some((html) => draws(q.selector, html))) off.push(`${q.id} is drawn on no Lifecycle screen`);
    if (!css.includes(`var(${q.variable}`)) off.push(`no rule sizes ${q.id} by ${q.variable}`);
  }
  assert.deepEqual(off, []);
});

// ------------------------------------------------------------------ the dock

test('every screen has Agent; where the dock is open, each repair it draws is repairOf’s and each proof proveRepair’s; the verifier scene’s words the person settles are kept as a learned example, and its pattern approved leaves field-unsaid standing on nothing', () => {
  const off = d.uses.uses.flatMap((/** @type {any} */ u) => played(u.id).owes.map((/** @type {string} */ x) => `${u.id} ${x}`));
  // The scene where the person settles words in the dock, and the pattern it approves: read from its own beats.
  let settled = 0, approved = 0;
  for (const u of d.uses.uses) {
    const { beats, S, found } = played(u.id);
    if (found.length) { off.push(`${u.id}: ${found.join('; ')}`); continue; }
    const acts = beats.flatMap((/** @type {any} */ b) => b.do);
    for (const a of acts.filter((/** @type {any} */ x) => String(x.type ?? '').startsWith('input:rp-'))) {
      settled += 1;
      if (!(S.R?.learned ?? []).some((/** @type {any} */ x) => x.words === a.text)) off.push(`${u.id}: the words settled at ${a.type} are not kept as a learned example`);
    }
    const rules = acts.map((/** @type {any} */ a) => /^rp-(?:auto|approve-rule):(.+)$/.exec(a.click ?? '')?.[1]).filter(Boolean);
    approved += rules.length;
    const w = lcWorldOf(D, S.L), before = lcWorldOf(D);
    for (const rule of rules) for (const [k, x] of Object.entries(w)) if (/** @type {any} */ (x).feature && featureFindingsOf(/** @type {any} */ (x).feature, x, { specs: d.specs }).some((f) => f.rule === rule)) off.push(`${u.id}: the pattern approved leaves ${rule} standing on ${k}`);
    // What the dock applied raised no finding and left every fixture ending where it did.
    for (const k of Object.keys(w)) {
      if (w[k] === before[k]) continue;
      const of = (/** @type {any} */ x) => (x[k].feature ? featureFindingsOf(x[k].feature, x[k], { specs: d.specs }).map((f) => f.rule + '|' + f.at) : []);
      const was = of(before);
      for (const f of of(w)) if (!was.includes(f)) off.push(`${u.id}: the repairs applied raise ${f} on ${k}`);
      for (const ex of w[k].examples ?? []) if (fixtureOf(D, w[k], ex, w).outcome !== fixtureOf(D, before[k], ex, before).outcome) off.push(`${u.id}: the repairs applied change where ${k} ${ex.label} ends`);
    }
  }
  assert(settled, 'no scene settles words in the dock');
  assert(approved, 'no scene approves a pattern');
  assert.deepEqual(off, []);
});

// ------------------------------------------------------------------ kernels

test('every fixture a work runs is resolved through a kernel, each call with its resolution', () => {
  const kernels = new Set(D.engine.kernels.kernels.map((/** @type {any} */ k) => k.id)), off = [];
  assert(fixtureRuns.length, 'no work runs a fixture');
  for (const { at, runs } of fixtureRuns) {
    if (!runs?.length) { off.push(`${at}: its fixtures are not drawn`); continue; }
    for (const { cap, run } of runs) {
      if (!kernels.has(run.kernel)) off.push(`${at} ${cap} ${run.label}: is resolved through no kernel the host keeps`);
      for (const st of run.steps) if (st.kind === 'call' && !st.skipped && !kernels.has(st.resolution?.kernel)) off.push(`${at} ${cap} ${run.label}: its call ${st.name} names no kernel`);
    }
  }
  assert.deepEqual(off, []);
});
