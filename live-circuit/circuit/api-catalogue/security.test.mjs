// Security (decisions 15 and 16 of the API catalogue plan; the design's js/vault.js, sfx-website at the revision the adoption commit names),
// held from data/security.json, the scenes and the page's own step:
//   - a secret value a scene types is, once sealed, nowhere: not in the state, the tab's session storage (the change set, and what the dock
//     and the vault keep), the SEJ world, a strip, the drawn screen, the shell's dock or what a model can see (js/vault.js modelSeesOf);
//   - every credential the SEJ sources, the consumer document and the scenes' worlds and edits name is a reference that holds the reference
//     pattern, and no file of the page's data keeps a value a scene types;
//   - a value is entered, rotated or revoked only on a person's turn (security.json agent.turns), and the agent's read-value turn is answered
//     by the vault's refusal, never a value;
//   - each credential finding is raised only by the case that makes it, every rule the vault names is raised by some scene, and each
//     rebinding the vault offers holds under its proof;
//   - no scene ends with a classified input reaching a model step unredacted;
//   - every vault command's request holds its contract, and with nothing read the vault draws its read as not read yet, and each command as
//     its status.
// The scenes, their typed values and the classified capability are the design's bundle (docs/maintenance/design/api-catalogue.json.gz),
// kept in the tests: neither client serves them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A, contracts } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { problems } from '../contract-check.js';
import { beatsOf, stripAt, worldAt } from './js/scene.js';
import { act, screenOf, startOf } from './replay.mjs';
import { initial, step, view } from './js/app.js';
import { agentOf, classifiedOf, keptEditsOf, modelSeesOf, namesOf, rebindsOf, requestOf, secretsOf, usedSourceOf, vaultFindingsOf } from './js/vault.js';
import { absentTile, unreadOf } from './js/areas.js';
import { commandOf, readsOf } from './js/engineering-of.js';
import { engineeringParts } from './js/engineering-of.js';
import { featureFindingsOf } from '../sej/js/feature.js';
import { savedChanges } from './js/publication.js';
import { declsOf } from './js/declare.js';
import { sceneD } from './design-answers.mjs';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const D = sceneD(A, W, design);
const E = contracts.get('contracts/engineering.schema.json');
/** The departures of a value from one definition of contracts/engineering.schema.json. @param {string} id @param {any} v */
const departs = (id, v) => problems({ $defs: E.$defs, $ref: `#/$defs/${id}` }, v);
const ref = new RegExp(D.security.reference.pattern);
const vaultArea = A.kinds.areas.order.find((/** @type {string} */ a) => A.kinds.areas[a].kind === 'vault');

/** Every value the scenes type into the masked field. */
const typed = new Set(D.story.scenes.flatMap((/** @type {string} */ id) => beatsOf(D.scenes[id]).flatMap((/** @type {any} */ b) => b.do.filter((/** @type {any} */ a) => a.type === 'input:secret').map((/** @type {any} */ a) => a.text))));

/** Each scene played once, with the state after each beat; a scene that follows another starts where that one ends. @type {Map<string, any>} */
const plays = new Map();
/** @param {string} id */
function played(id) {
  if (plays.has(id)) return plays.get(id);
  const scene = D.scenes[id], beats = beatsOf(scene), states = [];
  let S = scene.start.after ? played(scene.start.after).S : startOf(D, scene);
  const S0 = S;
  for (const b of beats) {
    const was = [];
    for (const a of b.do) { was.push(S); S = act(S, a, D); }
    states.push({ b, S, was });
  }
  const out = { scene, beats, states, S0, S };
  plays.set(id, out);
  return out;
}

test('typed secrets: once sealed, a value is nowhere: not in the state, the session storage, the SEJ world, a strip, the screen, the dock or what a model sees', () => {
  assert(typed.size, 'no scene types a secret');
  const found = [];
  for (const id of D.story.scenes) {
    const { scene, states } = played(id);
    states.forEach(({ b, S }, i) => {
      const strip = stripAt(D, scene, i), A0 = agentOf(S, D), dry = { ...S, form: {} };
      const seen = [
        JSON.stringify(dry), JSON.stringify(savedChanges(S)), JSON.stringify(keptEditsOf(S)), JSON.stringify(worldAt(scene, i + 1)), strip,
        screenOf(dry, D, strip), A0 ? JSON.stringify(modelSeesOf(S, D, A0)) : '',
      ].join('\n');
      for (const v of typed) if (S.form?.secret !== v && seen.includes(v)) found.push(`${id} ${b.id}: a value it typed can still be read`);
    });
  }
  assert.deepEqual(found, []);
});

test('typed secrets: while a value is being typed, the masked field alone holds it: the screen drawn then holds none of it', () => {
  const found = [], drawn = [];
  for (const id of D.story.scenes) {
    const { scene, states } = played(id);
    states.forEach(({ b, S }, i) => {
      if (!typed.has(S.form?.secret)) return;
      const html = screenOf(S, D, stripAt(D, scene, i));
      drawn.push(html.includes('data-t="input:secret"'));
      for (const v of typed) if (html.includes(v)) found.push(`${id} ${b.id}: the screen holds a value it typed`);
    });
  }
  assert(drawn.some(Boolean), 'no scene draws the masked field while a value is typed in it');
  assert.deepEqual(found, []);
});

test('every credential the data names is a reference that holds the reference pattern, and no data file keeps a value a scene types', async () => {
  const bad = [];
  /** @param {any} x @param {string} at */
  const walk = (x, at) => {
    if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${at}/${i}`));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (/^(credential|secret|token|api[-_]?key|password)$/i.test(k) && typeof v === 'string' && !ref.test(v)) bad.push(`${at}/${k} names a credential by something other than a reference`); walk(v, `${at}/${k}`); }
  };
  for (const d of declsOf(D)) walk(d.source, `data/sej/${d.id}`);
  for (const [id, c] of Object.entries(A.consumers)) walk(c, `consumers/${id}`);
  for (const id of D.story.scenes) walk({ sejWorld: D.scenes[id].sejWorld, sej: beatsOf(D.scenes[id]).map((/** @type {any} */ b) => b.sej ?? []) }, `scenes/${id}`);
  // Every file of the page's data, its specs among them.
  /** @param {URL} dir @returns {Promise<string[]>} */
  const files = async (dir) => (await Promise.all((await readdir(dir, { withFileTypes: true })).map(async (e) => (e.isDirectory() ? files(new URL(`${e.name}/`, dir)) : [new URL(e.name, dir).href])))).flat();
  for (const f of await files(new URL('./data/', import.meta.url))) {
    const text = await readFile(new URL(f), 'utf8');
    for (const v of typed) if (text.includes(v)) bad.push(`${f.slice(f.indexOf('/data/'))} keeps a value a scene types`);
  }
  assert.deepEqual(bad, []);
});

test("a value is entered, rotated or revoked only on a person's turn, and the agent's read-value turn is answered by the vault's refusal, never a value", () => {
  const turns = D.security.agent.turns, bad = [];
  let asked = 0;
  for (const id of D.story.scenes) {
    const { states } = played(id);
    for (const { b, S, was } of states) {
      b.do.forEach((/** @type {any} */ a, /** @type {number} */ k) => {
        const before = was[k], t = before.V?.turn ? turns[before.V.turn - 1] : null;
        const moves = a.type === 'input:secret' || ['seal', 'store', 'revoke'].includes(a.click);
        if (moves && t && t.by !== 'person') bad.push(`${id} ${b.id}: a value moves on the agent's turn ${t.id}`);
      });
      const t = S.V?.turn ? turns[S.V.turn - 1] : null;
      if (t?.kind === 'read-value') {
        asked += 1;
        if (S.V.refused !== D.security.refusal.code) bad.push(`${id} ${b.id}: the agent's read of a value is answered ${S.V.refused}, not the vault's refusal`);
        // What the page admits for that turn is the vault's own read, which never answers a value (its answer's contract holds no value).
        const q = requestOf(was[0], D, b.do.map((/** @type {any} */ a) => /^agent:next$/.test(a.click ?? '') ? { vaultTurn: (was[0].V?.turn ?? 0) + 1 } : null).find(Boolean) ?? {});
        if (q && q.command !== D.security.refusal.by) bad.push(`${id} ${b.id}: the agent's read of a value is sent to ${q.command}`);
        const answer = E.$defs[commandOf(A, D.security.refusal.by)?.answer ?? ''];
        if (!answer || Object.keys(answer.properties ?? {}).some((k) => /^value$/i.test(k))) bad.push(`${D.security.refusal.by}'s answer can carry a value`);
      }
    }
  }
  assert(asked, "no scene comes to the agent's read of a value");
  assert.deepEqual(bad, []);
});

test('each credential finding is raised only by the case that makes it, every rule the vault names is raised by some scene, and every rebinding offered holds under its proof', () => {
  const bad = [], raised = new Set();
  for (const id of D.story.scenes.filter((/** @type {string} */ x) => D.scenes[x].covers.includes('vault'))) {
    const { states, S0 } = played(id);
    for (const { b, S } of [{ b: { id: 'start' }, S: S0 }, ...states]) {
      const held = new Map(secretsOf(S, D).map((x) => [x.reference, x]));
      for (const f of vaultFindingsOf(S, D)) {
        raised.add(f.rule);
        const x = held.get(f.ref), n = namesOf(usedSourceOf(S, D, f.cap), D);
        const why = { 'not-held': !x && n.refs.includes(f.ref), revoked: x?.state === 'revoked', 'out-of-scope': !!x && Array.isArray(x.scope) && !x.scope.includes(f.cap), 'from-input': n.read.includes(f.ref) }[f.rule];
        if (!why) bad.push(`${id} ${b.id}: ${f.rule} is raised on ${f.cap} for ${f.ref} without its case`);
      }
      for (const r of rebindsOf(S, D)) if (!r.holds) bad.push(`${id} ${b.id}: the rebinding of ${r.cap} does not hold under its proof`);
    }
  }
  assert.deepEqual(Object.keys(D.surface.security.rules).filter((r) => !raised.has(r)), [], 'a rule the vault names is raised by no scene');
  assert.deepEqual(bad, []);
});

test('no scene ends with a classified input reaching a model step unredacted', () => {
  const bad = [];
  for (const id of D.story.scenes) {
    const { scene, beats, S } = played(id);
    for (const k of classifiedOf(D)) {
      const src = usedSourceOf(S, D, k);
      for (const f of src?.feature ? featureFindingsOf(src.feature, src, { specs: D.features }).filter((x) => x.rule === 'classified-to-model') : []) bad.push(`${id} ends with ${k}'s ${f.vars.field} reaching ${f.vars.step} unredacted`);
    }
    for (const [k, src] of Object.entries(worldAt(scene, beats.length))) for (const f of /** @type {any} */ (src).feature ? featureFindingsOf(/** @type {any} */ (src).feature, src).filter((x) => x.rule === 'classified-to-model') : []) bad.push(`${id} ends with ${k}'s ${f.vars.field} reaching ${f.vars.step} unredacted`);
  }
  assert.deepEqual(bad, []);
});

test('every vault command a request is made for holds its request contract; with nothing read, the vault says its read is reading and draws each command it calls', () => {
  // A state where the vault holds a reference: the end of the first scene that seals one.
  const id = D.story.scenes.find((/** @type {string} */ x) => played(x).states.some(({ b }) => b.do.some((/** @type {any} */ a) => a.click === 'seal')));
  assert(id, 'no scene seals a secret');
  const S = played(id).S, x = secretsOf(S, D).find((y) => y.state === 'sealed');
  assert(x, `${id} ends holding no sealed secret`);
  const Sf = { ...S, form: { vref: x.reference, secret: [...typed][0] } };
  const asked = [{ vaultSeal: true }, { vaultStore: x.reference }, { vaultGrant: x.reference }, { vaultRevoke: x.reference }];
  const sent = new Set();
  for (const c of asked) {
    const q = /** @type {any} */ (requestOf(Sf, D, c));
    assert(q?.command, `${JSON.stringify(c)} makes no request`);
    sent.add(q.command);
    const cmd = commandOf(A, q.command);
    assert(cmd?.request, `${q.command} is no command with a request`);
    assert.deepEqual(departs(cmd.request, q.request), [], JSON.stringify(c));
    assert(cmd.answer && E.$defs[cmd.answer], `${q.command}'s answer is not defined`);
  }
  // Every command the vault calls is one of the table's, and each it writes with is among them.
  for (const c of A.kinds.areas[vaultArea].capabilities) assert(commandOf(A, c), `${c} is not in the table`);
  for (const c of sent) assert(A.kinds.areas[vaultArea].capabilities.includes(c), `${c} is not one the vault calls`);
  // Nothing read: the vault's lens says its read is reading, and draws a tile for each command it calls.
  const P = { ...D, ...engineeringParts(A, {}, { sources: {}, runBy: {} }) };
  const S0 = step(initial(P, {}), { area: vaultArea }, P), html = view(S0, P);
  const u = unreadOf(P, vaultArea);
  assert(u, 'with nothing read, the vault is drawn as read');
  assert(html.includes(absentTile(P, u)), 'the vault does not say what its read is doing');
  for (const c of A.kinds.areas[vaultArea].capabilities) assert(html.includes(`data-t="tile:cap:${c}"`), `the vault does not draw ${c}`);
  assert(readsOf(A).some((r) => A.kinds.areas[vaultArea].reads.includes(r.id)), "the vault's read is not one the page reads");
});
