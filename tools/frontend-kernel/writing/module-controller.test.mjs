// Revision 31 reads a whole module when the plain rules write no complete export of it: the console's own console-data.js and
// console-blocks.js. Their circuits are written by rule, every circuit's fixture is worked out from its structure and holds, and in
// Chromium the SEJ, run on the page adapter, answers and draws what the JavaScript does over the console's own packaged data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { test } from 'node:test';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT } from '../compose.mjs';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { closureOf, convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { agentDrafts, scopeOf } from '../../../live-circuit/circuit/sej/js/fixture-drafts.js';
import { fromWritten } from '../../../live-circuit/circuit/sej/js/from-structure.js';
import { sejProblems } from '../validate-sej.mjs';
import { linkedReader, attachmentOf } from './linked.mjs';
import { latest } from './modules.mjs';

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const text = name => [name, 'retirement/' + name].map(p => path.join(CIRCUIT, p)).find(p => fs.existsSync(p));
const reader = await linkedReader(), earlier = await linkedReader({ revision: 30 });
const registry = reader.declared.mapping.writes.rules.find(r => r.id === 'module-bindings').revisions.at(-1).sej.$module.controller;
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
const files = {};
for (const root of ['console-data.js', 'console-blocks.js']) {
  const held = await closureOf(root, async name => { const at = text(name); return at ? read(at) : null; });
  const attach = p => attachmentOf({ name: p === root ? 'circuit/' + p : 'client/' + p, path: p, source: held.get(p) });
  const request = { file: attach(root), links: [...held.keys()].filter(p => p !== root).map(attach), frontend };
  const answer = reader.read(request);
  files[root] = { held, request, answer, written: answer.written, doc: convertedOf({ answer, code: held.get(root), path: root, run: null }) };
}

test('a module with no complete export is read whole: its load and each export a port, every step credited to a rule', () => {
  for (const [root, { request, written, doc, answer }] of Object.entries(files)) {
    const before = earlier.read(request).written;
    assert.ok(before.holes.length && !Object.keys(before.sources).length, root + ' was code at revision 30');
    assert.equal(written.n, latest);
    assert.deepEqual(written.holes, [], root);
    assert.equal(written.controller.module, true);
    assert.equal(written.original.call, 'initialize');
    assert.deepEqual(answer.links, [], root + ' leaves no file it links to unconverted');
    assert.equal(doc.whole, doc.functions, root);
    for (const source of Object.values(written.sources)) {
      assert.deepEqual(sejProblems(source, 'source'), [], source.id);
      assert.ok(source.steps.every(st => written.trace[source.id].some(form => form.at === st.name && form.by === 'rule')), source.id);
    }
  }
  // Its imports are bound to the measured files that export them; its JSON is read as it loads.
  assert.deepEqual(files['console-data.js'].written.controller.bindings.map(b => b.path + '#' + b.name), ['contract-check.js#problems', 'sej/js/kernels.js#KERNEL_MARKS']);
  assert.deepEqual(files['console-data.js'].written.controller.loads, ['./console/registry.json']);
  assert.deepEqual(new Set(files['console-blocks.js'].written.controller.bindings.map(b => b.path)), new Set(['console-data.js']));
});

test('the Coding agent\'s conversion takes each whole, with nothing left as code', async () => {
  for (const [root, { held, request }] of Object.entries(files)) {
    const result = await convertModule({ file: request.file, links: request.links, code: held.get(root), current: () => true,
      contract: sejProblems, schema: sha256(read(path.join(CIRCUIT, '../../.sej.schema.json'))),
      invoke: async ({ input }, step) => step === 'types'
        ? { runId: step, output: { contractId: 'system-one-answers.v1', status: 'ANSWERED', httpStatus: 200, context: input.context,
          answers: Object.fromEntries(Object.keys(input.questions).map(k => [k, { type: 'choice', choice: 'unknown' }])) } }
        : { runId: step, output: reader.read(input) } });
    assert.equal(result.holes.length, 0, root);
    assert.equal(result.whole, result.functions, root);
    assert.deepEqual(result.unresolved, [], root);
  }
});

test('every circuit of both files has a fixture worked out from its structure that reaches a success and holds, and no model is asked', () => {
  for (const { doc } of Object.values(files)) {
    const D = dataOfKept({ converted: { ['circuit/' + doc.path]: doc } }), S = F.initial(D, { screen: 'file', file: 'circuit/' + doc.path });
    for (const [id, src] of Object.entries(doc.sources)) {
      const context = { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc }, view = inspectionOf(context), scope = scopeOf(view, context);
      const r = /** @type {any} */ (fromWritten(view, context));
      assert.ok(r.drafts, id + ' ' + JSON.stringify(r.stop));
      // However busy the page is, the same circuit gets the same fixture: the clock bounds only the tries after the first ones.
      assert.deepEqual(/** @type {any} */ (fromWritten(view, context, { ms: 0 })).drafts, r.drafts, id + ' with no time left');
      const kept = agentDrafts(view, scope, { scenario: scope.scenario, definition: scope.definition,
        fixtures: r.drafts.map((/** @type {any} */ d) => { const { fromStructure, ...rest } = d.fixture; return rest; }) })[0];
      assert.equal(verifyFixture(view, kept).state, 'success', id);
    }
  }
});

// The SEJ in the page: each file's ports opened by the adapter, bound to the original files it imports.
const kernel = JSON.parse(read(path.join(CIRCUIT, 'kernel/data/kernel.json')));
const adapter = read(path.join(CIRCUIT, 'kernel/js/controller.js')), digest = sha256(adapter);
function wrapper(root) {
  const { written } = files[root];
  const providers = new Set(Object.values(written.sources).flatMap(s => s.steps.map(st => st.provider).filter(Boolean)));
  const profiles = {}, contracts = {};
  for (const host of kernel.hosts.filter(h => providers.has(h.id))) {
    profiles[host.id] = { kernel: kernel.kernel.id, profile: kernel.kernel.id + '/' + host.id, entry: 'kernel/js/controller.js#' + host.id, digest };
    contracts[host.id] = { request: host.id === 'embody' ? registry.pageRequest : host.request, answer: host.answer };
  }
  const bound = [...new Set(written.controller.bindings.map(b => b.path))];
  return [
    `import { controllerFactory } from '/circuit/kernel/js/controller.js';`,
    ...bound.map((f, i) => `import * as m${i} from '/circuit/${f}';`),
    `const draft = ${JSON.stringify({ written, profiles, contracts, registry })};`,
    `const open = controllerFactory(draft.written, { ...draft, window, url: new URL('/circuit/${root}', location.href).href,`,
    `  modules: new Map([${bound.map((f, i) => `[${JSON.stringify(f)}, m${i}]`).join(', ')}]) });`,
    `const e = await open();`,
    ...Object.keys(written.original.out).map(name => `export const ${name} = e[${JSON.stringify(name)}];`),
  ].join('\n');
}
function serve(req, res) {
  const key = new URL(req.url, 'http://localhost').pathname;
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  if (key === '/circuit/kernel/js/controller.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(adapter);
  if (key.startsWith('/sej/')) return res.writeHead(200, { 'content-type': 'text/javascript' }).end(wrapper(key.slice(5)));
  const asset = CIRCUIT_FILES.get(key);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] });
  if (asset[2]) return res.end(asset[2]);
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
}

test('in Chromium the SEJ answers and draws what the JavaScript does: every export, page, block and expression of the console', async t => {
  // Visible where a person runs it; CI has no screen.
  const shown = { headless: !!process.env.CI };
  const browser = await chromium.launch(shown).catch(() => chromium.launch({ ...shown, channel: 'chrome' }));
  const server = http.createServer(serve);
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    const result = await page.evaluate(async () => {
      const shape = v => v instanceof Map ? ['Map', [...v].map(([k, x]) => [k, shape(x)])] : JSON.stringify(v);
      const [data, sejData] = await Promise.all([import('/circuit/console-data.js'), import('/sej/console-data.js')]);
      const exportsDiffer = Object.keys(data).filter(k => JSON.stringify(shape(data[k])) !== JSON.stringify(shape(sejData[k])));
      const [js, sej, experience] = await Promise.all([import('/circuit/console-blocks.js'), import('/sej/console-blocks.js'), import('/circuit/experience-data.js')]);
      const strings = new Set();
      (function walk(v) { if (typeof v === 'string') strings.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })([data.blocks, data.pages]);
      function drawn(lib) {
        const out = [];
        const take = (name, draw) => {
          const host = document.createElement('div');
          document.querySelector('main').append(host);
          let error = null, value;
          try { value = draw(host); } catch (e) { error = e.message; }
          out.push([name, host.innerHTML, error, value === undefined ? null : JSON.stringify(value)]);
          host.remove();
        };
        take('sprite', () => { lib.mountSprite(); lib.mountSprite(); const s = document.getElementById('console-symbols'); const html = s.outerHTML; s.remove(); return html; });
        for (const id of Object.keys(data.pages)) take('page:' + id, h => lib.drawPage(h, id, {}));
        for (const id of Object.keys(data.blocks)) take('block:' + id, h => lib.block(h, id, {}));
        for (const id of Object.keys(experience.blocks)) take('experience:' + id, h => lib.withBlocks({ blocks: experience.blocks, sizes: experience.sizes }, () => lib.block(h, id, {})));
        for (const id of Object.keys(data.pages)) for (const b of data.pages[id].blocks ?? []) take('slots:' + id + ':' + b.block, () => lib.slotsOf(b, {}));
        take('redraw', h => { lib.drawPage(h, 'catalogue', {}); const kept = h.firstElementChild; lib.redraw(h, n => lib.drawPage(n, 'catalogue', {})); return kept === h.firstElementChild; });
        take('catalogue', h => lib.drawCatalogue(h, {}, { facet: data.pages.catalogue.inputs.facet.options[0].id, page: 1, filter: '', shown: {} }));
        for (const s of strings) take('resolve:' + s, () => lib.resolve(s, {}));
        return out;
      }
      const a = drawn(js), b = drawn(sej);
      return { exportsDiffer, count: a.length, differ: a.filter((row, i) => JSON.stringify(row) !== JSON.stringify(b[i])).map(row => row[0]),
        drawnChars: a.reduce((n, row) => n + row[1].length, 0) };
    });
    t.diagnostic(result.count + ' calls compared, ' + result.drawnChars + ' characters drawn');
    assert.deepEqual(result.exportsDiffer, []);
    assert.deepEqual(result.differ, []);
    assert.ok(result.drawnChars > 10000);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
