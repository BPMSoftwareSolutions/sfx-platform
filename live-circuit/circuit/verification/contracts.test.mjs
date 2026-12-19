// Formal verification's Test 1 (and the fit half of Test 5): every file registered once and served from the shared asset list, every
// document held to its contract, every SEJ source and edit to the shared engine's, and every box the stylesheets fix held to its words.
// With SFX_COVERAGE=formal-verification it writes each adopted contract held into the coverage evidence.
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { problems, unknown } from '../contract-check.js';
import { fitFindings } from '../sej/js/fit.js';
import { recorder } from '../../../tools/coverage/evidence.mjs';
import { bundle, checked } from './design.mjs';

const read = (/** @type {string} */ file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const json = (/** @type {string} */ file) => JSON.parse(read(file));
const registry = json('registry.json');
const D = bundle();

test('The shared asset list serves each contract and document once and keeps the design evidence and inspection code out', () => {
  for (const [folder, files] of [['data', registry.documents.map((/** @type {any} */ x) => x.file)], ['contracts', registry.contracts]]) {
    const paths = readdirSync(new URL(folder, import.meta.url)).map((f) => folder + '/' + f);
    assert.deepEqual([...files].sort(), paths.sort());
    assert.equal(new Set(files).size, files.length, `${folder} names a file twice`);
    for (const file of files) {
      assert.equal(CIRCUIT_FILES.get('/circuit/verification/' + file)?.[0], 'verification/' + file);
      if (folder === 'contracts') assert.deepEqual(unknown(json(file)), [], file);
    }
  }
  const sej = json('../sej/registry.json');
  for (const file of ['registry.json', ...registry.documents.map((/** @type {any} */ d) => d.file)]) {
    const doc = json(file);
    assert.ok(registry.contracts.includes(doc.$schema) || sej.contracts.includes(doc.$schema.replace('../sej/', '')), file);
    assert.deepEqual(problems(json(doc.$schema), doc), [], file);
  }
  for (const [file] of CIRCUIT_FILES.values()) {
    assert.doesNotMatch(file, /^(?:verification\/(?:capture\.js|design\.mjs|.*\.test\.mjs)|.*inputs\.json\.gz)$/);
  }
});

test('Each kept input, SEJ source and edit holds its governing contract', () => {
  const map = json('../../../docs/coverage/formal-verification.json');
  const rec = process.env.SFX_COVERAGE === 'formal-verification' && recorder({ id: 'contracts', tool: 'live-circuit/circuit/verification/contracts.test.mjs', client: 'node' });
  for (const { design, name } of map.adopted.contracts) {
    const file = 'contracts/' + name + '.schema.json';
    assert.ok(registry.contracts.includes(file) || json('../sej/registry.json').contracts.includes(file), `${file} is not registered here or in the engine`);
    assert.ok(/** @type {number} */ (checked.get(name)) > 0, `no document held ${name}`);
    const at = registry.contracts.includes(file) ? 'verification/' : 'sej/';
    if (rec) rec.contract(design + '/' + name, { file: 'live-circuit/circuit/' + at + file, held: true, documents: checked.get(name) });
  }
  assert.ok(/** @type {number} */ (checked.get('sej-source')) > 0 && /** @type {number} */ (checked.get('edits')) > 0);
  assert.ok(Object.keys(D.scenes).length > 0);
});

test('The shared and verification box rules hold with every panel sized by its handle', () => {
  const shared = json('../sej/data/fit.json'), own = json('data/fit.json');
  const sheets = ['../workbench.css', '../sej/sej.css', 'verification.css'].map((name) => ({ name, text: read(name) }));
  const variables = [...Object.values(json('../workbench/data/look.json').panels).flat(), ...D.look.panels].map((/** @type {any} */ p) => p.variable);
  assert.deepEqual(fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...own.boxes] }, { variables }), []);
});
