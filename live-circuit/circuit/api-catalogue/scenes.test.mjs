// Every scene of the API catalogue maintenance design (sfx-website, at the revision the adoption commit names; designs/api-catalogue-maintenance/data/scenes:
// catalogue, engineering, retire, scale, sql, ssms) replays against the API catalogue's own step: each beat from the start through js/scene.js, each click,
// hover and field held to the screen the state before it draws (a target not drawn, or disabled, fails), every screen drawn
// with no undefined, NaN or [object (a route's {name} is sfx-api's own path syntax); and each scene ends where the design
// says it does. As the design's scripts/check.mjs replays them, through the platform's code and the platform's own words,
// look and checks (A, and Maintenance's W for the circuits it draws).
// The catalogue and estate the scenes stand on are the design's (docs/maintenance/design/api-catalogue.json.gz, the
// design's bundle at the same revision): design reference for these replays only. Neither client reads it. The engineering the scenes
// change is the design's too, as the reads of data/commands.json would answer it (design-answers.mjs), projected by js/engineering-of.js:
// what the scenes draw is carried by those reads. Where a scene applies or stores, the replay uses the design's simulation of the run;
// the page admits the command instead (engineering.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { beatsOf, act, targetIn } from './js/scene.js';
import { initial, view } from './js/app.js';
import { findingsOf, genOf, verifyOf } from './js/model.js';
import { credOf, fileOf, objectOf, revisionsOf, sourceOf } from './js/engineering.js';
import { scriptOf, tabOf, uiOf } from './js/sql.js';
import { spanOf } from './js/sql-grid.js';
import { findingsAll, stageMet } from './js/gcp.js';
import { designD } from './design-answers.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
// The platform's own documents, over the design's catalogue, circuits and estate; the engine's are Maintenance's.
const D = designD(A, W, design);

const bad = /undefined|NaN|\[object /;

/** A scene played to its end, or to the first beat it cannot do; with the state after each beat. @param {string} id */
function played(id) {
  const scene = D.scenes[id], beats = beatsOf(scene), found = [], after = {};
  let S = initial(D, scene.start), screens = 0;
  for (const [i, b] of beats.entries()) {
    for (const a of b.do) {
      const html = view(S, D);
      screens += 1;
      const m = bad.exec(html);
      if (m) found.push(`before beat ${i + 1} (${b.id}): the screen draws “${html.slice(Math.max(0, m.index - 60), m.index + 20).replace(/\s+/g, ' ')}”`);
      try { S = act(S, a, D, html); } catch (e) { found.push(`beat ${i + 1} (${b.id}): ${/** @type {Error} */ (e).message}`); break; }
    }
    after[b.id] = S;
    if (found.length) break;
  }
  if (!found.length) { const m = bad.exec(view(S, D)); if (m) found.push(`the last screen draws ${m[0]}`); }
  return { scene, beats, found, after, S };
}

test('the design names the six scenes', () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), ['catalogue', 'engineering', 'retire', 'scale', 'sql', 'ssms']);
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
  assert.equal(credOf(S, D, ref)?.stored?.version, (credOf(S0, D, ref)?.version ?? 0) + 1, `${ref} is not at the version after the one read`);
  assert.equal(revisionsOf(S, D).length, revisionsOf(S0, D).length + 1, 'no revision was released');
  assert.equal(S.X.active, S0.X.active, `it ends serving revision ${S.X.active}, not ${S0.X.active}`);
});
