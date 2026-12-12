// SEJ creates every circuit (the API catalogue maintenance design's decision 10, sfx-website at the revision the adoption commit names), held
// from the contracts and the scenes' data, as the design's scripts/check.mjs holds it, through the platform's own code:
//   - every SEJ source holds sej/contracts/sej-source.schema.json, and every scene holds its contract, its edits sej-edit.schema.json;
//   - every circuit the page draws from a source is circuitDocOfSej of that source: a new command's, and a declared capability's once its
//     expressions are written; the template the live publication sends keeps the steps its source creates;
//   - every beat whose action writes SEJ (data/flow.json builds) carries edits, which apply to the scene's SEJ at that beat, change something
//     and are drawn under the beat's work by the shared strip (sej/js/sej-strip.js); what a beat types or pastes is exactly its edits'
//     expressions;
//   - at every beat the circuit drawn is the one the expressions resolved so far create, and every bind beat draws what bindAsProvider gives;
//   - each declare scene ends at each capability's source, bound into its command's call step, and every declaration holds its checks, its
//     fixtures on the kernels' evaluator and its pin, the command holding before it and ending at its outcome after.
// That sej/js/sej.js answers every vector as the kernels do is the engine's own test (sej/sej.test.mjs). The catalogue and scenes are the
// design's bundle (docs/maintenance/design/api-catalogue.json.gz): design reference for these replays only. Neither client reads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { apply } from '../workbench/js/model.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { bindAsProvider, circuitDocOfSej, circuitOfSej } from '../sej/js/from-sej.js';
import { stripOfWorld } from '../sej/js/sej-strip.js';
import { problems } from '../contract-check.js';
import { beatsOf, stripAt, worldAt } from './js/scene.js';
import { act, startOf } from './replay.mjs';
import { initial, view } from './js/app.js';
import { newCommandOf } from './js/model.js';
import { programOfCircuit, templateOf, trialOfCircuit, worked } from './js/sej-view.js';
import { bindingsOf, checksOf, commandRun, declsOf, digestOf, docOf, fixtureRun, runOf, textOf, writingsOf } from './js/declare.js';
import { declareEditorOf, openDeclare } from './js/declare-draw.js';
import { sceneD } from './design-answers.mjs';

const json = async (/** @type {string} */ f) => JSON.parse(await readFile(new URL(f, import.meta.url), 'utf8'));
const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const D = sceneD(A, W, design);
const sejSource = await json('../sej/contracts/sej-source.schema.json'), sejEdit = await json('../sej/contracts/sej-edit.schema.json'), sceneContract = await json('./contracts/scene.schema.json');
/** How the page resolves a command's source into its circuit (js/model.js newCommandOf). */
const drawnAs = { derives: D.engine.sej.derives, ...D.kinds.engine.drawn };

/** A make's new command, as New command fills it from its template. @param {any} m */
const madeOf = (m) => newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? '', domain: m.domain, method: m.method, path: m.path, callers: m.callers });
/** A circuit as the screens hold it, without the editor's own marks. @param {any} c */
const heldOf = (c) => JSON.stringify(c, (k, v) => (k === '_state' || k === '_edits' ? undefined : v));
/** A value with its keys in order. @param {any} x */
const sorted = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v));
/** The wires a circuit lays out as, sorted. @param {any} doc */
const wiresOf = (doc) => layoutCircuit(doc, [], D.engine.look.layout, { edit: false }).wires.map((/** @type {any} */ w) => `${w.from}>${w.to}`).sort();
/** The parts a circuit lays out as, sorted: what the circuit engine draws for it. @param {any} doc */
const partsOf = (doc) => layoutCircuit(doc, [], D.engine.look.layout, { edit: false }).parts.map((/** @type {any} */ p) => p.t).sort();
/** The parts and wires a drawn svg holds, read from its markup. @param {string} svg */
const drawnParts = (svg) => ({ parts: [...svg.matchAll(/class="part[^"]*" data-t="([^"]+)"/g)].map((m) => m[1]).sort(), wires: [...svg.matchAll(/data-from="([^"]+)" data-to="([^"]+)"/g)].map((m) => `${m[1]}>${m[2]}`).sort() });
/** What the circuit drawn in the authoring editor holds. @param {string} html */
const drawnCircuit = (html) => drawnParts(/data-circuit-of="[^"]*" data-written="\d+"[\s\S]*?<svg class="bp[\s\S]*?<\/svg>/.exec(html)?.[0] ?? '');
/** The circuit a source creates, as the circuit engine lays it out. @param {any} source */
const createdBy = (source) => { const doc = circuitDocOfSej(source); return { parts: partsOf(doc), wires: wiresOf(doc) }; };

/** A scene played to its end, with the state after each beat. @param {string} id */
function played(id) {
  const scene = D.scenes[id], beats = beatsOf(scene);
  /** @type {Record<string, any>} */
  const after = {};
  let S = startOf(D, scene);
  for (const b of beats) { for (const a of b.do) S = act(S, a, D); after[b.id] = S; }
  return { scene, beats, after };
}
const scenes = D.story.scenes.map((/** @type {string} */ id) => played(id));
const declareScenes = scenes.filter((x) => x.scene.covers.includes('declare'));

test('every SEJ source holds its contract, under its own name, and every scene holds its contract, each beat\'s edits sej-edit', () => {
  for (const dec of declsOf(D)) {
    assert.deepEqual(problems(sejSource, dec.source), [], dec.declaration.sej.source);
    assert.equal(dec.source.id, dec.id, `${dec.declaration.sej.source} holds ${dec.source.id}`);
    assert.equal(dec.declaration.sej.source, `data/sej/${dec.id}.json`, `${dec.id} is kept in ${dec.declaration.sej.source}`);
  }
  for (const T of D.kinds.templates) assert.deepEqual(problems(sejSource, JSON.parse(JSON.stringify(T.source).replaceAll('{id}', 'command').replaceAll('{target}', 'capability'))), [], `the template ${T.id}'s source, filled`);
  for (const { scene, beats } of scenes) {
    assert.deepEqual(problems(sceneContract, { ...scene, $schema: sceneContract.properties.$schema.const }), [], scene.id);
    for (const [k, src] of Object.entries(scene.sejWorld ?? {})) assert.deepEqual(problems(sejSource, src), [], `${scene.id}: its source for ${k}`);
    for (const b of beats.filter((/** @type {any} */ x) => x.sej)) assert.deepEqual(problems(sejEdit, b.sej), [], `${scene.id} beat ${b.id}`);
  }
});

test('every circuit the page draws from a source is circuitDocOfSej of that source, and the template the live publication sends keeps the steps its source creates', () => {
  for (const T of D.kinds.templates) assert.equal(templateOf(D, T.circuit)?.id, T.id, `the template ${T.id}'s circuit is not the steps its source creates`);
  for (const m of Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).filter((/** @type {any} */ x) => x.kind === 'command')) {
    const { circuit, source } = madeOf(m);
    assert.equal(heldOf(circuit), JSON.stringify(circuitDocOfSej(source, drawnAs)), `${m.id}: New command draws a circuit other than its source creates`);
  }
  const S0 = initial(D);
  for (const dec of declsOf(D)) {
    const S1 = openDeclare(S0, dec.id, D);
    S1.editor = { ...S1.editor, tab: 'write', wrote: dec.source.steps.length + dec.source.outcomes.length };
    assert.deepEqual(drawnCircuit(declareEditorOf(S1, D)), createdBy(dec.source), `${dec.id}: the circuit its editor draws is not the circuit its expressions resolve into`);
    const shape = circuitOfSej(dec.source).wires.map((/** @type {any} */ w) => `${w.from}>${w.to}`);
    assert(shape.length && dec.source.outcomes.every((/** @type {any} */ o) => shape.some((w) => w.endsWith(`>variant:${o.id}`))), `${dec.id}: an outcome is selected by an expression that reads no answer`);
  }
});

test("the SEJ of every command and declaration a consumer makes selects the outcome its fixture expects, on the kernels' evaluator", () => {
  for (const C of Object.values(D.consumers)) for (const m of /** @type {any} */ (C).makes) {
    if (m.kind === 'command') for (const [i, f] of m.fixtures.entries()) {
      const { circuit } = madeOf(m), r = worked(programOfCircuit(circuit), f.input, trialOfCircuit(D, circuit).answers);
      assert.equal(r.selected, f.outcome, `${m.id} fixture ${i + 1}${r.steps.find((/** @type {any} */ s) => s.refused) ? ` (refused ${r.steps.find((/** @type {any} */ s) => s.refused).refused})` : ''}`);
    }
    if (m.kind === 'authored' && m.source) for (const ex of m.source.examples) {
      // A fixture run through a kernel, as a real run is (sej/js/from-sej.js fixtureRunOf): it holds only where it reaches what it expects, and
      // nothing is caught on the way; a refusal is never a pass.
      const r = runOf(D, m.source, ex);
      assert(r.holds && !r.caught && r.outcome === r.expect?.outcome, `${m.id}: its example ${ex.label} ends ${r.outcome ?? 'nowhere'}${r.caught ? ` (caught at ${r.caught.step}, ${r.caught.side})` : ''}, not ${r.expect?.outcome ?? 'what it expects'}`);
    }
  }
});

test('every capability a consumer declares behind a command holds its checks, its fixtures on the kernels\' evaluator and its pin, the command holding before it and ending at its outcome after', () => {
  for (const C of Object.values(D.consumers)) for (const dec of /** @type {any} */ (C).declarations ?? []) {
    const m = /** @type {any} */ (C).makes.find((/** @type {any} */ x) => x.id === dec.command && x.kind === 'command');
    assert(m, `${dec.id}: its command ${dec.command} is not a command the consumer makes`);
    assert(D.needed.includes(dec.id), `${dec.id}: no capability list names it as what the backend must add`);
    assert(dec.source.steps.some((/** @type {any} */ s) => s.name === dec.returns), `${dec.id}: ${dec.returns} is not one of its steps`);
    for (const c of checksOf(D, dec, dec.id)) assert(c.ok, `${dec.id}: its check ${c.id} does not hold: ${JSON.stringify(c.found)}`);
    // Its fixtures are its source's examples, each run through a kernel, holding only where it reaches what it expects.
    dec.source.examples.forEach((/** @type {any} */ f, /** @type {number} */ i) => { const r = fixtureRun(dec, i, D); assert(r.ok, `${dec.id}: fixture ${f.label} ends ${r.selected ?? JSON.stringify(r.caught)}, not as it expects ${JSON.stringify(f.expect)}`); });
    const decs = /** @type {any} */ (C).declarations;
    if (dec.providerOf) {
      // A provider of another's call step: authored first, bound by that declaration into its step.
      const tgt = decs.find((/** @type {any} */ x) => x.id === dec.providerOf.declaration), at = tgt?.source.steps.find((/** @type {any} */ s) => s.name === dec.providerOf.step);
      assert(tgt && tgt.command === dec.command, `${dec.id}: it is the provider of ${dec.providerOf.declaration}, which is not a declaration behind ${dec.command}`);
      assert.equal(at?.provider, dec.id, `${dec.id}: ${dec.providerOf.declaration}'s step ${dec.providerOf.step} does not call it`);
      assert(decs.indexOf(tgt) > decs.indexOf(dec), `${dec.id}: it is authored after ${tgt.id}, which binds it`);
      assert(!dec.run && !dec.bind, `${dec.id}: a provider of a call step has a run or a bind of its own`);
      continue;
    }
    for (const s of dec.source.steps.filter((/** @type {any} */ x) => x.provider && dec.declaration.sej.providers[x.name] === 'catalogue')) {
      const p = decs.find((/** @type {any} */ x) => x.id === s.provider);
      if (p && p.command === dec.command) assert(p.providerOf?.declaration === dec.id && p.providerOf?.step === s.name, `${dec.id}: ${s.provider} is declared, but not as the provider of its step ${s.name}`);
    }
    assert.equal(decs.filter((/** @type {any} */ x) => x.command === dec.command && !x.providerOf).length, 1, `${dec.id}: more than one capability behind its command is the one the command calls`);
    assert.equal(dec.declaration.id, dec.id, `${dec.id}: its declaration is named ${dec.declaration.id}`);
    assert(dec.source.examples.every((/** @type {any} */ e) => e.expect), `${dec.id}: a fixture of its source expects nothing`);
    for (const p of dec.pasted ?? []) assert(dec.source.examples.some((/** @type {any} */ e) => e.label === p), `${dec.id}: it pastes ${p}, which its source keeps no fixture of`);
    assert(dec.source.examples[dec.run.use]?.expect?.outcome, `${dec.id}: the run uses a fixture it does not have, or one that ends at no outcome`);
    // The pin applies to the circuit the command is made from, and the command ends where it should.
    const { circuit } = madeOf(m);
    let E = { circuits: { [m.id]: { ...circuit, _state: 'added' } }, commands: [], roles: [] };
    for (const e of dec.bind.edits) E = apply(E, { verb: 'set', cap: m.id, ...e, value: e.value.replaceAll('{digest}', digestOf(dec)) }, D.engine).estate;
    const pinned = JSON.parse(heldOf(E.circuits[m.id]));
    const held = commandRun(D, circuit, dec, false), done = commandRun(D, pinned, dec, true);
    assert(held.holds && held.at === dec.bind.step, `${dec.id}: before it is declared the command does not hold at ${dec.bind.step} (it holds at ${held.at})`);
    assert(!done.holds && done.selected === dec.run.outcome, `${dec.id}: once declared the command ends at ${done.selected ?? 'no outcome'}, not ${dec.run.outcome}`);
  }
});

test('every beat that builds or updates a circuit carries its SEJ edits: each applies, changes something and is drawn under its work by the shared strip, and what is typed or pasted is its edit', () => {
  const builds = (/** @type {any} */ a) => D.flow.builds.some((/** @type {any} */ v) => Object.entries(v).every(([k, t]) => a[k] === t));
  // Each writing the flow names (data/flow.json writings): its kind, the field it is typed into, and its text as the editor writes it.
  const kindOf = (/** @type {any} */ e) => D.flow.writings.map((/** @type {any} */ w) => w.as).find((/** @type {string} */ k) => e[k]);
  const fields = new Set(D.flow.writings.map((/** @type {any} */ w) => `input:${w.field ?? D.flow.expression.field}`));
  const typed = (/** @type {any} */ e) => textOf(D.flow, { [/** @type {string} */ (kindOf(e))]: e[/** @type {string} */ (kindOf(e))] });
  let carried = 0;
  for (const { scene, beats, after } of scenes) for (const [i, b] of beats.entries()) {
    const at = `${scene.id} beat ${b.id}`;
    assert(!b.do.some(builds) || b.sej, `${at} builds a circuit and carries no edits`);
    if (!b.sej) continue;
    carried += 1;
    const views = stripOfWorld(worldAt(scene, i), worldAt(scene, i + 1), { D: D.engine });
    assert(views.length, `${at} carries edits that change nothing`);
    const html = stripAt(D, scene, i);
    assert.equal([...html.matchAll(/class="strip-item" data-strip="([^"]*)"/g)].map((m) => m[1]).join(), views.map((/** @type {any} */ v) => v.cap).join(), `${at} does not draw the strip its edits make`);
    assert(view(after[b.id], D, html).includes('data-t="strip"'), `${at} does not show its strip under its work`);
    const texts = b.do.filter((/** @type {any} */ a) => fields.has(a.type ?? a.paste)).map((/** @type {any} */ a) => a.text), written = new Set(b.sej.filter(kindOf).map(typed));
    assert.deepEqual(texts.filter((t) => !written.has(t)), [], `${at}: what it types or pastes is not its edits' expressions`);
  }
  assert(carried, 'no beat carries SEJ edits');
});

test('every circuit a beat adds from a template is written first: the beat creates its source, and the circuit the screens hold is what circuitDocOfSej resolves it into; a source read from sfx-api is that circuit\'s operations', () => {
  // A command the platform makes to call its own target (read-declaration and search-catalogue read through sql-database-reader) is created
  // from the scene's source with that target in place of the design's, and from nothing else.
  /** @type {Record<string, (src: any) => any>} */
  const own = {};
  for (const [c, C] of Object.entries(design.consumers)) for (const m of /** @type {any} */ (C).makes.filter((/** @type {any} */ x) => x.kind === 'command')) {
    const p = D.consumers[c]?.makes.find((/** @type {any} */ x) => x.id === m.id);
    if (p?.target && m.target && p.target !== m.target) own[m.id] = (src) => JSON.parse(JSON.stringify(src).replaceAll(`"${m.target}"`, `"${p.target}"`).replaceAll(` ${m.target} `, ` ${p.target} `));
  }
  let added = 0;
  for (const { scene, beats, after } of scenes) {
    for (const [k, src] of Object.entries(scene.sejWorld ?? {})) {
      const c = D.circuits[k];
      if (c) assert.equal(JSON.stringify(/** @type {any} */ (src).steps), JSON.stringify(c.operations.map((/** @type {any} */ o) => ({ name: o.name, provider: o.provider }))), `${scene.id}: its source for ${k} is not that circuit's operations as read`);
    }
    for (const [i, b] of beats.entries()) {
      const was = i ? after[beats[i - 1].id] : startOf(D, scene), now = after[b.id], world = worldAt(scene, i + 1);
      for (const k of Object.keys(now.E.circuits).filter((x) => !was.E.circuits[x] && templateOf(D, now.E.circuits[x]))) {
        added += 1;
        assert(b.sej?.some((/** @type {any} */ e) => e.source === k && e.create), `${scene.id} beat ${b.id} adds ${k} and creates no source for it`);
        assert.equal(heldOf(now.E.circuits[k]), JSON.stringify(circuitDocOfSej((own[k] ?? ((/** @type {any} */ s) => s))(world[k]), drawnAs)), `${scene.id} beat ${b.id} adds a circuit for ${k} other than the one its source creates`);
      }
    }
  }
  assert(added, 'no beat adds a circuit from a template');
});

test('each declare scene: each expression is typed or pasted then resolved, one at a time, the circuit drawn is the one the expressions so far create, and each capability arrives as a provider through its port as bindAsProvider gives it', () => {
  assert.equal(declareScenes.length, 7, 'the design has seven declare scenes');
  for (const { scene, beats, after } of declareScenes) {
    let prev = 0, bound = 0;
    for (const [i, b] of beats.entries()) {
      const s = after[b.id], ed = s.editor?.declare ? s.editor : null, at = `${scene.id} beat ${b.id}`;
      if (!ed) { prev = 0; continue; }
      const dec = declsOf(D).find((d) => d.id === ed.declare), ws = writingsOf(D.flow, dec), k = Math.min(ed.wrote, ws.length);
      assert(ed.wrote - prev <= 1, `${at} resolves ${ed.wrote - prev} expressions at once`);
      assert(!ed.said, `${at} resolves something that is not the next expression`);
      for (const a of b.do) if (String(a.type ?? a.paste ?? '').startsWith('input:expr')) assert.equal(a.text, textOf(D.flow, ws[prev]), `${at} types or pastes text that is not the next expression`);
      assert(ed.wrote === prev || b.do.some((/** @type {any} */ a) => a.type || a.paste), `${at} resolves an expression that was never typed or pasted`);
      prev = ed.wrote;
      if (ed.tab === 'contract' || ed.tab === 'write') {
        const src = worldAt(scene, i + 1)[dec.id];
        if (src) assert.deepEqual(drawnCircuit(view(s, D)), createdBy(src), `${at} draws a circuit the ${k} expressions its edits wrote so far do not create`);
      }
      if (ed.tab === 'bind') {
        const html = view(s, D), expected = bindingsOf(s, D, dec);
        const blocks = [...html.matchAll(/data-fractal="(inner|command)" data-step="([^"]+)" data-provider="([^"]+)" data-slot="([^"]+)" data-platform="([^"]+)" data-port="([^"]+)"[\s\S]*?<figure data-before>([\s\S]*?)<\/figure><figure data-after>([\s\S]*?)<\/figure>/g)];
        assert.equal(blocks.length, expected.length, `${at} draws ${blocks.length} bindings, not the ${expected.length} the capability makes`);
        if (!expected.length) assert(html.includes('data-fractal="ready"'), `${at} shows no capability ready to be bound`);
        const same = (/** @type {string} */ svg, /** @type {any} */ doc) => sorted(drawnParts(svg)) === sorted({ parts: partsOf(doc), wires: wiresOf(doc) });
        expected.forEach((/** @type {any} */ e, /** @type {number} */ n) => {
          const x = blocks[n];
          bound += 1;
          assert.deepEqual(x.slice(1, 7), [e.kind, e.step, e.binding.provider, e.binding.slot, e.binding.platform, e.binding.port], `${at} draws ${x[3]} arriving in ${x[4]} through ${x[6]}, not ${e.binding.provider} in ${e.binding.slot} through ${e.binding.port}`);
          assert(same(x[7], e.before) && same(x[8], e.after), `${at} draws a ${e.kind} circuit that is not bindAsProvider of the circuit before and the capability's`);
          if (e.kind === 'inner') assert.equal(JSON.stringify(e.after), JSON.stringify(bindAsProvider(docOf(D.flow, dec), e.step, docOf(D.flow, declsOf(D).find((d) => d.id === e.provider))).doc), `${at} binds ${e.provider} other than by bindAsProvider`);
        });
      }
    }
    assert(bound, `${scene.id} binds no capability`);
  }
});

test("each declare scene's SEJ ends at each capability's source, bound into its command's call step, and the command's own source is the one its circuit was created from", () => {
  for (const { scene, beats } of declareScenes) {
    const end = worldAt(scene, beats.length), ended = declsOf(D).filter((d) => end[d.id]);
    assert(ended.length, `${scene.id} keeps no capability's source`);
    for (const dec of ended) {
      assert.equal(sorted(end[dec.id]), sorted(dec.source), `${scene.id}: its edits leave ${dec.id} other than its source, ${dec.declaration.sej.source}`);
      if (!dec.bind) continue;
      assert.equal(end[dec.command]?.steps.find((/** @type {any} */ x) => x.name === dec.bind.step)?.provider, dec.id, `${scene.id}: its edits never bind ${dec.id} into ${dec.command}'s ${dec.bind.step} step`);
      const m = Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ x) => x.id === dec.command);
      assert.equal(sorted(end[dec.command]), sorted(madeOf(m).source), `${scene.id}: its edits leave ${dec.command} other than the source its circuit was created from`);
    }
  }
});
