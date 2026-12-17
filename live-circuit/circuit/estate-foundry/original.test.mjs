import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';
import { bundle, sha } from './design.mjs';

test('Compare each isolated original launch with the written SEJ on identical arguments and distinguish the planted faults', async () => {
  const {project: P, emitted, transform} = bundle().workspace, C = P.consumer;
  const browser = await chromium.launch({chromiumSandbox: true}).catch(() => chromium.launch({ channel:'chrome', chromiumSandbox:true }));
  const compared = new Set();
  try {
    for (const launch of P.launches) {
      const build = P.runs.find(r => r.id === launch.build);
      assert.equal(build.exit, 0);
      const file = build.emitted.find(e => e.path === C.entry);
      const source = emitted[file.kept];
      assert.equal(sha(source), file.digest);
      const operation = C.operations.find(o => o.id === launch.op);
      const args = operation.inputs.map(i => launch.args[i.name]);
      const page = await browser.newPage({offline: true, serviceWorkers:'block'});
      const logs = [], errors = [];
      page.on('console', m => logs.push(m.text()));
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', r => r.abort());
      try {
        const actual = await page.evaluate(async ({spec, source, name, args}) => {
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', spec.viewBox);
          document.body.append(svg);
          for (const item of [...spec.marks, spec.element]) {
            const node = document.createElementNS(svg.namespaceURI, item.tag);
            for (const [key, val] of item.attributes) node.setAttribute(key, val);
            svg.append(node);
          }
          const url = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
          const lib = await import(url);
          URL.revokeObjectURL(url);
          const el = svg.lastElementChild;
          const mutations = new MutationObserver(() => {});
          mutations.observe(el, {attributes:true});
          const result = lib[name](...args);
          const changes = mutations.takeRecords().map(r => r.attributeName);
          mutations.disconnect();
          return {result, changes, attributes:[...el.attributes].map(a => [a.name,a.value])};
        }, {spec:C.page, source, name:operation.export, args});
        assert.deepEqual(errors, []);
        assert.deepEqual({...actual, logs}, launch.observed, launch.id);
        const runs = Object.values(transform.runs).filter(r => r.launch === launch.id);
        // A later working revision has no transformation. Its original is checked above.
        for (const r of runs) {
          compared.add(r);
          assert.deepEqual(r.given, launch.args);
          if (!r.planted) assert.deepEqual(r.observed, actual, launch.id);
          else if (r.unverified) assert.equal(r.observed, null);
          else {
            assert.equal(r.observed.result, actual.result);
            assert.notDeepEqual(r.observed.attributes, actual.attributes);
          }
        }
      } finally { await page.close(); }
    }
    assert.ok(compared.size > 0);
    assert.equal(compared.size, Object.keys(transform.runs).length);
  } finally { await browser.close(); }
});
