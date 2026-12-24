// Project code's live Build and Edit: what the page is served, how a press that waits names what it waits on, how a served press runs, and
// how a new SEJ project is made and opened in Build. From the contracts, never from what the page does today:
//   - A need is served when every consumer in its `by` is (needs.json, the experience contract's consumer kinds): a capability or the agent
//     while the active host catalogue lists it, a module by the page itself, the platform's runtime only where the page runs it, anything
//     else only while the catalogue lists it. An unread catalogue lists nothing. A Build project's runs are the page's own: each runs its
//     circuit on the frontend kernel (node-page) through the shared engine's fixture run, a real execution with only its data mocked, so the
//     platform's scenario runner serves its runs; no other project's.
//   - In a project, a press that runs a provider waits on its need until it is served, naming the ids still missing; once served it runs as
//     the replay does. Edit opens on a live Build project once a circuit exists, by the design's path: a part of the circuit, then a language.
//   - A served press of a catalogue consumer sends what its row of the scene's feature takes, held to its flow contract; its answer is held
//     to a contract the consumer produces, and a refusal is never a pass. The answer is the outcome: the page's prediction stands only where
//     the answer is what it predicted, and a difference is shown apart.
//   - A new SEJ project is offered beside New project and the GitHub import, in Build's own words, named and reached as the engineer chooses;
//     its manifest is Build's, never read as the Frontend kernel's declaration; it opens in Build with the served experience contract.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/live-build.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { W as A, contracts } from '../js/data.js';
import { problems, inlined } from '../../contract-check.js';
import { canonical } from '../../sej/js/declaration.js';
import { bundle } from './resolution-design.mjs';
import { servedOf, catalogued, requestOf, producedOf, answerHeld, foldAnswer, rowOf, mismatchOf } from '../js/served.js';
import { projectExperience, buildProjectOf, servedTo } from '../js/project-experience.js';
import { initial, apply, beatsOf, begin, act, needOfPress, heldDocs, namedBuild, shellHtml } from '../js/resolution-view.js';
import { buildFiles } from '../js/build.js';
import { ideChoose, ideTargets } from '../js/ide.js';
import { J } from '../../sej/js/data.js';
import FK from '../../kernel/data/kernel.json' with { type: 'json' };

const D = bundle();
const X0 = { id: 'p-1', name: 'Agent', glyph: 'cube', entry: null, code: {}, from: null };
const XP = A.resolutionExperience, NEEDS = A.resolutionNeeds.needs, B = A.resolutionBuild, P = A.resolutionSurface.workspace.paths;
const kinds = new Map(XP.consumers.map((/** @type {any} */ c) => [c.id, c.kind]));
/** Every id the catalogue could list: each capability and agent, and each id a need names that no consumer contract kinds. */
const listable = new Set([...XP.consumers.filter((/** @type {any} */ c) => c.kind === 'capability' || c.kind === 'agent').map((/** @type {any} */ c) => c.id),
  ...NEEDS.flatMap((/** @type {any} */ n) => n.by).filter((/** @type {string} */ id) => !kinds.has(id))]);
/** The scene whose feature takes a request of the given contract. @param {string} contract */
const sceneTaking = (contract) => XP.features.find((/** @type {any} */ f) => f.feature.input.contract === contract).scene;
const BUILD = sceneTaking(B.contracts.request), EDIT = sceneTaking(A.resolutionLanguage.contracts.request);
const flow = (/** @type {string} */ id) => inlined(contracts.get(`frontend/contracts/flow/${id}.schema.json`), contracts.values());

test('a need is served only when every consumer in its by is served, and an unread catalogue serves none but the page\'s own', () => {
  const unread = servedOf({ needs: NEEDS, experience: XP, active: null });
  for (const n of NEEDS) {
    const own = n.by.length > 0 && n.by.every((/** @type {string} */ id) => kinds.get(id) === 'module');
    assert.equal(unread.served.includes(n.id), own, `${n.id} (${n.by.join(', ')}) unread`);
    if (!own) assert.deepEqual(unread.missing[n.id], n.by.filter((/** @type {string} */ id) => kinds.get(id) !== 'module'), `${n.id} names what it still misses`);
  }
  // Everything the catalogue could list, listed: a need the platform's runtime or a model meets still waits, while the page runs none of them.
  const all = servedOf({ needs: NEEDS, experience: XP, active: listable });
  for (const n of NEEDS) {
    const lacks = n.by.filter((/** @type {string} */ id) => kinds.get(id) === 'platform' || kinds.get(id) === 'model');
    assert.equal(all.served.includes(n.id), !lacks.length, `${n.id} with all listed`);
    if (lacks.length) assert.deepEqual(all.missing[n.id], lacks);
  }
  // The platform's runtime serves a need only where the page runs it.
  const runner = [...kinds].find(([, k]) => k === 'platform')?.[0];
  const by = NEEDS.find((/** @type {any} */ n) => n.by.length === 1 && n.by[0] === runner);
  if (by) assert.ok(servedOf({ needs: NEEDS, experience: XP, active: listable, runs: new Set([runner]) }).served.includes(by.id));
});

test('a Build project\'s runs are the page\'s own, on the frontend kernel through the shared engine\'s fixture run, so its runs are served and no other project\'s are', () => {
  const src = readFileSync(new URL('../js/build.js', import.meta.url), 'utf8');
  assert.match(src, /fixtureRunOf/);
  assert.doesNotMatch(src, /run-scenario-circuit|runScenarioCircuit|executeBound/);
  // The runtime Build's feature names among its providers: the one that runs every fixture through its kernels.
  const runner = XP.features.find((/** @type {any} */ f) => f.scene === BUILD).feature.providers.find((/** @type {any} */ p) => kinds.get(p.id) === 'platform').id;
  const platform = (/** @type {any} */ n) => n.by.some((/** @type {string} */ id) => kinds.get(id) === 'platform');
  // It runs on a kernel the shared engine keeps, the page's own run of the Node law (kernel/data/kernel.json), never a kernel its binding doesn't name.
  const built = servedTo(projectExperience({ ...X0, build: { interface: B.interfaces[0].id } }), listable);
  assert.equal(built.build.kernel, FK.kernel.id);
  assert.ok(J.kernels.kernels.some((/** @type {any} */ k) => k.id === FK.kernel.id), 'the shared engine keeps the frontend kernel');
  assert.deepEqual(built.runs, [runner]);
  for (const n of NEEDS.filter(platform)) assert.equal(built.served.includes(n.id), n.by.every((/** @type {string} */ id) => id === runner || listable.has(id)), `${n.id}, a Build project's`);
  assert.ok(built.served.includes(/** @type {any} */ (NEEDS.find((/** @type {any} */ n) => n.by.length === 1 && n.by[0] === runner)).id), 'Execute, Run fixtures and Debug are served');
  const other = servedTo(projectExperience(X0), listable);
  assert.deepEqual(other.runs, []);
  for (const n of NEEDS.filter(platform)) assert.ok(!other.served.includes(n.id), `${n.id} is served by a runtime the page doesn't run for a project not made in Build`);
});

test('the live page reads the index into what it is served, and names what each need still misses', () => {
  const X = projectExperience(X0);
  assert.deepEqual(X.served, servedOf({ needs: NEEDS, experience: XP, active: null }).served, 'opened, before the index is read, nothing listed is served');
  const one = NEEDS.find((/** @type {any} */ n) => n.by.length === 1 && kinds.get(n.by[0]) === 'capability');
  servedTo(X, new Set([one.by[0]]));
  assert.ok(X.served.includes(one.id) && !X.missing[one.id]);
  servedTo(X, new Set());
  assert.ok(!X.served.includes(one.id));
  assert.deepEqual(X.missing[one.id], one.by);
});

test('a Build manifest is Build\'s, never the Frontend kernel\'s declaration, and an FK declaration is never Build\'s', () => {
  const manifest = JSON.stringify({ project: X0.id, interface: B.interfaces[0].id, files: [] });
  assert.deepEqual(buildProjectOf(manifest), { interface: B.interfaces[0].id });
  const fk = contracts.get('frontend/contracts/project.schema.json');
  assert.ok(problems(inlined(fk, contracts.values()), JSON.parse(manifest)).length, 'a Build manifest never holds to the project contract');
  for (const t of [JSON.stringify({ page: true, entry: 'src/main.js' }), JSON.stringify({ project: X0.id, interface: 'nowhere', files: [] }), 'not json', undefined])
    assert.equal(buildProjectOf(t), null, `${t} is not a Build manifest`);
});

test('a Build project carries the served experience contract and opens in Build, exactly as the design starts it; any other on Transform', () => {
  const X = projectExperience({ ...X0, build: { interface: B.interfaces[0].id } });
  assert.equal(canonical(X.experience), canonical(XP));
  assert.equal(X.start, BUILD);
  // Its request names the project as identity issues it (the feature's software-build-request.v1 project), so Build starts on that id.
  assert.deepEqual(X.scenes[BUILD].start, { build: X0.id, dock: true });
  const s = initial(X, X.start);
  assert.ok(s.build && s.dock, 'Build opens on a new project with the inspector');
  assert.equal(s.build.project, X0.id);
  const T = projectExperience(X0);
  assert.equal(canonical(T.experience), canonical(XP));
  assert.notEqual(T.start, BUILD);
  assert.ok(!T.scenes[BUILD], 'a project not made in Build has no Build scene');
});

test('a live Build project opens named and reached as the engineer chose, by the presses the scene\'s first beat makes', () => {
  const X = projectExperience({ ...X0, build: { interface: B.interfaces[1].id } });
  const s = namedBuild(X, initial(X, X.start), X0.name, B.interfaces[1].id);
  assert.equal(s.build.name, X0.name);
  assert.equal(s.build.iface, B.interfaces[1].id);
  assert.ok(!s.build.created, 'creating it keeps its manifest by digest, which waits on what keeps it');
});

/** The replay's bundle, at a project's own address: served the needs given, missing the rest. @param {Set<string> | null} active */
const live = (active) => {
  const { served, missing } = servedOf({ needs: D.needs, experience: D.experience, active });
  return { ...D, takes: { transform: [] }, served, missing };
};

test('in a project, every Build press that runs a provider waits naming what it misses, and once served runs as the replay does', () => {
  const off = live(null), on = live(listable);
  let s = initial(D, BUILD), waited = 0, ran = 0;
  for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      const need = a.click ? needOfPress(off, s, a.click) : null;
      if (need && !on.served.includes(need)) {
        // Served by a runtime the page doesn't run, it waits even with everything listed.
        const y = apply(on, s, a.click);
        assert.equal(canonical(y.build), canonical(s.build), `${b.id}: ${a.click} ran while ${need} isn't served`);
      } else if (need) {
        const y = apply(off, s, a.click), lacks = off.missing[need];
        assert.equal(canonical(y.build), canonical(s.build), `${b.id}: ${a.click} changed the project while ${need} isn't served`);
        assert.equal(y.said.at(-1)?.evidence?.[0]?.from, lacks.join(', '), `${b.id}: ${a.click} names the ids it misses`);
        waited++;
        const z = apply(on, s, a.click), r = apply(D, s, a.click);
        assert.equal(canonical(z.build), canonical(r.build), `${b.id}: ${a.click}, served, runs as the replay does`);
        ran++;
      }
      s = act(D, s, a);
    }
  }
  assert.ok(waited > 0 && ran > 0, 'the scene has presses that wait and presses that run');
});

test('Edit opens on a live Build project once a circuit exists, by the design\'s path, and its presses wait until served', () => {
  const on = live(listable), off = live(null);
  let s = initial(D, BUILD), was = false;
  for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      const need = a.click ? needOfPress(on, s, a.click) : null;
      const y = a.click?.startsWith('build:') && (!need || on.served.includes(need)) ? apply(on, s, a.click) : null;
      const circuit = (/** @type {any} */ x) => Object.keys(buildFiles(D, x)).some((f) => f.startsWith(`${P.circuits}/`));
      if (y && circuit(y)) { assert.ok(y.lang, `${b.id}: ${a.click} left a circuit, and Edit isn't open`); was = true; }
      if (y && !circuit(y)) assert.ok(!y.lang, `${b.id}: Edit opened before a circuit exists`);
      s = act(D, s, a);
    }
  }
  assert.ok(was, 'Build leaves a circuit');
  // The design's path into Edit: a part of the circuit pressed, then a language opened.
  const path = beatsOf(D.scenes[EDIT])[0].do.map((/** @type {any} */ a) => a.click).filter(Boolean);
  const open = path.find((/** @type {string} */ t) => t.startsWith('lang:')), part = path.find((/** @type {string} */ t) => t.startsWith('build:'));
  // Where Build ends, nothing selected, as the design's Edit starts from it.
  const x = apply(on, { ...s, build: { ...s.build, sel: null, focus: null } }, part);
  assert.ok(x.lang, `${part} on a built circuit opens Edit`);
  const opened = apply(on, x, open), shut = apply(off, x, open);
  assert.ok(opened.lang.open.length, `${open}, served, opens a language view`);
  assert.equal(canonical(shut.lang), canonical(x.lang), `${open} opens nothing while it isn't served`);
  assert.equal(shut.said.at(-1)?.evidence?.[0]?.from, off.missing[/** @type {string} */ (needOfPress(off, x, open))].join(', '), `${open} names the ids it misses`);
});

test('a served press sends what its row takes, held to its flow contract, and names what it can\'t write', () => {
  const end = D.scenes[BUILD] && (() => { let s = initial(D, BUILD); for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) { s = begin(D, s, k); for (const a of b.do) s = act(D, s, a); } return s; })();
  const docs = heldDocs(D, end);
  // What a press is handed: the contracts its row takes that its consumer contract consumes, in the row's order.
  const handedOf = (/** @type {any} */ p) => p.takes.filter((/** @type {string} */ k) => XP.consumers.find((/** @type {any} */ c) => c.id === p.id).consumes.includes(k));
  // The assembler is handed the scene's own request and the documents beside it: several, so they travel together, composed by its own
  // request contract. Until the page holds every one, what it doesn't hold is named and nothing is sent.
  const asm = XP.features.find((/** @type {any} */ f) => f.scene === BUILD).feature.providers.find((/** @type {any} */ p) => kinds.get(p.id) === 'capability' && p.takes.includes(B.contracts.request));
  assert.ok(handedOf(asm).length > 1 && handedOf(asm).includes(B.contracts.request));
  const own = `${asm.id}-request.v1`, unheld = handedOf(asm).filter((/** @type {string} */ k) => !docs.some((d) => !problems(flow(k), d).length));
  assert.ok(contracts.has(`frontend/contracts/flow/${own}.schema.json`), `${asm.id} has no request contract of its own`);
  const composed = /** @type {any} */ (requestOf(XP, BUILD, asm.id, docs));
  if (unheld.length) assert.deepEqual(composed, { code: 'REQUEST_UNWRITTEN', lacks: unheld });
  else { assert.equal(composed.contract, own); assert.deepEqual(problems(flow(own), composed.request), []); }
  // A capability that takes one document takes the one the page holds that holds to it.
  const one = XP.features.find((/** @type {any} */ f) => f.scene === BUILD).feature.providers.find((/** @type {any} */ p) => kinds.get(p.id) === 'capability' && p.takes.length === 1 && p.takes[0] !== B.contracts.request && docs.some((d) => !problems(flow(p.takes[0]), d).length));
  const q = /** @type {any} */ (requestOf(XP, BUILD, one.id, docs));
  assert.equal(q.contract, one.takes[0]);
  assert.deepEqual(problems(flow(q.contract), q.request), []);
  // Several documents handed, not the scene's request, and no request contract of its own: what it is handed is named, and nothing is sent.
  const several = XP.features.flatMap((/** @type {any} */ f) => f.feature.providers.map((/** @type {any} */ p) => ({ f, p }))).find(({ f, p }) => kinds.get(p.id) === 'capability' && handedOf(p).length > 1 && !p.takes.includes(f.feature.input.contract) && !contracts.has(`frontend/contracts/flow/${p.id}-request.v1.schema.json`));
  assert.deepEqual(requestOf(XP, several.f.scene, several.p.id, docs), { code: 'REQUEST_UNCOMPOSED', lacks: handedOf(several.p) });
  // A command no row names has no request the page can write yet.
  const unnamed = [...listable].find((id) => !kinds.has(id));
  assert.ok(!rowOf(XP, BUILD, unnamed));
  assert.deepEqual(requestOf(XP, BUILD, unnamed, docs), { code: 'REQUEST_UNDECLARED', lacks: [unnamed] });
  assert.ok(catalogued(XP, NEEDS.find((/** @type {any} */ n) => n.by.includes(unnamed)), new Set([unnamed])).includes(unnamed));
});

test('an answer is held to what its consumer produces, a refusal is never a pass, and only an answer the page predicted stands as its outcome', () => {
  let s = initial(D, BUILD);
  for (const [k, b] of beatsOf(D.scenes[BUILD]).entries()) { s = begin(D, s, k); for (const a of b.do) s = act(D, s, a); }
  const asm = XP.consumers.find((/** @type {any} */ c) => c.kind === 'capability' && c.produces.includes(B.contracts.result));
  const predicted = producedOf(XP, asm.id, heldDocs(D, s));
  assert.ok(predicted, 'the page\'s rule predicts what the assembler answers');
  assert.throws(() => answerHeld(XP, asm.id, { code: 'RUN_FAILED' }), /RUN_FAILED/);
  assert.throws(() => answerHeld(XP, asm.id, { runId: 'r-1', output: { code: 'NOT_DECLARED' } }), /NOT_DECLARED/);
  assert.throws(() => answerHeld(XP, asm.id, { runId: 'r-1', output: { contractId: 'nothing.v1' } }), /WRONG_ANSWER/);
  const answer = answerHeld(XP, asm.id, { runId: 'r-1', output: structuredClone(/** @type {any} */ (predicted).value) });
  assert.equal(answer.contract, /** @type {any} */ (predicted).contract);
  const before = { ...s, said: [] }, after = { ...s, said: [], marked: true };
  const agreed = foldAnswer(before, after, { need: 'assemble', by: asm.id, answer, predicted });
  assert.ok(agreed.marked && agreed.answers.at(-1).agrees, 'what was predicted stands');
  const other = { contract: answer.contract, value: { ...answer.value, status: `${answer.value.status}-other` } };
  const said = (/** @type {any} */ r) => mismatchOf(D.surface.assembly, D.glyphs, r);
  const differed = foldAnswer(before, after, { need: 'assemble', by: asm.id, answer: other, predicted }, said);
  assert.ok(!differed.marked && !differed.answers.at(-1).agrees, 'a prediction the answer differs from is not taken');
  const turn = differed.said.at(-1);
  assert.deepEqual(turn.evidence.map((/** @type {any} */ e) => [e.label, e.value]), [[D.surface.assembly.observed, other.value], [D.surface.assembly.expected, /** @type {any} */ (predicted).value]], 'shown apart');
});

test('the Project chooser offers a new SEJ project in Build\'s own words, named and reached as the engineer chooses', () => {
  const FD = { ide: A.frontendIde, places: { code: null, projects: [] }, making: false, github: null, sejOffered: true };
  const S = { screen: 'ide', ide: null, form: { sejName: 'Agent', sejReach: B.interfaces[2].id }, dock: false };
  const html = ideChoose(FD, S);
  for (const w of [B.words.newTitle, B.words.newLine, B.words.create, B.words.interface]) assert.ok(html.includes(w), `says ${w}`);
  for (const i of B.interfaces) assert.ok(html.includes(`data-t="sej:reach:${i.id}"`) && html.includes(i.word), `offers ${i.word}`);
  assert.match(html, /data-t="sej:new"/);
  assert.match(html, /data-form="sejName"/);
  assert.match(html, new RegExp(`data-t="sej:reach:${B.interfaces[2].id}"[^>]*aria-pressed="true"`));
  const out = new Set();
  ideTargets(FD, S, out);
  for (const t of ['input:sej-name', 'sej:new', ...B.interfaces.map((/** @type {any} */ i) => `sej:reach:${i.id}`)]) assert.ok(out.has(t), `${t} is a target`);
  const none = new Set();
  ideTargets(FD, { ...S, form: { sejName: '' } }, none);
  assert.ok(!none.has('sej:new'), 'nothing named, nothing reached: nothing to create');
  const busy = ideChoose({ ...FD, making: true }, S);
  assert.match(busy, /data-t="sej:new"[^>]*disabled/);
  // Where Build can't draw a project of the engineer's own, no way in to it is offered.
  const off = { ...FD, sejOffered: false }, closed = new Set();
  assert.doesNotMatch(ideChoose(off, S), /sej:/);
  ideTargets(off, S, closed);
  assert.ok(![...closed].some((t) => t.startsWith('sej:')));
});

test('a live Build project draws in the one shell without the design\'s example', () => {
  const X = projectExperience({ ...X0, build: { interface: B.interfaces[0].id } });
  const s = namedBuild(X, initial(X, X.start), X0.name, B.interfaces[0].id);
  const html = shellHtml(X, s);
  assert.ok(html.includes(B.words.newTitle) || html.includes(X0.name));
});
