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
import { unknown } from '../../contract-check.js';
import { fitFindings } from '../../sej/js/fit.js';
import { recorder } from '../../../../tools/coverage/evidence.mjs';
import { contracts, holds } from '../js/data.js';
import { resolverOf } from '../js/resolution.js';
import { bundle, checked, hold } from './resolution-design.mjs';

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
  assert.deepEqual(documents.map((/** @type {any} */ d) => d.file).sort(), filesOf(DATA));
  // Each scene's canonical feature, as the file it is: Gherkin, read as text and parsed by the one engine.
  assert.deepEqual([...registry.features].sort(), filesOf(FEATURES));
  for (const file of registry.features) assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8'], file);
  assert.deepEqual([...own].sort(), filesOf('frontend/contracts/').filter((f) => CONTRACT.test(f)));
  assert.ok(registry.contracts.includes('frontend/contracts/component-source.schema.json'), 'the component source a range answers is registered');
  const files = [...documents.map((/** @type {any} */ d) => d.file), ...registry.contracts, ...registry.features];
  assert.equal(new Set(files).size, files.length, 'the registry names a file twice');
  for (const file of [...documents.map((/** @type {any} */ d) => d.file), ...own, 'frontend/contracts/component-source.schema.json']) assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file)?.[0], 'agent/' + file, file);
  // A contract of the shared engine's a document names is the engine's, served where the engine serves it.
  for (const file of registry.contracts.filter((/** @type {string} */ f) => f.startsWith('../'))) {
    assert.match(file, /^\.\.\/sej\/contracts\//);
    assert.equal(CIRCUIT_FILES.get('/circuit/' + file.slice(3))?.[0], file.slice(3), file);
    assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file), undefined, file);
  }
  for (const file of [...own, 'frontend/contracts/component-source.schema.json']) assert.deepEqual(unknown(json(file)), [], file);
  for (const name of ['resolution', 'resolution-view', 'resolution-camera', 'resolution-trials', 'resolution-visual', 'project-files', 'editor']) assert.equal(CIRCUIT_FILES.get(`/circuit/agent/js/${name}.js`)?.[0], `agent/js/${name}.js`, name);
  assert.equal(CIRCUIT_FILES.get('/circuit/sej/js/experience.js')?.[0], 'sej/js/experience.js', 'the engine\'s experience reader');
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

test('every consumer downstream of the experience holds a consumer contract, on a path from a feature\'s input to an outcome', () => {
  const ids = new Set(CS.map((c) => c.id)), scen = new Map(FS.flatMap((F) => F.scenarios.map((/** @type {any} */ x) => [x.id, F.id])));
  assert.equal(ids.size, CS.length, 'every consumer contract is named once');
  for (const side of X.service.sides) for (const b of side.by) assert.ok(CS.some((c) => c.id === b && c.side === side.side), `${b} realizes the service's ${side.side} and holds no consumer contract there`);
  for (const c of CS) assert.ok(X.service.sides.some((/** @type {any} */ x) => x.side === c.side && x.by.includes(c.id)), `${c.id} holds a consumer contract, and no side of the service is realized by it`);
  for (const F of FS) for (const p of F.providers) assert.ok(ids.has(p.id), `${F.id} consumes ${p.id}, which holds no consumer contract`);
  assert.ok(CS.some((c) => c.kind === 'agent'), 'the agents involved hold consumer contracts');
  assert.ok(CS.some((c) => c.kind === 'model'), 'the models involved hold consumer contracts');
  for (const c of CS) for (const x of c.serves) assert.ok(scen.has(x), `${c.id} serves ${x}, which no feature has a scenario for`);
  for (const [x, F] of scen) assert.ok(CS.some((c) => c.serves.includes(x)), `no consumer serves ${F}'s scenario ${x}`);
  // Each feature has its own input and outcome: the flow runs from every feature's input to every feature's outcome.
  const IN = new Set(FS.map((F) => F.input.contract)), OUT = new Set(FS.map((F) => F.outcomeContract));
  const made = new Set(CS.flatMap((c) => c.produces)), used = new Set(CS.flatMap((c) => c.consumes));
  for (const c of CS) for (const k of c.consumes) assert.ok(IN.has(k) || made.has(k), `${c.id} consumes ${k}, which no consumer produces and isn't a feature's input`);
  for (const c of CS) for (const k of c.produces) assert.ok(OUT.has(k) || used.has(k), `${c.id} produces ${k}, which no consumer consumes and isn't a feature's outcome`);
  for (const F of FS) assert.ok(used.has(F.input.contract), `no consumer reads ${F.id}'s input ${F.input.contract}`);
  for (const F of FS) assert.ok(CS.some((c) => c.side === 'micro-frontend' && c.produces.includes(F.outcomeContract)), `${F.id}'s outcome ${F.outcomeContract} reaches no one through the micro frontend`);
  // Every consumer stands on a path from an input to an outcome: reached from an input, and reaching an outcome.
  const walk = (/** @type {Set<string>} */ start, /** @type {'consumes' | 'produces'} */ inn, /** @type {'consumes' | 'produces'} */ out) => {
    const have = new Set(start), on = new Set();
    for (let grew = true; grew;) { grew = false; for (const c of CS) if (!on.has(c.id) && c[inn].some((/** @type {string} */ k) => have.has(k))) { on.add(c.id); c[out].forEach((/** @type {string} */ k) => have.add(k)); grew = true; } }
    return on;
  };
  const down = walk(IN, 'consumes', 'produces'), up = walk(OUT, 'produces', 'consumes');
  for (const c of CS) assert.ok(down.has(c.id) && up.has(c.id), `${c.id} stands on no path from a feature's input to an outcome`);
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
