// Every scene of the API catalogue maintenance design (sfx-website, at the revision the adoption commit names; designs/api-catalogue-maintenance/data/scenes,
// in its story's order) replays against the API catalogue's own step: each beat from where the scene starts (its start, or where the scene it
// follows ends: js/scene.js startOf) through js/scene.js, each click,
// hover and field held to the screen the state before it draws (a target not drawn, or disabled, fails), every screen drawn
// with no undefined, NaN or [object (a route's {name} is sfx-api's own path syntax); and each scene ends where the design
// says it does. As the design's scripts/check.mjs replays them, through the platform's code and the platform's own words,
// look and checks (A, and Maintenance's W for the circuits it draws).
// The catalogue and estate the scenes stand on are the design's (docs/maintenance/design/api-catalogue.json.gz, the
// design's bundle at the same revision): design reference for these replays only. Neither client reads it. The engineering the scenes
// change is the design's too, as the reads of data/commands.json would answer it (design-answers.mjs), projected by js/engineering-of.js:
// what the scenes draw is carried by those reads, Google's prices among them once the active catalogue serves the command that reads them.
// Where a scene applies, stores or authors, the replay uses the design's simulation of the run; the page admits the command instead
// (engineering.test.mjs). Every end below is the design's own (its scripts/check.mjs), each value it names read from the scene's own steps.
// What is on a screen is the page's drawing and, while it is open, the shell's dock beside it (replay.mjs): the platform's dock is the shell's
// panel `agent`, never one the page draws. Each screen of every scene has the way to the agent; where the dock is open, each repair it draws
// is the engine's (sej/js/repair.js repairOf) with its proof (proveRepair), and a pattern approved leaves its rule standing on nothing; every
// fixture run a screen draws names the kernel that resolved it and every call its resolution; and every panel data/look.json declares is
// drawn on a screen the scenes pass through, sized by its variable alone (the dock's by the shell's stylesheet, shell.css).
// Run with SFX_COVERAGE=api-catalogue-maintenance, each beat is written to the plan's ledger (tools/coverage/evidence.mjs): held when it
// plays and its screen owes nothing, and each hook it names found or missing on the screen before its act.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { beatsOf, targetIn } from './js/scene.js';
import { act, screenOf, startOf } from './replay.mjs';
import { initial, view } from './js/app.js';
import { classifiedOf, namesOf, secretsOf, usedSourceOf, vaultFindingsOf } from './js/vault.js';
import { focusOf, worldOf } from './js/dock.js';
import { featureFindingsOf } from '../sej/js/feature.js';
import { proveRepair, repairOf } from '../sej/js/repair.js';
import { rid } from '../sej/js/dock.js';
import { activeOf, commandOf, findingsOf, genOf, verifyOf } from './js/model.js';
import { estimateOf } from './js/bill.js';
import { caseFacts, consumerOf, statusOf } from './js/consumer.js';
import { fileOf, objectOf, revisionsOf, sourceOf } from './js/engineering.js';
import { scriptOf, tabOf, uiOf } from '../sql/sql.js';
import { spanOf } from '../sql/sql-grid.js';
import { findingsAll, stageMet } from './js/gcp.js';
import { sceneD } from './design-answers.mjs';
import { commandRun, declsOf, declStatus } from './js/declare.js';
import { beatIdsOf, hooksOf, recorder, viewDigest } from '../../../tools/coverage/evidence.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const D = sceneD(A, W, design);

const bad = /undefined|NaN|\[object |\{\w+\|[^}]*\}/;

/** Every panel data/look.json declares, and whether a screen the scenes pass through draws it (its selector's classes on one element and its
 *  attributes, :not() aside). */
const panelSeen = new Map(D.look.panels.map((/** @type {any} */ p) => [p.id, false]));
const panelTokens = (/** @type {string} */ sel) => sel.replace(/:not\([^)]*\)/g, '').split(/\s*[>+~ ]\s*/).filter(Boolean).map((c) => ({ classes: [...c.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), attrs: [...c.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]) }));
const seePanels = (/** @type {string} */ html) => { for (const p of D.look.panels) if (!panelSeen.get(p.id) && panelTokens(p.selector).every((c) => c.attrs.every((a) => html.includes(a)) && (!c.classes.length || [...html.matchAll(/class="([^"]*)"/g)].some((m) => c.classes.every((k) => m[1].split(/\s+/).includes(k)))))) panelSeen.set(p.id, true); };

/** What one screen owes, wherever a scene stands: the way to the agent (but on SQL's full screen, the person's own choice, which hides every
 *  bar); in the dock, each repair repairOf's with proveRepair's proof; every fixture run with the kernel that resolved it, and every call its
 *  resolution. @param {any} S @param {string} html */
function owed(S, html) {
  const out = [];
  if (!html.includes('data-t="top:agent"') && !S.Q?.ui?.full) out.push('its screen has no way to the agent');
  const key = S.R?.open ? focusOf(S, D) : null, w = key ? worldOf(S, D) : {};
  if (key && w[key]?.feature) for (const f of featureFindingsOf(w[key].feature, w[key], { specs: D.features })) {
    const rp = repairOf(f, w[key], { recipes: D.engine.repairs.recipes, world: w }), it = rid(key, f), pr = rp.edits.length ? proveRepair(w, key, rp.edits, { specs: D.features }) : null;
    if (rp.edits.length && !html.includes(`data-repair="${it}"`)) out.push(`the dock doesn't draw repairOf's repair of ${it}`);
    if (pr && !html.includes(`data-proof="${pr.cleared.length}:${pr.raised.length}:${pr.fixtures.changed.length}"`)) out.push(`the dock's proof of ${it} isn't proveRepair's`);
  }
  const runs = (html.match(/class="fx-run"/g) ?? []).length, calls = (html.match(/class="fx-call"/g) ?? []).length, ks = (html.match(/class="fx-kernel( fx-run-kernel)?" data-kernel=/g) ?? []).length;
  if (runs && ((html.match(/fx-run-kernel/g) ?? []).length < runs || ks < runs + calls)) out.push(`it draws ${runs} fixture runs and ${calls} calls, and ${ks} kernels resolving them`);
  return out;
}

/** Each scene played once: to its end, or to the first beat it cannot do; with the state after each beat, and what any screen owed and did not
 *  draw. A scene that follows another starts where that one ends. @type {Map<string, any>} */
const plays = new Map();
/** @param {string} id */
function played(id) {
  if (plays.has(id)) return plays.get(id);
  const scene = D.scenes[id], beats = beatsOf(scene), found = [], owes = [], after = {};
  /** Each beat's evidence, by its id: held, its hooks, and the view it left. @type {Record<string, any>} */
  const evidence = {};
  let S = scene.start.after ? played(scene.start.after).S : startOf(D, scene), screens = 0;
  for (const [i, b] of beats.entries()) {
    /** @type {Record<string, 'found' | 'missing'>} */
    const hooks = {};
    for (const a of b.do) {
      const html = screenOf(S, D);
      screens += 1;
      seePanels(html);
      for (const h of hooksOf(a)) if (hooks[h] !== 'found') hooks[h] = targetIn(html, h) ? 'found' : 'missing';
      const m = bad.exec(html);
      if (m) found.push(`before beat ${i + 1} (${b.id}): the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
      try { S = act(S, a, D, html); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); break; }
    }
    for (const a of b.do) for (const h of hooksOf(a)) hooks[h] ??= 'missing';
    after[b.id] = S;
    if (found.length) { evidence[b.id] = { held: false, hooks }; break; }
    const html = screenOf(S, D);
    seePanels(html);
    const owing = owes.length;
    owes.push(...owed(S, html).map((x) => `${b.id}: ${x}`));
    // A pattern approved leaves its rule standing on nothing on the capability it was approved on.
    for (const a of b.do) if (String(a.click ?? '').startsWith('rp-approve-rule:')) { const rule = a.click.slice('rp-approve-rule:'.length), k = focusOf(S, D), x = worldOf(S, D)[k]; if (x?.feature && featureFindingsOf(x.feature, x, { specs: D.features }).some((f) => f.rule === rule)) owes.push(`${b.id}: the pattern approved leaves ${rule} standing on ${k}`); }
    evidence[b.id] = { held: owes.length === owing, hooks, view: viewDigest(html) };
  }
  if (!found.length) { const m = bad.exec(screenOf(S, D)); if (m) found.push(`the last screen draws ${m[0]}`); }
  const out = { scene, beats, found, owes, after, S, screens, evidence };
  plays.set(id, out);
  return out;
}

// Every scene played once, and each beat it reached written to the plan's ledger by the id its map names.
const rec = recorder({ id: 'catalogue-scenes', tool: 'live-circuit/circuit/api-catalogue/scenes.test.mjs' });
if (rec) for (const id of D.story.scenes) {
  const p = played(id);
  for (const { b, id: key } of beatIdsOf('api-catalogue-maintenance', p.scene)) if (p.evidence[b.id]) rec.beat(key, p.evidence[b.id]);
  rec.say(`scene ${id}: ${Object.values(p.evidence).filter((e) => e.held).length}/${p.beats.length} beats held${p.found.length ? `, stopped at ${p.found[0]}` : ''}`);
}
/** Where a scene starts, from the scene it follows as it was played. @param {any} scene */
const startAt = (scene) => (scene.start.after ? played(scene.start.after).S : startOf(D, scene));

/** What a scene's step sets on the estimate: the tier, the setting and the value its click names (what:<tier>:<setting>:<value>). @param {any} b */
const whatOf = (b) => { const m = /^what:([^:]+):([^:]+):(.+)$/.exec(b?.do.map((/** @type {any} */ a) => a.click ?? '').find((/** @type {string} */ c) => c.startsWith('what:')) ?? ''); return m ? { tier: m[1], setting: m[2], value: m[3] } : null; };
/** The beat of a scene by its ID. @param {any[]} beats @param {string} id */
const beatOf = (beats, id) => beats.find((b) => b.id === id);
/** The Pods a configuration runs at one end, in all, or of one tier. @param {any} S @param {'down' | 'up'} end @param {string} [tier] */
const podsAt = (S, end, tier) => estimateOf(S, D).scaled.est[end].pods.filter((/** @type {any} */ p) => !tier || p.tier === tier).reduce((a, /** @type {any} */ p) => a + p.n, 0);
/** Each amount a beat says, and whether the screen it leaves shows it. @param {any[]} beats @param {Record<string, any>} after */
const saidOff = (beats, after) => beats.flatMap((b) => [...String(b.say).matchAll(/\$\d+(?:,\d{3})*(?:\.\d+)?/g)].map((m) => [b.id, m[0]]).filter(([id, amt]) => !view(after[id], D).includes(amt)).map(([id, amt]) => `beat ${id} says ${amt}, which its screen does not show`));

test("every scene of the design's story is one the bundle holds, and each that follows another follows one of them", () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), [...D.story.scenes].sort());
  for (const sc of Object.values(D.scenes)) if (sc.start.after) assert(D.scenes[sc.start.after], `${sc.id} follows ${sc.start.after}, which is not a scene`);
});

test('catalogue: every beat plays on a clean screen; its candidate activates verified, and the rollback puts the pointer back on the active generation', () => {
  const { found, after, S } = played('catalogue');
  assert.deepEqual(found, []);
  const active = D.catalogue.generations.find((g) => g.state === 'active').id;
  const pub = after.published, done = after.activated, cand = pub?.gens.at(-1);
  const v = cand ? verifyOf(pub, D, cand.id) : null;
  assert(v?.ok, `its candidate ${cand?.id} is refused: ${(v?.refusals ?? []).map((r) => r.code).join(', ')}`);
  assert(v.fixtures.length && v.fixtures.every((f) => f.ok), 'no fixture held under it');
  assert.equal(done?.pointer, cand?.id);
  assert.equal(S.pointer, active);
});

test('retire: every beat plays on a clean screen; its activated catalogue no longer names the retired command, and its last change set cannot be published', () => {
  const { found, after, S, beats } = played('retire');
  assert.deepEqual(found, []);
  const retired = beats.flatMap((b) => b.do).map((a) => /^command:(.+)$/.exec(a.click ?? '')?.[1]).filter(Boolean)[0];
  const done = after.activated, served = genOf(done, done.pointer);
  assert(served && !served.commands.includes(retired), `the active catalogue still names ${retired}`);
  assert(findingsOf(S.E, D).some((f) => f.rule.refuses), 'no refusing finding stands at its end');
  assert(targetIn(view(S, D), 'top:publish')?.disabled, 'Publish is not disabled at its end');
});

test('sql: every beat plays on a clean screen; F5 installs its change, its history puts the source back, its new object stands, and the drift it records clears', () => {
  const { found, after, S, scene } = played('sql');
  assert.deepEqual(found, []);
  const S0 = initial(D, scene.start), key = (/** @type {any} */ s) => String(tabOf(s)?.key ?? '');
  const opened = key(after.open), drifted = key(S);
  const made = Object.keys(after.created.X.installed).find((k) => after.created.X.installed[k].created) ?? '';
  const was = objectOf(S0, D, opened)?.digest, first = scriptOf(D, sourceOf(S0, D, opened) ?? '');
  assert.notEqual(objectOf(after.execute, D, opened)?.digest, was, `executing left ${opened} at its original digest`);
  assert.equal(sourceOf(after['rollback-run'], D, opened), first, `putting it back left ${opened} other than the source it was opened with`);
  assert.equal(objectOf(after.created, D, made)?.state, 'created', `${made || 'no object'} was not created`);
  assert(objectOf(S0, D, drifted)?.drift && !objectOf(S, D, drifted)?.drift, `${drifted} did not go from changed outside the record to recorded`);
  assert.equal(S.X.record.length, S0.X.record.length + 5, 'the record does not hold its five new changes (the change, its rollback, the new procedure, the grant, the recording)');
});

test('ssms: every beat plays on a clean screen; Execute is the square while it runs and cancels it, Shift selects rows, they copy with headers and save whole, and the layout resets', () => {
  const { found, after, S } = played('ssms');
  assert.deepEqual(found, []);
  const t = (/** @type {any} */ s) => tabOf(s);
  const ran = view(after.execute, D), pick = t(after.rows)?.pick, span = pick ? spanOf(pick) : null, csv = after.csv?.fx?.download;
  assert(t(after.execute)?.run && targetIn(ran, 'sql:cancel') && !targetIn(ran, 'sql:exec'), 'while it runs, Execute is not the square that cancels it');
  assert(t(after.cancel)?.out?.state === 'canceled' && t(after.cancel).out.msgs.some((/** @type {any} */ m) => m.need === 'sql-cancel'), 'cancelling did not stop it with its need');
  assert.equal(span?.rows.length, 5, 'Shift did not select 5 whole rows');
  assert.equal(span.cols.length, t(after.rows).out.grids[0].cols.length, 'Shift did not select whole rows');
  assert.equal(String(after.copy?.fx?.copy ?? '').split('\r\n').length, 6, 'Copy with Headers did not copy a header and 5 rows');
  assert(String(csv?.name ?? '').endsWith('.csv'), 'the save is not a CSV');
  assert.equal(String(csv?.text ?? '').trim().split(/\r?\n/).length, t(after.csv).out.grids[0].rows.length + 1, 'the CSV is not the whole grid');
  assert.equal(t(after.text)?.out?.to, 'text', 'Results to Text did not print as text');
  assert.deepEqual(after.reset?.Q.ui, uiOf(D), 'Reset Window Layout left the layout changed');
  assert(String(t(S)?.text ?? '').includes('EXEC @return_value'), 'Script as Execute did not open its EXEC');
});

test("scale: every beat plays on a clean screen; every change it stages is applied from its own plan, no finding stands, stage 4's exit holds, and the proposed cost needs fewer Pods than today's", () => {
  const { found, after, S } = played('scale');
  assert.deepEqual(found, []);
  const receipts = Object.entries(S.G.receipts), four = D.scale.stages.find((/** @type {any} */ st) => st.n === 4);
  assert(receipts.length, 'nothing was applied');
  for (const [k, r] of receipts) assert(r.ok && r.plan?.length, `${k} was not applied from its plan`);
  assert(!S.X.staged.some((/** @type {any} */ c) => c.area === 'gcp'), 'a change is left staged');
  assert.deepEqual(findingsAll(S, D).map((/** @type {any} */ r) => r.id), [], 'a finding still stands');
  assert(four && stageMet(after['stage-4-holds'], D, four) && stageMet(S, D, four), "stage 4's exit does not hold");
  const today = after['load-today']?.G.load, target = S.G.load, peak = (/** @type {any} */ L) => L?.phases.at(-1)?.pods ?? Infinity;
  assert(today?.cost !== target?.cost && peak(target) < peak(today), `at 10K users the proposed cost needs ${peak(target)} Pods, today's ${peak(today)}`);
});

test('engineering: every beat plays on a clean screen; its file is applied from its plan, its credential is stored as the next version, and the revision before is served again', () => {
  const { found, after, S, scene } = played('engineering');
  assert.deepEqual(found, []);
  const S0 = initial(D, scene.start), file = String(after.cluster?.sel ?? '').replace(/^file:/, ''), ref = String(after.rapid?.sel ?? '').replace(/^cred:/, '');
  assert(fileOf(S, D, file) && fileOf(S, D, file).digest !== fileOf(S0, D, file)?.digest && S.X.receipts[file]?.plan?.length, `${file} was not applied from a plan`);
  const version = (/** @type {any} */ s) => secretsOf(s, D).find((x) => x.reference === ref)?.version;
  assert.equal(version(S), (version(S0) ?? 0) + 1, `${ref} is not at the version after the one read`);
  assert.equal(revisionsOf(S, D).length, revisionsOf(S0, D).length + 1, 'no revision was released');
  assert.equal(S.X.active, S0.X.active, `it ends serving revision ${S.X.active}, not ${S0.X.active}`);
});

test('estimate: every beat plays on a clean screen and every amount it says is on the screen its beat leaves; it starts as today, and the change it stages carries the estimate\'s values', () => {
  const { found, after, S, beats } = played('estimate');
  assert.deepEqual(found, []);
  assert.deepEqual(saidOff(beats, after), []);
  const opened = beats.find((b) => b.do.some((/** @type {any} */ a) => a.click === 'act:estimate'));
  const X0 = estimateOf(after[opened.id], D), last = beats.findLast((b) => b.do.some((/** @type {any} */ a) => a.click === 'stage'));
  const ch = after[last?.id ?? '']?.X.staged.at(-1), was = estimateOf(after[beats[beats.indexOf(last) - 2]?.id ?? ''], D);
  assert(Math.round(X0.est.month) === Math.round(X0.now.month) && !X0.changed.length, 'the estimate does not start as today');
  assert(ch && JSON.stringify(ch.now) === JSON.stringify(was.Q[ch.key]), `the staged change ${ch?.key ?? '(none)'} is not the estimate's values`);
  const X = estimateOf(S, D);
  assert(X.E.basis === 'staged' && X.changed.every((/** @type {any} */ c) => c.tier === ch?.key), 'the estimate from what is staged is not the staged change');
});

test('scaled-up: every beat plays on a clean screen and says only amounts it shows; today scales neither way, a stage scales up past its floor and costs more an hour up than down, and a cap holds its tier to it', () => {
  const { found, after, beats } = played('scaled-up');
  assert.deepEqual(found, []);
  assert.deepEqual(saidOff(beats, after), []);
  const opened = beats[0], staged = beats.find((b) => b.do.some((/** @type {any} */ a) => /^est:basis:stage:/.test(a.click ?? '')));
  assert.equal(podsAt(after[opened.id], 'up'), podsAt(after[opened.id], 'down'), 'today scales up');
  const X5 = estimateOf(after[staged.id], D);
  assert(podsAt(after[staged.id], 'up') > podsAt(after[staged.id], 'down') && X5.scaled.est.up.hour > X5.scaled.est.down.hour, `${staged.id} does not scale up past its floor, or costs no more an hour up`);
  const capped = beats.find((b) => whatOf(b)), cap = whatOf(capped);
  assert.equal(podsAt(after[capped.id], 'up', cap.tier), Number(cap.value), `capped at ${cap.value}, ${cap.tier} runs ${podsAt(after[capped.id], 'up', cap.tier)} Pods at the peak`);
});

test('scaled-down: every beat plays on a clean screen and says only amounts it shows; each step down costs less an hour, a tier set to none reaches none, too far down raises its finding and the repair clears it', () => {
  const { found, after, beats } = played('scaled-down');
  assert.deepEqual(found, []);
  assert.deepEqual(saidOff(beats, after), []);
  const h = (/** @type {any} */ S) => estimateOf(S, D).scaled.est.down.hour;
  const on = (/** @type {RegExp} */ re) => beats.find((b) => b.do.some((/** @type {any} */ a) => re.test(a.click ?? '')));
  const down = on(/^scale:down$/), zero = beats.find((b) => whatOf(b)?.value === '0'), repair = on(/^finding:/), raised = beats[beats.indexOf(repair) - 1];
  const smaller = beats.slice(beats.indexOf(repair) + 1).find((b) => whatOf(b)), commit = on(/^est:commit:/);
  for (const [b, was] of [[zero, down], [smaller, repair], [commit, smaller]]) assert(h(after[b.id]) < h(after[was.id]), `${b.id} does not cost less an hour than ${was.id}`);
  const z = whatOf(zero);
  assert.equal(podsAt(after[zero.id], 'down', z.tier), 0, `${z.tier} did not scale to zero`);
  assert(estimateOf(after[raised.id], D).found.length && !estimateOf(after[repair.id], D).found.length, `${raised.id} raised no finding, or its repair left one standing`);
});

test('real-prices: every beat plays on a clean screen; the estimate assumes until both price commands are activated with their fixtures, then reads every Google price, and puts the database as billed today beside one read from Google', () => {
  const { found, after, S, beats } = played('real-prices');
  assert.deepEqual(found, []);
  assert.deepEqual(saidOff(beats, after), []);
  const R = D.scale.bill.reads, cmds = [R.via, R.capability];
  const unread = (/** @type {any} */ X) => [...X.now.lines, ...X.est.lines].filter((/** @type {any} */ l) => l.on && l.terms.some((/** @type {any} */ x) => x.price.assumed && !x.price.read));
  const before = beats.find((b) => b.do.some((/** @type {any} */ a) => /^line:/.test(a.click ?? ''))), X0 = estimateOf(after[before.id], D), X1 = estimateOf(S, D);
  assert(!X0.read && unread(X0).length, 'before the commands, the estimate marks nothing as assumed');
  for (const c of cmds) assert(activeOf(S)?.commands.includes(c), `${c} is not in the active catalogue`);
  for (const c of cmds) assert(commandOf(S.E, c)?.fixtures.length, `${c} has no fixture`);
  assert(X1.read, 'the estimate does not read prices once its command is served');
  assert.deepEqual(unread(X1).map((/** @type {any} */ l) => l.id), [], 'a line still prices at an assumption');
  const tierBeat = beats.findLast((b) => b.do.some((/** @type {any} */ a) => /^tier:/.test(a.click ?? ''))), tier = tierBeat.do.find((/** @type {any} */ a) => /^tier:/.test(a.click ?? '')).click.slice(5);
  const Xd = estimateOf(after[tierBeat.id], D), az = Xd.now.lines.find((/** @type {any} */ l) => l.tier === tier && l.on), cs = Xd.est.lines.find((/** @type {any} */ l) => l.tier === tier && l.on);
  assert(az && cs && az.id !== cs.id && az.terms.every((/** @type {any} */ x) => !x.price.read) && cs.terms.every((/** @type {any} */ x) => x.price.read), `${tier} is not as billed today beside read from Google tomorrow`);
});

test("each consumer's scene: every beat plays on a clean screen; everything it makes is served with its fixtures, nothing is left staged, more use cases can run, and the last of a chain ends with every one ready", () => {
  const scenes = Object.values(D.scenes).filter((/** @type {any} */ sc) => sc.covers.includes('consumer'));
  assert(scenes.length, 'the design has no scene of a consumer');
  for (const sc of scenes) {
    const { found, S } = played(sc.id);
    assert.deepEqual(found, [], sc.id);
    const S0 = startAt(sc), C = consumerOf(S, D);
    const ready = (/** @type {any} */ s) => C.cases.filter((/** @type {any} */ x) => caseFacts(s, D, C, x.id).ready).length;
    const made = C.makes.filter((/** @type {any} */ m) => statusOf(S0, D, m) === 'open' && statusOf(S, D, m) !== 'open');
    const last = !Object.values(D.scenes).some((/** @type {any} */ x) => x.start.after === sc.id);
    assert(made.length, `${sc.id} makes nothing`);
    for (const m of made) assert.equal(statusOf(S, D, m), 'served', `${sc.id}: ${m.id} is not served`);
    for (const m of made.filter((/** @type {any} */ x) => x.kind === 'command')) assert.equal(commandOf(S.E, m.id)?.fixtures.length ?? 0, m.fixtures.length, `${sc.id}: ${m.id} is served without its fixtures`);
    assert.equal(S.changes.length + S.found.length, 0, `${sc.id} ends with changes left staged`);
    assert(ready(S) > ready(S0), `${sc.id} ends with ${ready(S)} use cases ready, as it started`);
    if (last) assert.equal(ready(S), C.cases.length, `${sc.id}, the last of its chain, ends with ${ready(S)} of ${C.cases.length} use cases ready`);
  }
});

test('every scene: where it adds a command or authors a capability, the SEJ is on the screen it does it from, in colour', () => {
  for (const id of D.story.scenes) {
    const scene = D.scenes[id], found = [];
    let S = startAt(scene);
    for (const [i, b] of beatsOf(scene).entries()) for (const a of b.do) {
      const html = screenOf(S, D);
      const adds = S.editor?.id === 'new' || (S.editor?.id === 'fixture' && S.E.circuits[S.editor.key]?._state === 'added') || (S.editor?.make && consumerOf(S, D)?.makes.find((/** @type {any} */ m) => m.id === S.editor.make)?.kind === 'authored');
      if (a.click === 'ok' && adds && !(html.includes('data-sej') && (/class="ca-json"/.test(html) || /class="strip-item" data-strip=/.test(html)))) found.push(`beat ${i + 1} (${b.id}): ${S.editor.id} is committed with no SEJ on the screen`);
      S = act(S, a, D, html);
    }
    assert.deepEqual(found, [], id);
  }
});

test('each declare scene: every beat plays on a clean screen; the command holds before its capability is declared, then the capability is served, its command pinned to its digest and run to its outcome, with nothing left staged', () => {
  const scenes = D.story.scenes.filter((/** @type {string} */ id) => D.scenes[id].covers.includes('declare'));
  assert(scenes.length, 'the design has no declare scene');
  for (const id of scenes) {
    const { found, beats, after } = played(id);
    assert.deepEqual(found, [], id);
    const states = beats.map((b) => after[b.id]), last = states.at(-1);
    const decs = declsOf(D).filter((d) => states.some((s) => declStatus(s, d.id) === 'staged'));
    assert(decs.length, `${id} declares nothing`);
    for (const d of decs.filter((x) => x.providerOf)) assert.equal(declStatus(last, d.id), 'served', `${id}: ${d.id}`);
    for (const d of decs.filter((x) => !x.providerOf)) {
      const ran = states.filter((s) => s.ran?.id === d.id), first = ran[0];
      const at = (/** @type {any} */ s) => commandRun(D, s.E.circuits[d.command], d, declStatus(s, d.id) === 'served');
      const pin = last.E.circuits[d.command].operations.find((/** @type {any} */ o) => o.name === d.bind.step)?.binding ?? '';
      assert(first && at(first).holds, `${id}: ${d.command} was not run, held, before ${d.id} was declared`);
      assert.equal(declStatus(last, d.id), 'served', `${id}: ${d.id}`);
      assert(pin.includes('capabilityDigest'), `${id}: ${d.command}'s ${d.bind.step} is not pinned`);
      assert(last.ran?.id === d.id && at(last).selected === d.run.outcome, `${id}: ${d.command} was not run again to ${d.run.outcome}`);
      assert.equal(last.changes.length + last.found.length + last.decl.length, 0, `${id}: changes are left staged`);
    }
  }
});

test("each vault scene: every beat plays on a clean screen; it ends with no credential finding standing, and every capability that named a secret sends a reference bound in its step, its caller's pick gone", () => {
  const scenes = D.story.scenes.filter((/** @type {string} */ id) => ['vault', 'credentials'].every((c) => D.scenes[id].covers.includes(c)));
  assert(scenes.length, 'the design has no scene of the vault');
  for (const id of scenes) {
    const { found, S } = played(id);
    assert.deepEqual(found, [], id);
    assert.deepEqual(vaultFindingsOf(S, D), [], `${id} ends with a credential finding standing`);
    const S0 = startAt(D.scenes[id]);
    for (const d of declsOf(D).filter((x) => { const n = namesOf(usedSourceOf(S0, D, x.id), D); return n.refs.length || n.read.length; })) {
      const n = namesOf(usedSourceOf(S, D, d.id), D);
      assert(n.refs.length && !n.read.length && n.sends.length, `${id}: ${d.id} ends sending ${n.read.length ? `its caller's ${n.read.join(', ')}` : 'no reference'}`);
    }
  }
});

test('each scene of classified data: every beat plays on a clean screen, and it ends with no classified input reaching a model step unredacted', () => {
  const scenes = D.story.scenes.filter((/** @type {string} */ id) => D.scenes[id].covers.includes('classified'));
  assert(scenes.length, 'the design has no scene of classified data');
  for (const id of scenes) {
    const { found, S } = played(id);
    assert.deepEqual(found, [], id);
    for (const k of classifiedOf(D)) {
      const src = usedSourceOf(S, D, k);
      const left = src?.feature ? featureFindingsOf(src.feature, src, { specs: D.features }).filter((f) => f.rule === 'classified-to-model') : [];
      assert.deepEqual(left.map((f) => `${f.vars.field} reaches ${f.vars.step}`), [], `${id} ends with ${k}'s classified input reaching a model unredacted`);
    }
  }
});

test('every screen of every scene: the way to the agent; in the dock, each repair the engine\'s with its proof, and each pattern approved holding; each fixture run with its kernel and each call its resolution', () => {
  for (const id of D.story.scenes) {
    const { found, owes } = played(id);
    assert.deepEqual(found, [], id);
    assert.deepEqual(owes, [], id);
  }
});

test('no frozen panels: every panel data/look.json declares is drawn on a screen the scenes pass through, and sized by its variable alone', async () => {
  for (const id of D.story.scenes) played(id);
  // A panel sized by a variable the Lifecycle's own look declares is drawn on the Lifecycle's screens, which lifecycle.test.mjs replays.
  const lifecycles = new Set((A.lifecycle?.look?.panels ?? []).map((/** @type {any} */ p) => p.variable));
  assert.deepEqual([...panelSeen].filter(([id, seen]) => !seen && !lifecycles.has(D.look.panels.find((/** @type {any} */ p) => p.id === id).variable)).map(([id]) => id), [], 'drawn on no screen the scenes pass through');
  // The page's stylesheet, and the shell's, which sizes the dock (the shell's panel agent) by the same variable.
  const css = (await Promise.all(['../api-catalogue.css', '../shell.css'].map((f) => readFile(new URL(f, import.meta.url), 'utf8')))).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const bad = [];
  for (const p of D.look.panels) {
    const axis = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = p.selector.split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').match(/^[\w-]*(\.[\w-]+)?/)[0];
    if (!rules.some((r) => r.body.includes(`var(${p.variable}`))) bad.push(`no rule sizes the panel ${p.id} by ${p.variable}`);
    for (const r of rules) for (const s of r.sel.split(',')) if (s.trim().split(/\s*[>+~ ]\s*/).at(-1).replace(/:[\w-]+(\([^)]*\))?/g, '').endsWith(last.replace(/^[\w-]*(?=\.)/, ''))) for (const [, prop, v] of r.body.matchAll(/(?:^|;)\s*((?:max-)?(?:width|height))\s*:\s*([^;]+)/g)) if (prop.endsWith(axis) && /\d(px|vh|vw|%)/.test(v) && !v.includes('var(')) bad.push(`${s.trim()} gives the panel ${p.id} a ${prop} of its own: ${v.trim()}`);
  }
  assert.deepEqual(bad, []);
});
