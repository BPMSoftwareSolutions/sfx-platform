// Every scene of the API catalogue maintenance design (sfx-website, at the revision the adoption commit names; designs/api-catalogue-maintenance/data/scenes:
// catalogue, engineering, retire, sql) replays against the API catalogue's own step: each beat from the start through js/scene.js, each click,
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
import { scriptOf, tabOf } from './js/sql.js';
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

test('the design names the four scenes', () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), ['catalogue', 'engineering', 'retire', 'sql']);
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

test('engineering: every beat plays on a clean screen; its file is applied from its plan, its credential is stored as the next version, and the revision before is served again', () => {
  const { found, after, S, scene } = played('engineering');
  assert.deepEqual(found, []);
  const S0 = initial(D, scene.start), file = String(after.cluster?.sel ?? '').replace(/^file:/, ''), ref = String(after.rapid?.sel ?? '').replace(/^cred:/, '');
  assert(fileOf(S, D, file) && fileOf(S, D, file).digest !== fileOf(S0, D, file)?.digest && S.X.receipts[file]?.plan?.length, `${file} was not applied from a plan`);
  assert.equal(credOf(S, D, ref)?.stored?.version, (credOf(S0, D, ref)?.version ?? 0) + 1, `${ref} is not at the version after the one read`);
  assert.equal(revisionsOf(S, D).length, revisionsOf(S0, D).length + 1, 'no revision was released');
  assert.equal(S.X.active, S0.X.active, `it ends serving revision ${S.X.active}, not ${S0.X.active}`);
});
