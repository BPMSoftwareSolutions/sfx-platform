// The spec audit (decision 11 of the API catalogue plan; the design's scripts/spec-audit.mjs, sfx-website at the revision the adoption commit
// names): every beat of every scene, replayed with the page's own step, held to the feature spec it touches. Each beat is one of four kinds,
// read from what it does and the screen it leaves:
//   a  it changes a capability, command or circuit (it carries SEJ edits): the strip shows, for every source it changes, the spec lines it
//      changes (or that the spec is unchanged) and its telemetry (or that it is unchanged);
//   b  it opens or inspects one (an editor, a command, a circuit or a part of it): the screen reaches its spec, a part as its spec beside its
//      SEJ, a circuit as its whole spec, anything else as a link to it (data-spec-of);
//   c  it changes what is offered or read about one elsewhere (the change set, a generation, a consumer's need, Google Cloud's capabilities, a
//      store a capability's statements read): the screen links each one it names to its spec;
//   d  it touches no capability (SQL, the estimate, settings).
// A capability or command of the catalogue that keeps no spec falls short wherever it is shown. The audit is held to
// contracts/spec-audit.schema.json and finds no shortfall. The scenes are the design's bundle, kept in the tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { problems } from '../contract-check.js';
import { beatsOf, stripAt } from './js/scene.js';
import { act, screenOf, startOf } from './replay.mjs';
import { popupOf } from './js/app.js';
import { partOf } from './js/lens.js';
import { consumerOf, makeFor, makeOf } from './js/consumer.js';
import { declBehind } from './js/declare.js';
import { specOf, specsNaming } from './js/declare-draw.js';
import { sceneD } from './design-answers.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const D = sceneD(A, W, design);
const contract = JSON.parse(await readFile(new URL('./contracts/spec-audit.schema.json', import.meta.url), 'utf8'));

/** What the screen a beat leaves is about: its kind and the capabilities it names. @param {any} S */
function lookOf(S) {
  const ed = S.editor, { kind, key } = partOf(S.sel ?? ''), C = consumerOf(S, D);
  const made = (/** @type {any} */ m) => (!m || m.kind === 'foundation' || m.kind === 'own' ? null : m.kind === 'sql' ? specsNaming(S, D, m.id) : [m.id, ...(m.kind === 'command' && declBehind(D, m.id) ? [declBehind(D, m.id).id] : [])]);
  if (ed?.declare) return { kind: 'b', ids: ed.wrote ? [ed.declare] : [] };
  if (ed?.id === 'new') return { kind: 'b', ids: [], whole: true };
  if (ed?.make) { const ids = made(makeOf(C, ed.make)); return ids ? { kind: 'b', ids } : { kind: 'd', ids: [] }; }
  if (ed?.key) return { kind: 'b', ids: [ed.key] };
  if (S.panel === 'changes') return { kind: 'c', ids: [...new Set(S.changes.map((/** @type {any} */ c) => c.cap)), ...S.decl] };
  if (S.view === 'circuit' && S.cap) return { kind: 'b', ids: [S.cap], part: kind, circuit: true };
  if (kind === 'command' || kind === 'op') return { kind: 'b', ids: [key] };
  if (kind === 'need') { const ids = made(makeFor(C, key)); return ids ? { kind: 'c', ids } : { kind: 'd', ids: [] }; }
  if (kind === 'gen') { const g = S.gens.find((/** @type {any} */ x) => x.id === key); return { kind: 'c', ids: [...g.added, ...g.revised, ...(g.declaredNew ?? [])] }; }
  if (kind === 'gcap') return { kind: 'c', ids: [key] };
  return { kind: 'd', ids: [] };
}

/** Every beat of every scene, audited. */
function auditOf() {
  const out = [], ends = /** @type {Map<string, any>} */ (new Map());
  for (const id of D.story.scenes) {
    const scene = D.scenes[id];
    let S = scene.start.after ? ends.get(scene.start.after) : startOf(D, scene);
    for (const [i, b] of beatsOf(scene).entries()) {
      for (const a of b.do) S = act(S, a, D);
      const strip = stripAt(D, scene, i), html = screenOf(S, D, strip), short = [];
      if (b.sej) for (const sec of strip.split('<section class="strip-item"').slice(1)) {
        const cap = /data-strip="([^"]*)"/.exec(sec)?.[1];
        if (!/data-t="strip-(spec|specSame)"|data-t="specSame"/.test(sec)) short.push(`${cap}: its strip says nothing of its spec`);
        if (!/data-t="strip-telemetry"|data-t="telemetrySame"/.test(sec)) short.push(`${cap}: its strip says nothing of its telemetry`);
      }
      const L = lookOf(S);
      for (const x of L.ids) {
        const spec = specOf(S, D, x);
        if (!spec) { if (S.E.circuits[x]) short.push(`${x} keeps no feature spec`); continue; }
        const reached = L.part ? html.includes('class="lk-') : L.circuit ? html.includes('data-t="spec-text"') : html.includes(`data-spec-of="${x}"`);
        if (!reached) short.push(`${x}: the screen doesn't reach its spec`);
      }
      // A capability hovered: its popup reaches its spec.
      const h = b.do.at(-1)?.hover, hid = h?.split(':').at(-1);
      if (h && specOf(S, D, hid) && !popupOf(S, D, h).includes(`data-spec-of="${hid}"`)) short.push(`${hid}: its popup doesn't reach its spec`);
      if (h && specOf(S, D, hid) && L.kind === 'd') L.kind = 'c';
      if (L.whole && html.includes('data-sej') && !html.includes('data-t="spec-text"')) short.push('the new command shows no spec beside its SEJ');
      out.push({ scene: id, beat: b.id, kind: b.sej ? 'a' : L.kind, ids: L.ids, short });
    }
    ends.set(id, S);
  }
  return out;
}

const R = auditOf();

test('the spec audit holds its contract, and covers every beat of every scene', () => {
  assert.deepEqual(problems(contract, { $schema: contract.$id, about: contract.description, beats: R }), []);
  assert.equal(R.length, D.story.scenes.reduce((n, /** @type {string} */ id) => n + beatsOf(D.scenes[id]).length, 0), 'a beat was not audited');
});

test('every beat of every scene reaches the feature spec of what it changes, inspects or offers', () => {
  assert.deepEqual(R.flatMap((r) => r.short.map((s) => `${r.scene} ${r.beat} [${r.kind}]: ${s}`)), []);
  for (const k of contract.properties.beats.items.properties.kind.enum.filter((/** @type {string} */ x) => x !== 'd')) assert(R.some((r) => r.kind === k), `no beat is of kind ${k}`);
});
