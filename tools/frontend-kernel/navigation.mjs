// Run the generated boundary and its inspector projection against the actual
// original on the retained authority examples and two console captures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, mine } from './compose.mjs';

const server = http.createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname;
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  const asset = CIRCUIT_FILES.get(key);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] });
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
});
const m = mine('modules/navigation.json');
const written = mine('written/navigation.json');
const examples = mine('parity/navigation.json').revisions.find(r => r.digest === written.revision.digest).examples;
const captures = ['replay-timing-fidelity', 'ui-landing-acceptance'].map(name =>
  JSON.parse(fs.readFileSync(new URL('../../docs/' + name + '/scene.json', import.meta.url), 'utf8')));
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  const result = await page.evaluate(async ({ m, examples, captures }) => {
    const original = await import('/circuit/' + m.copy);
    const { bootModule } = await import('/circuit/kernel/js/boot.js');
    const render = await bootModule(m.id);
    const a = document.createElement('section'), b = document.createElement('section');
    document.body.append(a, b);
    let calls = 0, links = 0, actions = 0;
    const same = (left, right, message) => {
      if (JSON.stringify(left) !== JSON.stringify(right)) throw Error(message);
    };
    const control = (root, action) => {
      if (action.do === 'link') return [...root.querySelectorAll(':scope > nav a')].at(action.n);
      if (action.do === 'json') return root.querySelector(':scope > details:not(.authority-tree) > summary');
      let tree = root.querySelector(':scope > details.authority-tree');
      for (const label of action.at ?? []) {
        tree = [...tree.querySelectorAll(':scope > .authority-children > details.authority-tree')]
          .find(d => d.querySelector('summary').textContent.startsWith(label + ' · '));
      }
      return tree.querySelector(action.do === 'more' ? ':scope > button' : ':scope > summary');
    };
    for (const [i, { input }] of examples.entries()) {
      const left = [], right = [];
      for (const action of m.examples[i].actions) {
        if (action.do === 'open') {
          original.renderDetail(a, input.deck, input.detail, v => left.push(v));
          render(b, input.deck, input.detail, v => right.push(v));
        } else {
          control(a, action).click();
          control(b, action).click();
          await new Promise(resolve => setTimeout(resolve, 30));
        }
        same(a.innerHTML, b.innerHTML, 'view ' + i + ' ' + action.do);
        same(left, right, 'callback ' + i + ' ' + action.do);
        actions++;
      }
    }
    for (const { navigation } of [...captures, ...examples.map(e => e.input.deck)]) {
      for (const { id } of navigation.items) {
        const left = [], right = [];
        const before = original.relatedLinks(navigation, id, v => left.push(v));
        const node = render.part(document.createElement('nav'), { navigation }, { id }, v => right.push(v));
        a.replaceChildren(before);
        b.replaceChildren(node);
        same(before.outerHTML, node.outerHTML, 'inspector ' + id);
        for (const link of before.querySelectorAll('a')) link.click();
        for (const link of node.querySelectorAll('a')) link.click();
        same(left, right, 'navigation targets ' + id);
        same(right.length, node.querySelectorAll('a').length, 'duplicate or missing callback ' + id);
        calls++; links += right.length;
      }
    }
    return { actions, calls, links, followed: location.href.endsWith('#') };
  }, { m, examples, captures });
  assert.deepEqual(errors, []);
  assert.equal(result.actions, m.examples.reduce((n, e) => n + e.actions.length, 0));
  assert.ok(result.calls && result.links && !result.followed);
  // Compare the actual consumer to the original in a separate page. Only
  // the comparison page may request the original or its retired route.
  const expected = await page.evaluate(async ({ copy, examples, captures }) => {
    const mod = await import('/circuit/' + copy);
    const root = document.createElement('div');
    return {
      details: examples.map(({ input }) => {
        mod.renderDetail(root, input.deck, input.detail, () => {});
        return root.innerHTML;
      }),
      inspectors: captures.map(deck => deck.nodes.map(n => mod.relatedLinks(deck.navigation, n.id, () => {}).outerHTML)),
    };
  }, { copy: m.copy, examples, captures });
  const client = await browser.newPage();
  const requested = new Set();
  client.on('request', req => requested.add(new URL(req.url()).pathname));
  client.on('pageerror', e => errors.push(e.message));
  await client.route('**/workspace/**', route => {
    const id = new URL(route.request().url()).searchParams.get('detailId');
    const example = examples.find(e => e.input.detail.id === id);
    return example ? route.fulfill({ json: { detail: example.input.detail } }) : route.abort();
  });
  await client.goto(page.url());
  const actual = await client.evaluate(async ({ examples, captures }) => {
    const { mountPane, consoleSlots } = await import('/circuit/explorer-shell.js');
    const { createCircuitRuntime } = await import('/circuit/circuit-runtime.js');
    mountPane(document.querySelector('main'), 'section', consoleSlots());
    let deck;
    const runtime = createCircuitRuntime({ selection: () => deck, location() {} });
    const inspectors = captures.map(current => {
      runtime.state.deck = deck = current;
      return current.nodes.map(node => {
        if (!runtime.focus(node.id)) throw Error(node.id);
        return document.querySelector('#inspector > nav')?.outerHTML;
      });
    });
    const details = [];
    for (const { input } of examples) {
      runtime.state.deck = deck = { ...captures[0], navigation: input.deck.navigation };
      await runtime.openDetail(input.detail.id, false);
      details.push(document.getElementById('declaration-detail').innerHTML);
    }
    return { details, inspectors };
  }, { examples, captures });
  assert.deepEqual(errors, []);
  for (const [i, items] of expected.inspectors.entries()) {
    for (const [j, html] of items.entries()) assert.ok(actual.inspectors[i][j] === html, 'inspector ' + i + '/' + j);
  }
  for (const [i, html] of expected.details.entries()) assert.ok(actual.details[i] === html, 'authority ' + i + ': ' + actual.details[i].slice(0, 80));
  assert.ok(![...requested].some(p => p.endsWith('/navigation.js') || p.startsWith('/circuit/retirement/')));
  assert.equal([...requested].filter(p => p.startsWith('/circuit/kernel/sources/navigation-')).length, written.sources.length);
  console.log('Navigation matched the original:', { ...result, details: actual.details.length, inspectors: actual.inspectors.flat().length });
} finally {
  await browser.close();
  server.close();
}
