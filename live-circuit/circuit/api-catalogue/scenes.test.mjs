// Every scene of the API catalogue maintenance design (sfx-website, at the revision the adoption commit names; designs/api-catalogue-maintenance/data/scenes:
// catalogue, retire) replays against the API catalogue's own step: each beat from the start through js/scene.js, each click,
// hover and field held to the screen the state before it draws (a target not drawn, or disabled, fails), every screen drawn
// with no undefined, NaN or [object (a route's {name} is sfx-api's own path syntax); and each scene ends where the design
// says it does. As the design's scripts/check.mjs replays them, through the platform's code and the platform's own words,
// look and checks (A, and Maintenance's W for the circuits it draws).
// The catalogue and estate the scenes stand on are the design's (docs/maintenance/design/api-catalogue.json.gz, the
// design's bundle at the same revision): design reference for these replays only. Neither client reads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { beatsOf, act, targetIn } from './js/scene.js';
import { initial, view } from './js/app.js';
import { findingsOf, genOf, verifyOf } from './js/model.js';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
// The platform's own documents, over the design's catalogue, circuits and estate; the engine's are Maintenance's.
const D = { ...design, kinds: A.kinds, checks: A.checks, surface: A.surface, look: A.look,
  engine: { ...design.engine, kinds: W.kinds, look: W.look, surface: W.surface, checks: W.checks } };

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

test('the design names the two scenes', () => {
  assert.deepEqual(Object.keys(D.scenes).sort(), ['catalogue', 'retire']);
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
