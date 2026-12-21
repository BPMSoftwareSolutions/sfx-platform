// Deterministic scenario resolution's Test 1 (and the fit half of Test 5): every file Project code takes from the design registered once and
// served from the shared asset list, no kept evidence served; every served document held to its contract; the kept evidence held to the
// design's contracts and to the shared engine's (every SEJ source, edit and feature spec); every scenarios document and resolution record
// the resolution writes held to its contract; and every box the stylesheets fix held to its words, every panel sized by its handle.
// With SFX_COVERAGE=scenario-resolution it writes each adopted contract held into the coverage evidence.
import { readFileSync, readdirSync } from 'node:fs';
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
const DATA = 'frontend/data/resolution/', CONTRACT = /^frontend\/contracts\/resolution-[a-z-]+\.schema\.json$/;
const documents = registry.documents.filter((/** @type {any} */ d) => d.file.startsWith(DATA));
const own = registry.contracts.filter((/** @type {string} */ f) => CONTRACT.test(f));
const D = bundle();
const R = resolverOf(D);

test('Project code serves each resolution document, contract and module once, and keeps the design evidence and its qualification out', () => {
  assert.deepEqual(documents.map((/** @type {any} */ d) => d.file).sort(), readdirSync(new URL(DATA, AGENT)).map((f) => DATA + f).sort());
  assert.deepEqual([...own].sort(), readdirSync(new URL('frontend/contracts/', AGENT)).filter((f) => f.startsWith('resolution-')).map((f) => 'frontend/contracts/' + f).sort());
  const files = [...documents.map((/** @type {any} */ d) => d.file), ...registry.contracts];
  assert.equal(new Set(files).size, files.length, 'the registry names a file twice');
  for (const file of [...documents.map((/** @type {any} */ d) => d.file), ...own]) assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file)?.[0], 'agent/' + file, file);
  // A contract of the shared engine's a document names is the engine's, served where the engine serves it.
  for (const file of registry.contracts.filter((/** @type {string} */ f) => f.startsWith('../'))) {
    assert.match(file, /^\.\.\/sej\/contracts\//);
    assert.equal(CIRCUIT_FILES.get('/circuit/' + file.slice(3))?.[0], file.slice(3), file);
    assert.equal(CIRCUIT_FILES.get('/circuit/agent/' + file), undefined, file);
  }
  for (const file of own) assert.deepEqual(unknown(json(file)), [], file);
  for (const name of ['resolution', 'resolution-view', 'resolution-camera']) assert.equal(CIRCUIT_FILES.get(`/circuit/agent/js/${name}.js`)?.[0], `agent/js/${name}.js`, name);
  for (const [file] of CIRCUIT_FILES.values()) assert.doesNotMatch(file, /(?:resolution-design\.mjs|resolution(?:-[a-z]+)?\.test\.mjs|resolution\.json\.gz)$/, file);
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
  const map = JSON.parse(readFileSync(new URL('../../../../docs/coverage/scenario-resolution.json', import.meta.url), 'utf8'));
  const rec = process.env.SFX_COVERAGE === 'scenario-resolution' && recorder({ id: 'contracts', tool: 'live-circuit/circuit/agent/frontend/resolution-contracts.test.mjs', client: 'node' });
  for (const { design, name } of map.adopted.contracts) {
    const file = `frontend/contracts/resolution-${name}.schema.json`;
    assert.ok(own.includes(file), `${file} is not registered`);
    assert.ok(/** @type {number} */ (checked.get(name)) > 0, `no document held ${name}`);
    if (rec) rec.contract(`${design}/${name}`, { file: 'live-circuit/circuit/agent/' + file, held: true, documents: checked.get(name) });
  }
  for (const shared of ['sej-source', 'sej-edit', 'feature-spec', 'glyphs']) assert.ok(/** @type {number} */ (checked.get(shared)) > 0, `no document held the shared ${shared}`);
  assert.ok(Object.keys(D.scenes).length > 0);
});

/** The design's sheet as frontend.css carries it: the rules under the board's scope (#sr), between the section's own two comments. */
function carried() {
  const css = read('frontend.css'), from = css.indexOf('/* Deterministic scenario resolution'), to = css.indexOf('/* End of deterministic scenario resolution');
  assert.ok(from >= 0 && to > from, 'frontend.css carries no section for the design\'s sheet');
  return css.slice(from, to);
}

test('the shared and resolution box rules hold with every panel sized by its handle', () => {
  const shared = JSON.parse(read('../sej/data/fit.json')), mine = json(DATA + 'fit.json'), section = carried();
  const sheets = [...['../workbench.css', '../sej/sej.css'].map((name) => ({ name, text: read(name) })), { name: 'frontend.css', text: section }];
  const variables = [...Object.values(JSON.parse(read('../workbench/data/look.json')).panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  assert.deepEqual(fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...mine.boxes] }, { variables }), []);
  // Every box the design's sheet fixes is carried, under the board's scope, and every rule of the section is scoped to the board.
  for (const b of mine.boxes) assert.match(section, new RegExp(`#sr [^{]*${b.box.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), `${b.box} is not carried under #sr`);
  for (const m of section.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(^|})\s*([^{}@]+)\{/g)) for (const sel of m[2].split(',')) assert.match(sel.trim(), /^(#sr\b|:root\[data-theme|\[data-theme|from\b|to\b|\d+%)/, `${sel.trim()} is outside the board's scope`);
});
