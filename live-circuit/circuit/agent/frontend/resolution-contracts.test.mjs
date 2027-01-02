// Repository transformation's Test 1 (and the fit half of Test 5). Every file Project code takes from the design is registered once and
// served from the shared asset list, each scene's canonical feature as text, and no kept evidence is served. Every served document holds
// its contract, and the kept evidence holds the design's contracts and the shared engine's (every SEJ source, edit and feature spec, and the
// experience contract). Every scenarios document and resolution record the resolution writes holds its contract. Every consumer downstream
// of the experience holds the consumer contract, and the flow runs from every feature's input to an outcome; no feature names an identity
// of the example project. Every box the stylesheets fix holds its words, and every panel is sized by its handle.
// With SFX_COVERAGE=scenario-resolution it writes each adopted contract held into the coverage evidence.
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { inlined, problems, unknown } from '../../contract-check.js';
import { iconNames } from '../../console-data.js';
import { fitFindings } from '../../sej/js/fit.js';
import { recorder } from '../../../../tools/coverage/evidence.mjs';
import { contracts, holds } from '../js/data.js';
import { resolverOf } from '../js/resolution.js';
import { buildProject } from '../js/build.js';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, pressesOf } from '../js/resolution-view.js';
import { bundle, checked, hold, inputs } from './resolution-design.mjs';

const AGENT = new URL('../', import.meta.url);
const read = (/** @type {string} */ file) => readFileSync(new URL(file, AGENT), 'utf8');
const json = (/** @type {string} */ file) => JSON.parse(read(file));
const registry = json('registry.json');
const DATA = 'frontend/data/resolution/', FEATURES = DATA + 'features/', CONTRACT = /^frontend\/contracts\/resolution-[a-z-]+\.schema\.json$/;
const documents = registry.documents.filter((/** @type {any} */ d) => d.file.startsWith(DATA));
const own = registry.contracts.filter((/** @type {string} */ f) => CONTRACT.test(f));
const D = bundle();
const R = resolverOf(D);

test('Project code uses the resolver and page kernels pinned by the two experiences', () => {
  const resolver = json('../../../docs/coverage/scenario-resolution.json').kernels;
  const frontend = json('../../../docs/coverage/frontend-kernel.json').kernels;
  const { kernel, provider } = D.ruleset.scenario;
  assert.equal(D.ruleset.kernel, resolver.run);
  assert.equal(resolver.digest, frontend.digest);
  assert.equal(resolver.profiles[provider], kernel);
  assert.equal(frontend.profiles[provider], kernel);
  assert.equal(D.cm.kernels.profiles[provider].kernel, kernel);
  const shared = D.cm.kernels.kernels.find(k => k.id === kernel);
  assert.equal(shared.runtime, resolver.kernels.find(k => k.id === kernel).runtime);
  assert.equal(shared.runtime, frontend.kernels.find(k => k.id === kernel).runtime);
  assert.equal(shared.language, D.ruleset.kernel);
});
const X = D.experience, FS = /** @type {any[]} */ (X.features).map((f) => f.feature), CS = /** @type {any[]} */ (X.consumers);

/** The files of a folder of Project code's, without its folders. @param {string} dir */
const filesOf = (dir) => readdirSync(new URL(dir, AGENT), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => dir + e.name).sort();

test('Project code serves each resolution document, feature, contract and module once, and keeps the design evidence and its qualification out', () => {
  // Every document of the folder, every language profile Edit writes a circuit in (languages/), and what a project in each language is
  // started from and bound by (native/templates/, native/bindings/), each once.
  assert.deepEqual(documents.map((/** @type {any} */ d) => d.file).sort(), ['', 'languages/', 'native/templates/', 'native/bindings/'].flatMap((d) => filesOf(DATA + d)).sort());
  // Each scene's canonical feature, as the file it is: Gherkin, read as text and parsed by the one engine.
  assert.deepEqual([...registry.features].sort(), filesOf(FEATURES));
  for (const file of registry.features) assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8'], file);
  assert.deepEqual([...own].sort(), filesOf('frontend/contracts/').filter((f) => CONTRACT.test(f)));
  // The component source a range answers is a flow contract, held with the rest by resolution-flow.test.mjs.
  assert.ok(registry.contracts.includes('frontend/contracts/flow/component-source.v1.schema.json'), 'the component source a range answers is registered');
  const files = [...documents.map((/** @type {any} */ d) => d.file), ...registry.contracts, ...registry.features];
  assert.equal(new Set(files).size, files.length, 'the registry names a file twice');
  for (const file of [...documents.map((/** @type {any} */ d) => d.file), ...own]) assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file)?.[0], 'agent/' + file, file);
  // A contract of the shared engine's a document names is the engine's, served where the engine serves it.
  for (const file of registry.contracts.filter((/** @type {string} */ f) => f.startsWith('../'))) {
    assert.match(file, /^\.\.\/sej\/contracts\//);
    assert.equal(CIRCUIT_FILES.get('/circuit/' + file.slice(3))?.[0], file.slice(3), file);
    assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file), undefined, file);
  }
  for (const file of own) assert.deepEqual(unknown(json(file)), [], file);
  for (const name of ['resolution', 'resolution-view', 'resolution-camera', 'resolution-trials', 'project-files', 'editor', 'language', 'prove', 'native', 'native-walk', 'native-draw']) assert.equal(CIRCUIT_FILES.get(`/circuit/agent/js/${name}.js`)?.[0], `agent/js/${name}.js`, name);
  assert.equal(CIRCUIT_FILES.get('/circuit/sej/js/experience.js')?.[0], 'sej/js/experience.js', 'the engine\'s experience reader');
  assert.equal(CIRCUIT_FILES.get('/circuit/sej/js/visual.js')?.[0], 'sej/js/visual.js', 'the engine\'s step evidence');
  for (const [file] of CIRCUIT_FILES.values()) {
    assert.doesNotMatch(file, /(?:resolution-design\.mjs|resolution(?:-[a-z]+)?\.test\.mjs|resolution\.json\.gz)$/, file);
    assert.doesNotMatch(file, /^(?:\.\.\/)*docs\//, file);
  }
});

test('every served resolution document holds the contract its $schema names', () => {
  for (const d of documents) assert.deepEqual(holds(contracts, d.file, json(d.file)), [], d.file);
});

test('the kept evidence and every scenarios document and resolution record the resolution writes hold the adopted contracts', () => {
  // Every revision resolved with every declaration in scope and every binding supplied: the documents the page keeps as project edits.
  const members = D.assembly.members, scope = D.obligations.obligations.map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ id) => !members.includes(id));
  for (const r of D.project.revisions) {
    const s = { rev: r.id, observed: [r.id], resolved: [r.id], inScope: scope, members, supplied: D.obligations.supplied.map((/** @type {any} */ x) => x.id), accepted: {} };
    hold('document', R.document(s), `revision ${r.id}'s scenarios document`);
    hold('resolution', R.record(s), `revision ${r.id}'s resolution record`);
  }
  for (const c of CS) hold('consumer-contract', c, `the experience contract's consumer ${c.id}`);
  const map = JSON.parse(readFileSync(new URL('../../../../docs/coverage/scenario-resolution.json', import.meta.url), 'utf8'));
  const rec = process.env.SFX_COVERAGE === 'scenario-resolution' && recorder({ id: 'contracts', tool: 'live-circuit/circuit/agent/frontend/resolution-contracts.test.mjs', client: 'node' });
  assert.ok(map.adopted.contracts.length > 0);
  for (const { design, name } of map.adopted.contracts) {
    const file = `frontend/contracts/resolution-${name}.schema.json`;
    assert.ok(own.includes(file), `${file} is not registered`);
    assert.ok(/** @type {number} */ (checked.get(name)) > 0, `no document held ${name}`);
    if (rec) rec.contract(`${design}/${name}`, { file: 'live-circuit/circuit/agent/' + file, held: true, documents: checked.get(name) });
  }
  for (const shared of ['sej-source', 'sej-edit', 'feature-spec', 'glyphs', 'experience-contract', 'consumer-contract']) assert.ok(/** @type {number} */ (checked.get(shared)) > 0, `no document held the shared ${shared}`);
  assert.ok(Object.keys(D.scenes).length > 0);
});

/** A scene played to its end, each target pressed or typed as its beat names it, one the screen does not draw passed over (the scene replay,
 * resolution.test.mjs, names it). @param {string} id */
function played(id) {
  let s = initial(D, id);
  for (const [k, b] of beatsOf(D.scenes[id]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) {
      if (a.drag || a.key) { for (const p of pressesOf(D, s, a)) s = apply(D, s, p); continue; }
      const t = a.click ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      if (targets(D, s).has(t)) s = a.click ? apply(D, s, a.click) : typeIn(s, a.type, typedOf(D, s, a), D);
    }
  }
  return s;
}

test('every build-project document holds the adopted build-project contract: each project kept, and the one Build writes for a live project', () => {
  const contract = inlined(json('frontend/contracts/resolution-build-project.schema.json'), contracts.values());
  const kept = Object.keys(inputs).filter((f) => /^data\/projects\/[^/]+\.json$/.test(f));
  assert.ok(kept.length >= 2, 'the proof keeps its backend and its frontend as projects');
  for (const f of kept) assert.deepEqual(problems(contract, JSON.parse(inputs[f])), [], f);
  assert.ok(/** @type {number} */ (checked.get('build-project')) >= kept.length, 'the bundle holds no kept project');
  // What Build keeps for a live project (build.js buildProject) at the end of every scene that builds one: the same contract, not loosened.
  const scenes = Object.keys(D.scenes).filter((id) => D.scenes[id].from?.build || beatsOf(D.scenes[id]).some((b) => b.do.some((/** @type {any} */ a) => /^(build|prove):/.test(a.click ?? ''))));
  assert.ok(scenes.length > 0, 'no scene builds a project');
  /** @type {string[]} */ const found = [];
  for (const id of scenes) { const s = played(id); if (s.build?.created) found.push(...problems(contract, buildProject(D, s)).map((p) => `${id} (${s.build.project ?? 'no project'}): ${p}`)); }
  assert.deepEqual(found, []);
});

test('Prove draws every glyph by its role from the console\'s sprite, and names none of its example as a literal', () => {
  const sprite = new Set(iconNames);
  assert.deepEqual(Object.values(D.prove.glyphs).filter((g) => !sprite.has(/** @type {string} */ (g))), [], 'a glyph of the proof the console\'s sprite does not have');
  assert.deepEqual(Object.values(D.windows.glyphs ?? {}).filter((g) => typeof g === 'string' && !sprite.has(g)), [], 'a window glyph the console\'s sprite does not have');
  // The proof's example (its projects, their capabilities, outcomes, scenarios, providers and ports, the cases the plan admits and the
  // verdict it reached), read from the data and never written in the modules that prove any software: the design check's rule.
  const ids = new Set(/** @type {string[]} */ ([
    ...Object.values(D.projects).flatMap((/** @type {any} */ P) => [P.project, P.name,
      ...P.features.flatMap((/** @type {any} */ f) => [f.spec.id, f.spec.input.contract, f.spec.outcomeContract, ...f.spec.outcomes.map((/** @type {any} */ o) => o.id), ...f.spec.scenarios.map((/** @type {any} */ x) => x.id), ...f.spec.providers.map((/** @type {any} */ x) => x.id)]),
      ...P.stages.flatMap((/** @type {any} */ st) => st.kept).filter((/** @type {any} */ e) => e.example).map((/** @type {any} */ e) => e.example.label), ...P.implementations.map((/** @type {any} */ x) => x.port)]),
    ...D.prove.plan.admission.map((/** @type {any} */ a) => a.label), D.prove.proof.verdict,
  ]).filter((v) => typeof v === 'string' && v.length >= 2));
  /** @type {string[]} */ const found = [];
  for (const f of ['js/prove.js', 'js/language.js', 'js/resolution-view.js', 'js/editor.js']) {
    read(f).split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"|`([^`\\$]{2,80})`/g)) { const v = m[1] ?? m[2] ?? m[3]; if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`); }
    });
  }
  assert.deepEqual(found, []);
});

test('every consumer downstream of the experience holds a consumer contract, on a path from its scene\'s input to its outcome', () => {
  const ids = new Set(CS.map((c) => c.id)), scen = new Map(FS.flatMap((F) => F.scenarios.map((/** @type {any} */ x) => [x.id, F.id])));
  assert.equal(ids.size, CS.length, 'every consumer contract is named once');
  for (const side of X.service.sides) for (const b of side.by) assert.ok(CS.some((c) => c.id === b && c.side === side.side), `${b} realizes the service's ${side.side} and holds no consumer contract there`);
  for (const c of CS) assert.ok(X.service.sides.some((/** @type {any} */ x) => x.side === c.side && x.by.includes(c.id)), `${c.id} holds a consumer contract, and no side of the service is realized by it`);
  for (const F of FS) for (const p of F.providers) assert.ok(ids.has(p.id), `${F.id} consumes ${p.id}, which holds no consumer contract`);
  assert.ok(CS.some((c) => c.kind === 'agent'), 'the agents involved hold consumer contracts');
  assert.ok(CS.some((c) => c.kind === 'model'), 'the models involved hold consumer contracts');
  for (const c of CS) for (const x of c.serves) assert.ok(scen.has(x), `${c.id} serves ${x}, which no feature has a scenario for`);
  for (const [x, F] of scen) assert.ok(CS.some((c) => c.serves.includes(x)), `no consumer serves ${F}'s scenario ${x}`);
  // A consumer serves exactly the scenarios whose captions name it, and a feature's providers are exactly the ones its captions name, each
  // of its consumer's kind.
  for (const c of CS) for (const x of c.serves) assert.ok(FS.some((F) => F.scenarios.some((/** @type {any} */ sc) => sc.id === x && sc.providers.includes(c.id))), `${c.id} serves ${x}, whose caption doesn't name it`);
  for (const F of FS) {
    const tagged = new Set(F.scenarios.flatMap((/** @type {any} */ x) => x.providers)), table = F.providers.map((/** @type {any} */ p) => p.id);
    assert.deepEqual([...tagged].sort(), [...table].sort(), `${F.id}'s provider table is not the providers its captions name`);
    for (const p of F.providers) assert.equal(p.kind, CS.find((c) => c.id === p.id)?.kind, `${F.id} names ${p.id} a ${p.kind}, and its consumer contract says otherwise`);
  }
  // Each feature has its own input and outcome. Every contract consumed is an input or produced, and every contract produced is consumed
  // or is an outcome.
  const IN = new Set(FS.map((F) => F.input.contract)), OUT = new Set(FS.map((F) => F.outcomeContract));
  assert.ok(IN.size === FS.length && OUT.size === FS.length, 'every feature has an input contract and an outcome contract of its own');
  const made = new Set(CS.flatMap((c) => c.produces)), used = new Set(CS.flatMap((c) => c.consumes));
  for (const c of CS) for (const k of c.consumes) assert.ok(IN.has(k) || made.has(k), `${c.id} consumes ${k}, which no consumer produces and isn't a feature's input`);
  for (const c of CS) for (const k of c.produces) assert.ok(OUT.has(k) || used.has(k), `${c.id} produces ${k}, which no consumer consumes and isn't a feature's outcome`);
  // Within its scene a provider fires on any one contract that is the scene's input or produced in the scene, and reads the rest by
  // identity and digest. Producing the input starts the path and consuming or producing the outcome ends it, and every provider of the
  // scene stands on one. The outcome has one producer, the consumer that decides it, and reaches the engineer through a micro frontend
  // serving the scene.
  for (const F of FS) {
    const mine = new Set(F.scenarios.map((/** @type {any} */ x) => x.id)), S = CS.filter((c) => c.serves.some((/** @type {string} */ x) => mine.has(x)));
    const down = new Set(S.filter((c) => c.produces.includes(F.input.contract)).map((c) => c.id)), have = new Set([F.input.contract]);
    for (let grew = true; grew;) { grew = false; for (const c of S) if (!down.has(c.id) && c.consumes.some((/** @type {string} */ k) => have.has(k))) { down.add(c.id); c.produces.forEach((/** @type {string} */ k) => have.add(k)); grew = true; } }
    const up = new Set(S.filter((c) => c.consumes.includes(F.outcomeContract) || c.produces.includes(F.outcomeContract)).map((c) => c.id)), need = new Set([F.outcomeContract]);
    for (const c of S) if (up.has(c.id)) c.consumes.forEach((/** @type {string} */ k) => need.add(k));
    for (let grew = true; grew;) { grew = false; for (const c of S) if (!up.has(c.id) && c.produces.some((/** @type {string} */ k) => need.has(k))) { up.add(c.id); c.consumes.forEach((/** @type {string} */ k) => need.add(k)); grew = true; } }
    for (const c of S) assert.ok(down.has(c.id) && up.has(c.id), `${F.id}: ${c.id} stands on no path from ${F.input.contract} to ${F.outcomeContract}`);
    assert.ok(S.some((c) => c.side === 'micro-frontend' && (c.consumes.includes(F.outcomeContract) || c.produces.includes(F.outcomeContract))), `${F.id}'s outcome ${F.outcomeContract} reaches the engineer through no micro frontend serving its scene`);
    assert.equal(CS.filter((c) => c.produces.includes(F.outcomeContract)).length, 1, `${F.id}'s outcome ${F.outcomeContract} has more or fewer than one producer`);
  }
});

test('each feature speaks for the service\'s engineer without the example project, and every provider serves its scenario and meets a need', () => {
  // The engineering contract survives replacing the example repository: its identities belong to the scenes and fixtures, never the Gherkin.
  const normal = (/** @type {string} */ value) => ' ' + value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const examples = new Set([
    D.project.name, ...D.project.from.files.map((/** @type {any} */ file) => file.path),
    ...R.reading(D.project.revisions[0].id).triggers.map((/** @type {any} */ t) => t.action),
    ...D.obligations.obligations.flatMap((/** @type {any} */ o) => [o.id, o.title, o.intent.scenario]),
    ...D.obligations.cases.map((/** @type {any} */ c) => c.label),
  ].filter(Boolean));
  assert.ok(examples.size > 0);
  const roles = new Map(CS.map((c) => [c.id, c.serves]));
  assert.equal(registry.features.length, FS.length, 'every scene has a feature file of its own');
  for (const { scene, feature } of X.features) {
    const file = registry.features.find((/** @type {string} */ f) => f.endsWith(`/${D.featureFiles[scene]}.feature`));
    assert.ok(file, `${scene}'s feature ${D.featureFiles[scene]} is not served`);
    const text = normal(read(file));
    for (const name of examples) assert.ok(!text.includes(normal(name)), `${feature.id}: move the project example "${name}" into the scene or fixture`);
    for (const sc of feature.scenarios) for (const p of sc.providers) assert.ok(roles.get(p)?.includes(sc.id), `${feature.id} / ${sc.id}: ${p} must serve the scenario in its consumer contract`);
  }
  for (const F of FS) assert.equal(F.story.as.toLowerCase(), X.service.consumer.toLowerCase(), `${F.id}'s story is for ${F.story.as}, and the service is for ${X.service.consumer}`);
  const met = new Set(D.needs.flatMap((/** @type {any} */ x) => x.by));
  for (const side of X.service.sides) for (const b of side.by) assert.ok(met.has(b), `the service's ${side.side} is realized by ${b}, which no need is met by`);
  for (const F of FS) for (const p of F.providers) assert.ok(met.has(p.id), `${F.id} consumes ${p.id}, which no need is met by`);
});

/** The design's sheet as frontend.css carries it, between the section's own two comments. */
function carried() {
  const css = read('frontend.css'), from = css.indexOf('/* Deterministic scenario resolution'), to = css.indexOf('/* End of deterministic scenario resolution');
  assert.ok(from >= 0 && to > from, 'frontend.css carries no section for the design\'s sheet');
  return css.slice(from, to);
}

test('the shared and resolution box rules hold with every panel sized by its handle, every rule under the board\'s surface', () => {
  const shared = JSON.parse(read('../sej/data/fit.json')), mine = json(DATA + 'fit.json'), section = carried();
  const sheets = [...['../workbench.css', '../sej/sej.css'].map((name) => ({ name, text: read(name) })), { name: 'frontend.css', text: section }];
  const variables = [...Object.values(JSON.parse(read('../workbench/data/look.json')).panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  assert.deepEqual(fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...mine.boxes] }, { variables }), []);
  // The section is one @scope of the board's surface, and nothing but its animation stands outside it.
  const bare = section.replace(/\/\*[\s\S]*?\*\//g, '').trim(), open = '@scope (.sr-surface) {';
  assert.ok(bare.startsWith(open), 'the section opens on the board\'s surface');
  let depth = 0, end = -1;
  for (let i = open.length - 1; i < bare.length; i += 1) { if (bare[i] === '{') depth += 1; else if (bare[i] === '}' && --depth === 0) { end = i; break; } }
  const inside = bare.slice(open.length, end), outside = bare.slice(end + 1).trim();
  for (const rule of outside.split(/\n(?=\S)/).filter(Boolean)) assert.match(rule, /^@keyframes sr-[a-z-]+ \{/, `${rule.slice(0, 60)} stands outside the board's surface`);
  // A box the design's sheet styles is carried under the surface, and one it leaves to its panel's handle is not styled here either.
  const design = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/coverage/design/styles.json.gz', import.meta.url))).toString('utf8'))
    .files['sidefx-deterministic-scenario-resolution/styles/sidefx-deterministic-scenario-resolution.css'].text.replace(/\/\*[\s\S]*?\*\//g, '');
  const styles = (/** @type {string} */ css, /** @type {string} */ box) => new RegExp(`${box.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(css);
  for (const b of mine.boxes) assert.equal(styles(inside, b.box), styles(design, b.box), `${b.box} is ${styles(design, b.box) ? 'not carried' : 'styled'} under the board's surface`);
});
