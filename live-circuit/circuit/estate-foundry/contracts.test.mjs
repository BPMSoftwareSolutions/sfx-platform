import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_FILES } from '../web-assets.mjs';
import { problems, unknown } from '../contract-check.js';
import { fitFindings } from '../sej/js/fit.js';
import { recorder } from '../../../tools/coverage/evidence.mjs';
import { bundle, checked } from './design.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const json = file => JSON.parse(read(file));
const registry = json('registry.json');
const D = bundle();

test('The shared asset list serves each contract and document once and keeps inspection code and inputs out', () => {
  for (const [folder, files] of [['data', registry.documents.map(x => x.file)], ['contracts', registry.contracts]]) {
    const paths = readdirSync(new URL(folder, import.meta.url)).map(f => folder + '/' + f);
    assert.deepEqual([...files].sort(), paths.sort());
    for (const file of files) {
      assert.equal(CIRCUIT_FILES.get('/circuit/estate-foundry/' + file)?.[0], 'estate-foundry/' + file);
      if (folder === 'contracts') assert.deepEqual(unknown(json(file)), [], file);
    }
  }
  for (const file of ['registry.json', ...registry.documents.map(d => d.file)]) {
    const doc = json(file);
    assert.ok(registry.contracts.includes(doc.$schema) || json('../sej/registry.json').contracts.includes(doc.$schema.replace('../sej/', '')), file);
    assert.deepEqual(problems(json(doc.$schema), doc), [], file);
  }
  for (const [file] of CIRCUIT_FILES.values()) {
    assert.doesNotMatch(file, /^(?:estate-foundry\/(?:js\/(?:java|writer|typescript)\.js|capture\.js|design\.mjs)|.*inputs\.json\.gz)$/);
  }
});

test('Each retained input, generated SEJ and feature spec passes its governing schema', () => {
  const map = json('../../../docs/coverage/foundry.json');
  const rec = process.env.SFX_COVERAGE === 'foundry' && recorder({id: 'contracts', tool: 'live-circuit/circuit/estate-foundry/contracts.test.mjs', client: 'node'});
  for (const { design, name } of map.adopted.contracts) {
    const file = 'contracts/' + name + '.schema.json';
    assert.ok(registry.contracts.includes(file) && checked.get(name) > 0, file);
    if (rec) rec.contract(design + '/' + name, { file: 'live-circuit/circuit/estate-foundry/' + file, held: true, documents: checked.get(name) });
  }
  assert.ok(checked.get('sej-source') > 0 && checked.get('feature-spec') > 0);
});

test('The shared and Foundry box rules hold with all panel sizes controlled by their handles', () => {
  const shared = json('../sej/data/fit.json'), own = json('data/fit.json');
  const sheets = ['../workbench.css', '../sej/sej.css', 'foundry.css'].map(name => ({ name, text: read(name) }));
  const variables = [...Object.values(json('../workbench/data/look.json').panels).flat(), ...D.look.panels].map(p => p.variable);
  const findings = fitFindings(sheets, { modes: shared.modes, boxes: [...shared.boxes, ...own.boxes] }, {variables});
  assert.deepEqual(findings, []);
});
