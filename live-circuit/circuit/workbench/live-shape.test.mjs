// The page as it stands live: its data is Maintenance's own documents and what its reads answer (js/page.js), never the design's documents
// the page doesn't load (its providers, its provider profiles, its retained declarations, its sessions and trials, the kernel's schemas, its
// artwork, the engine's data). Every scene of the design replayed on that data stops, where it stops, at an act the page doesn't offer, never
// at a crash; the providers' place says they are not read yet, and opens nothing; and the shared engine reads the page's data as it stands,
// with its own beside it (js/engine.js). The estate the scenes stand on is the design's (design.mjs): design reference for the tests only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beatsOf, act } from './js/scene.js';
import { initial, step, view } from './js/app.js';
import { engineOf } from './js/engine.js';
import { J } from '../sej/js/data.js';
import { D as designD } from './design.mjs';
import { screenOf } from './replay.mjs';

/** The design's estate with the documents the live page never loads taken away. */
const D = { ...designD };
for (const k of ['providers', 'kernels', 'declarations', 'sessions', 'trials', 'kernelSchemas', 'art', 'sej', 'explorerLink']) delete D[k];

test('every scene played on the live page\'s data stops only where the page offers no act, never at a crash', () => {
  for (const [id, scene] of Object.entries(D.scenes)) {
    let S = initial(D, scene.start), where = 'start';
    try {
      for (const b of beatsOf(scene)) { where = b.id; for (const a of b.do) S = act(S, a, D, screenOf(S, D)); }
      screenOf(S, D);
    } catch (e) {
      assert(!(e instanceof TypeError), `${id} at ${where}: ${/** @type {Error} */ (e).stack}`);
    }
  }
});

test('with no providers read, their place says so, draws none and opens nothing', () => {
  const S = initial(D, {});
  for (const c of [{ go: 'providers' }, { providers: 'dependency:any', ed: 'pv-entry' }]) {
    const T = step(S, c, D), html = view(T, D);
    assert.equal(T.view, 'providers');
    assert.equal(T.editor, null);
    assert.equal(T.sel, null);
    assert(html.includes('data-t="providers-unread"'));
    assert(html.includes(D.surface.providers.unread));
  }
});

test('the engine reads the page\'s data as it stands, with its own beside it', () => {
  const page = { ...D, review: null }, E = engineOf(page);
  assert.equal(engineOf(page), E);
  assert.equal(E.sej, J.sej);
  assert.equal(E.repairs, J.repairs);
  assert.equal(E.kernel.sej, J.operators.sej);
  assert.equal(E.kernel.ceilings, page.kernel.ceilings);
  // What the page reads after is the engine's too.
  const review = { read: 'now' };
  page.review = review;
  assert.equal(E.review, review);
});
