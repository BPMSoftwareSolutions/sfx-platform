// Revision 32 reads what a page module does as it is written, so the console's console-view.js and Explorer's maintenance.js are read whole.
// Their circuits are written by rule, every circuit's fixture is worked out from its structure and holds, and in Chromium the SEJ, run on the
// page adapter, answers what the JavaScript does: each form revision 32 adds, and console-view.js's console over the console's own data.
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
const reader = await linkedReader(), earlier = await linkedReader({ revision: 31 });
const registry = reader.declared.mapping.writes.rules.find(r => r.id === 'module-bindings').revisions.at(-1).sej.$module.controller;
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };

// Each form revision 32 adds, in a module of its own: every export needs the whole reading, so the module is read whole.
const LIB = `export const twice = x => x * 2; export const unused = 9;
export function make() { function write(u) { u.searchParams.set('n','1'); } return { write }; }`;
const FORMS = `import * as math from './forms-lib.js';
import { make } from './forms-lib.js';
let route;
route = make();
export function service() { return route; }
export function address(url) {
  const u = new URL(url);
  route?.write(u);
  return u.href;
}
export function theme(x) {
  localStorage.setItem('sfx.theme', x);
  return localStorage.getItem('sfx.theme');
}
export function panel(key, x) {
  localStorage.setItem(key, JSON.stringify(x));
  return JSON.parse(localStorage.getItem(key) ?? '{}');
}
export function eventOf(x) { return new MouseEvent(x).type; }
export function voiceType() {
  const C = window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
  if (!C) return false;
  const engine = new C();
  engine.lang = 'en';
  return engine.lang;
}
export function gather(first, ...rest) { return [first, rest.length, ...rest]; }
export function bound(values) {
  const { twice: scale } = math;
  return values.map(x => [math.twice(x), scale(x)]);
}
export function branch(label, x) {
  let result = x;
  const visited = [x];
  switch (label) {
    case 'left': {
      const v = x + 2;
      if (v < 0) break;
      visited.push(v);
      result = v;
      break;
    }
    case 'right': {
      const v = x * 3;
      visited.push(v);
      result = v;
      break;
    }
    default: visited.push(-1); result = -1;
  }
  return [visited, result];
}
export function capturesAt(n) {
  const callbacks = [];
  for (let i = 0; i < n; i++) callbacks.push(() => i);
  return callbacks.map(f => f());
}
export function consume(n) {
  const results = [];
  const api = { next: v => v > 0 ? api.next(v - 1) : v };
  for (const queue = [n]; queue.length;) {
    const item = queue.shift();
    if (item > 0) queue.push(item - 1);
    results.push(item);
  }
  for (let n = 0; n < 2; n++) results.push(() => n);
  let i = 0;
  do {
    i++;
    if (i === 1) continue;
    if (i === 3) break;
    results.push(i);
  } while (i < n);
  switch (n) {
    case 0: { const v = 8; results.push(v); break; }
    case 1: { results.push(9); }
    default: { results.push(10); break; }
  }
  return [n, i, api.next(n), results.map(v => typeof v === 'function' ? v() : v)];
}
export function point(x) {
  const p = new DOMPoint(x, 2);
  return [p.x, p.y, getSelection()?.rangeCount];
}
export function dataRecord(input) {
  let current = 0;
  const record = { arguments: input.arguments, get next() { current++; return current; } };
  return [record.arguments, record.next, record.next, Object.keys(record), current];
}
export function lexicalName(x) {
  const callee = x + 2;
  const e = { parent: x };
  let sum = 0;
  for (let parent = e.parent; parent > 0; parent--) sum += parent;
  return callee + 1 + sum;
}
export function pair(input) {
  const p = {};
  [p.x, p.y] = input.arguments;
  const x = BigInt(p.x);
  return [p, input.callee, x === 0n, Number(x + 1n), Number(x * 3n)];
}
export function owns(x, k) { return Object.prototype.hasOwnProperty.call(x, k); }
export function choose(label) {
  let result = 0;
  switch (label) {
    case 'first':
    case 'same': result += 2; break;
    case 'again': result = 4;
    case 'carry': result++; break;
    case 'none': return null;
    default: result = 14;
  }
  return result;
}
export function countLeaves(values) {
  const visit = value => Array.isArray(value) ? value.reduce((sum, item) => sum + visit(item), 0) : 1;
  return visit(values);
}
export function countFrom(i) {
  let result = 0;
  for (; i < 5; i++) { if (i === 2) continue; result += i; }
  return result;
}
export function countBy(limit) {
  const out = [];
  for (let index = 0; index < limit; index++) {
    if (index === 1) continue;
    if (index > 3) break;
    out.push(index);
  }
  return out;
}
export function early(n) {
  function twice() { return later * 2 + n; }
  const later = 21;
  let r;
  r ??= twice();
  return r;
}
export function made(list) {
  const out = [];
  const add = x => { out.push(x + offset); };
  const offset = 100;
  for (const x of list) (add(x), x);
  return out;
}
export async function until(list) {
  let i = 0;
  for (;;) {
    const v = await Promise.resolve(list[i]);
    i++;
    if (v === undefined) return 'none';
    if (v > 2) return v * 10;
  }
}
export async function drain(list) {
  let n = 0;
  while (await Promise.resolve(list.length)) { list.pop(); n++; }
  return n;
}
export function count(n) {
  let i = 0;
  for (;;) { i++; if (i >= n) break; }
  return i;
}
export function first(list) {
  for (const x of list) {
    if (x < 0) break;
    if (x > 10) return x;
  }
  return null;
}
export function find(grid, v) {
  for (const row of grid) {
    for (const x of row) if (x === v) return [grid.indexOf(row), row.indexOf(x)];
  }
  return null;
}
export function settle(o) {
  o.a ??= 1;
  o.b ||= 2;
  o.c &&= 3;
  let k;
  k ??= 'k';
  let j = 'j';
  j ||= 'not';
  return [o, k, j];
}
export function drop(o) { delete o.x; return [o, 'x' in o]; }
export function seq(a) { return (a.push(1), a.length); }
export const called = (c => ({ ...c, more: true }))({ id: 1 });
export function pick(name) { return ({ a: () => 'A', b: () => 'B' })[name]?.(); }
export function where() { return [location.origin, typeof navigator.userAgent]; }
export function option() { const o = new Option('x', 'y'); return [o.text, o.value]; }
export function zone() { return typeof Intl.DateTimeFormat().resolvedOptions().timeZone; }
export async function numbers(input) {
  const n = Number(input);
  const value = await Promise.resolve(input);
  return [value, value ?? 'missing', !value, n, n || 'fallback', n ?? 'missing', NaN, Infinity, -Infinity];
}
export function time(ms) { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(ms); }
export function escape(s) { return CSS.escape(s); }
export function soon(list) { return new Promise(resolve => queueMicrotask(() => resolve(list.length))); }
export function shadow() {
  let error = 'outer';
  function inner() {
    let error = 'inner';
    try { throw new Error('caught'); } catch (e) { error = e.message; }
    return error;
  }
  return [inner(), error];
}
export function tagged(node) {
  node.dataset.placed = 'yes';
  const had = node.dataset.placed;
  delete node.dataset.placed;
  return [had, 'placed' in node.dataset];
}
`;

const files = {};
for (const root of ['console-view.js', 'maintenance.js', 'download.js']) {
  const held = await closureOf(root, async name => { const at = text(name); return at ? read(at) : null; });
  const attach = p => attachmentOf({ name: p === root ? 'circuit/' + p : 'client/' + p, path: p, source: held.get(p) });
  const request = { file: attach(root), links: [...held.keys()].filter(p => p !== root).map(attach), frontend };
  const answer = reader.read(request);
  files[root] = { held, request, answer, written: answer.written, doc: convertedOf({ answer, code: held.get(root), path: root, run: null }) };
}
const forms = reader.read({ file: attachmentOf({ name: 'test/forms.js', path: 'forms.js', source: FORMS }),
  links: [attachmentOf({ name: 'test/forms-lib.js', path: 'forms-lib.js', source: LIB })], frontend }).written;

test('the console, maintenance and download modules are read whole, every step credited to a rule', () => {
  for (const [root, { request, written, doc, answer }] of Object.entries(files)) {
    const before = earlier.read(request).written;
    assert.ok(before.holes.length && !before.controller?.module, root + ' was code at revision 31');
    assert.equal(written.n, latest);
    assert.deepEqual(written.holes, [], root);
    assert.equal(written.controller.module, true, root);
    assert.equal(written.original.call, 'initialize');
    assert.deepEqual(answer.links, [], root + ' leaves no file it links to unconverted');
    assert.equal(doc.whole, doc.functions, root);
    for (const source of Object.values(written.sources)) {
      assert.deepEqual(sejProblems(source, 'source'), [], source.id);
      assert.ok(source.steps.every(st => written.trace[source.id].some(form => form.at === st.name && form.by === 'rule')), source.id);
    }
  }
  assert.deepEqual(Object.keys(files['console-view.js'].written.original.out), ['fixtureContext', 'maintenanceLink', 'createConsole']);
  assert.deepEqual(Object.keys(files['maintenance.js'].written.original.out), ['createMaintenance']);
  // The forms module is read whole too, and its rest input is gathered by the page.
  assert.equal(forms.controller.module, true);
  assert.deepEqual(forms.holes, []);
  assert.equal(Object.values(forms.controller.entries).filter(e => e.rest).length, 1);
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

test('every circuit has a fixture worked out from its structure that reaches a success and holds, and no model is asked', t => {
  let n = 0;
  for (const { doc } of Object.values(files)) {
    const D = dataOfKept({ converted: { ['circuit/' + doc.path]: doc } }), S = F.initial(D, { screen: 'file', file: 'circuit/' + doc.path });
    for (const [id, src] of Object.entries(doc.sources)) {
      const context = { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc }, view = inspectionOf(context), scope = scopeOf(view, context);
      const r = /** @type {any} */ (fromWritten(view, context));
      assert.ok(r.drafts, id + ' ' + JSON.stringify(r.stop));
      const kept = agentDrafts(view, scope, { scenario: scope.scenario, definition: scope.definition,
        fixtures: r.drafts.map((/** @type {any} */ d) => { const { fromStructure, ...rest } = d.fixture; return rest; }) })[0];
      assert.equal(verifyFixture(view, kept).state, 'success', id);
      n++;
    }
  }
  t.diagnostic(n + ' circuits, each with a fixture that holds');
});

// The SEJ in the page: each file's ports opened by the adapter, bound to the original files it imports.
const kernel = JSON.parse(read(path.join(CIRCUIT, 'kernel/data/kernel.json')));
const adapter = read(path.join(CIRCUIT, 'kernel/js/controller.js')), digest = sha256(adapter);
function wrapper(written, root) {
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
    `const draft = ${JSON.stringify({ written, profiles, contracts, registry, exchangeBindings: kernel.hosts.find(h => h.id === 'exchange').bindings })};`,
    `const open = controllerFactory(draft.written, { ...draft, window, url: new URL('/circuit/${root}', location.href).href,`,
    `  modules: new Map([${bound.map((f, i) => `[${JSON.stringify(f)}, m${i}]`).join(', ')}]) });`,
    `const e = await open();`,
    ...Object.keys(written.original.out).map(name => `export const ${name} = e[${JSON.stringify(name)}];`),
  ].join('\n');
}
function serve(req, res) {
  const key = new URL(req.url, 'http://localhost').pathname, js = { 'content-type': 'text/javascript' };
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  if (key === '/circuit/kernel/js/controller.js') return res.writeHead(200, js).end(adapter);
  if (key === '/circuit/forms-lib.js') return res.writeHead(200, js).end(LIB);
  if (key === '/circuit/forms.js') return res.writeHead(200, js).end(FORMS);
  if (key === '/sej/forms.js') return res.writeHead(200, js).end(wrapper(forms, 'forms.js'));
  if (key === '/sej/console-view.js') return res.writeHead(200, js).end(wrapper(files['console-view.js'].written, 'console-view.js'));
  if (key === '/sej/download.js') return res.writeHead(200, js).end(wrapper(files['download.js'].written, 'download.js'));
  if (key === '/api/desktop/releases') return res.writeHead(200, { 'content-type': 'application/json' })
    .end(JSON.stringify({ schema: 'desktop-release-catalog.v1', defaultReleases: {}, defaultPlatformReleases: {}, releases: [] }));
  const asset = CIRCUIT_FILES.get(key);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] });
  if (asset[2]) return res.end(asset[2]);
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
}

test('the same qualified class and generator ports keep state, suspend and delegate in Chromium',async()=>{
  const {repairInputs}=await import('../parser/revision.mjs');
  const roots=repairInputs().map(input=>reader.read(input).written);
  const browser=await chromium.launch({headless:true}).catch(()=>chromium.launch({channel:'chrome'}));
  const server=http.createServer((req,res)=>{
    if (req.url==='/circuit/other.js') return res.writeHead(200,{'content-type':'text/javascript'})
      .end("import {even} from '/repair-2.js';export function odd(n){return n===0 ? false : even(n-1)}");
    const match=/^\/repair-(\d+)\.js$/.exec(req.url);
    if (match) return res.writeHead(200,{'content-type':'text/javascript'}).end(wrapper(roots[+match[1]],'main.js'));
    return serve(req,res);
  });
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    const result=await page.evaluate(async()=>{
      const {Counter,carry}=await import('/repair-0.js');
      const a=new Counter(3),b=new Counter(8),g=carry(a);
      const points=[g.next(),g.next(11),a.n,g.next(),b.step(),g.next(),g.next()];
      const {copy,same,show,rethrow}=await import('/repair-1.js');
      const reason=new Error('expected');let caught;
      try{rethrow()(reason);}catch(e){caught=e;}
      if (caught!==reason) throw Error('Expected original rejection');
      const div=document.createElement('div');
      copy(div,x=>'<strong>'+x+'</strong>','hello');
      let refused=0;
      for(const html of ['<img onerror="alert(1)">','<script>void 0</script>','<a href="javascript:void(0)">link</a>']) {
        try{copy(div,()=>html,'');}catch{refused++;}
      }
      const {even}=await import('/repair-2.js');
      if (even(18)!==true || even(11)!==false) throw Error('Guarded call lost its imported binding');
      document.title='scoped';
      const {result}=await import('/repair-3.js');
      const {read}=await import('/repair-4.js');
      localStorage.setItem('sfx.project.example.draft','kept');
      return [points,div.innerHTML,refused,show(),same(a,b),same(div,b),result(),read('example')];
    });
    assert.deepEqual(result,[[{value:0,done:false},{value:11,done:false},3,{value:4,done:false},9,
      {value:5,done:false},{value:7,done:true}],'<strong>hello</strong>',3,4,true,false,'scoped','kept']);
  } finally {await browser.close();server.close();}
});

test('the declared timer raises its callback twice and clears that same interval in a browser', async () => {
  const {intervalInput} = await import('../parser/revision.mjs');
  const input=intervalInput(), {written}=reader.read(input);
  assert.deepEqual(written.holes,[]);
  assert.ok(written.controller.module);
  const code=Buffer.from(input.file.content,'base64').toString();
  for(const replacement of ["'text'",'() => {}, 1, 2']) {
    const file=attachmentOf({...input.file,source:code.replace(/\(\) => \{ count.*\}/,replacement)});
    assert.ok(reader.read({...input,file}).written.holes.length);
  }
  const browser=await chromium.launch({headless:true}).catch(()=>chromium.launch({channel:'chrome'}));
  const server=http.createServer((req,res)=>req.url==='/interval.js'
    ? res.writeHead(200,{'content-type':'text/javascript'}).end(wrapper(written,'interval.js')) : serve(req,res));
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    const counts=await page.evaluate(async()=>{
      const {ticks}=await import('/interval.js');
      const before=ticks();
      for(let i=0;i<100 && ticks()<2;i++) await new Promise(done=>setTimeout(done,10));
      const after=ticks();
      await new Promise(done=>setTimeout(done,60));
      return [before,after,ticks()];
    });
    assert.deepEqual(counts,[0,2,2]);
  } finally {await browser.close();server.close();}
});

test('an inert page mount through the real browser provider has the same DOM, order, events and removal', async () => {
  const { mountInput } = await import('../parser/revision.mjs');
  const input = mountInput(), source = Buffer.from(input.file.content, 'base64').toString();
  const browser = await chromium.launch({headless:true}).catch(()=>chromium.launch({channel:'chrome'}));
  const server = http.createServer(serve);
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    for (const html of ['<div class="probe" aria-busy="true"></div>',
      '<div class="root" aria-busy="true"></div><div class="tip" role="tooltip" hidden></div>']) {
      const answer=reader.read({...input,file:attachmentOf({name:input.file.name,path:input.file.path,
        source:source.replace(/innerHTML = '.*'/, "innerHTML = '"+html+"'")})});
      const written=answer.written, embody=kernel.hosts.find(h=>h.id==='embody');
      assert.deepEqual(written.holes,[]);
      assert.ok(!JSON.stringify(written.sources).includes('innerHTML'));
      const proof=await page.evaluate(async ({written,registry,html,answer,digest})=>{
        const {controllerFactory}=await import('/circuit/kernel/js/controller.js');
        const mountShell=()=>({page:target}), target=document.createElement('main');
        const expected=document.createElement('div');
        expected.className='surface';
        expected.innerHTML=html;
        const events=[];
        const open=controllerFactory(written,{registry,window,url:location.href,
          modules:new Map([['shell.js',{mountShell}]]),
          contracts:{embody:{request:registry.pageRequest,answer}},
          profiles:{embody:{kernel:'node-page',profile:'node-page/embody',entry:'kernel/js/controller.js#embody',digest}}});
        await open();
        const actual=target.firstElementChild;
        const equal=actual.isEqualNode(expected)&&target.childNodes.length===1;
        const controller=new AbortController();
        target.addEventListener('click',e=>events.push(e.target.className),{signal:controller.signal});
        actual.firstElementChild.click();
        controller.abort();
        actual.firstElementChild.click();
        actual.remove();
        return {equal,empty:!target.childNodes.length,events};
      },{written,registry,html,answer:embody.answer,digest});
      assert.deepEqual(proof,{equal:true,empty:true,events:[html.includes('probe')?'probe':'root']});
    }
  } finally {server.close();await browser.close();}
});

test('the startup script opens and closes the picker and updates its form just as the original does', async () => {
  const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
  const server = http.createServer(serve);
  const errors = [];
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    async function drive(module) {
      const page = await browser.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://127.0.0.1:' + server.address().port + '/?choose=platform');
      await page.setContent('<button data-picker>Choose</button><div id="download-status"></div>' +
        '<dialog id="download-picker"><form data-selection><select name="os"><option value="windows">Windows</option><option value="linux">Linux</option></select>' +
        '<input name="arch" value="x64"><select name="format"><option value="">Choose</option><option value="nsis-exe">Installer</option><option value="deb">Debian</option></select>' +
        '<div data-picker-summary></div></form><button data-close>Close</button></dialog>');
      await page.evaluate(url => import(url), module);
      await page.click('[data-picker]', { timeout: 3000 });
      await page.locator('[data-picker-summary] strong').waitFor({ timeout: 3000 })
        .catch(e => { throw Error(module + ' ' + (errors.join(', ') || e.message)); });
      assert.equal(await page.locator('[data-picker-summary] strong').textContent(), 'No build available');
      const read = () => page.evaluate(() => [document.querySelector('dialog').open, document.querySelector('[name=format]').value,
        [...document.querySelectorAll('[name=format] option')].map(option => option.disabled), document.querySelector('[data-picker-summary]').textContent]);
      const result = [await read()];
      await page.selectOption('[name=os]', 'linux');
      await page.getByText(/Choose the operating system/).waitFor({ timeout: 3000 });
      result.push(await read());
      await page.click('[data-close]');
      await page.locator('[data-picker]:focus').waitFor({ timeout: 3000 });
      result.push(await read());
      await page.close();
      return result;
    }
    const expected = await drive('/circuit/download.js');
    assert.deepEqual(expected.map(row => row.slice(0, 2)), [[true, 'nsis-exe'], [true, ''], [false, '']]);
    const actual = await drive('/sej/download.js');
    assert.deepEqual(errors, []);
    assert.deepEqual(actual, expected);
  } finally { await browser.close(); server.close(); }
});

test('in Chromium the SEJ answers what the JavaScript does for the rule examples and the console view', async t => {
  assert.ok(forms.controller?.module, 'The rule examples need a whole module');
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
      const [js, sej] = await Promise.all([import('/circuit/forms.js'), import('/sej/forms.js')]);
      const cases = [
        ['address', ['https://example.invalid/#kept']], ['theme', ['dark']], ['panel', ['ac-panels', { size: 80 }]],
        ['eventOf', ['dblclick']], ['voiceType', []],
        ['bound', [[2, -5, 0]]], ['bound', [[]]],
        ['branch', ['left', -3]], ['branch', ['left', 1]], ['branch', ['right', 2]], ['branch', ['other', 2]],
        ['countBy', [0]], ['countBy', [3]], ['countBy', [7]],
        ['choose', ['first']], ['choose', ['same']], ['choose', ['again']], ['choose', ['carry']], ['choose', ['none']], ['choose', ['unknown']],
        ['countLeaves', [[1, [2, [3]], 4]]], ['countLeaves', [[]]], ['countFrom', [0]], ['countFrom', [8]],
        ['capturesAt', [4]], ['capturesAt', [0]], ['owns', [{ a: false }, 'a']], ['owns', [{}, 'toString']],
        ['consume', [0]], ['consume', [1]], ['consume', [2]], ['consume', [6]], ['point', [8]],
        ['dataRecord', [{arguments: [1, 2]}]], ['dataRecord', [{}]], ['lexicalName', [4]],
        ['pair', [{arguments: [0, 8], callee: 'action'}]], ['pair', [{arguments: [41, 2]}]],
        ['gather', [1, 2, 3]], ['gather', [1]], ['early', [1]], ['made', [[1, 2]]], ['until', [[1, 2, 5, 7]]], ['until', [[1]]],
        ['drain', [[1, 2, 3]]], ['count', [3]], ['count', [1]], ['first', [[1, 20, 30]]], ['first', [[1, -1, 30]]], ['first', [[1]]],
        ['find', [[[1, 2], [3, 4]], 4]], ['find', [[[1]], 9]], ['settle', [{ a: null, b: 0, c: 'x' }]], ['settle', [{ a: 5, b: 'b', c: 0 }]],
        ['drop', [{ x: 1, y: 2 }]], ['seq', [[0]]], ['pick', ['a']], ['pick', ['b']], ['pick', ['z']], ['where', []], ['option', []],
        ['zone', []], ['time', [0]], ['escape', ['a b#1']], ['soon', [[1, 2]]], ['shadow', []], ['tagged', ['NODE']],
      ];
      const given = a => a === 'NODE' ? document.createElement('div') : structuredClone(a);
      const answer = async (lib, name, args) => {
        try { return JSON.stringify(await lib[name](...args.map(given))) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; }
      };
      const differ = [];
      // JSON.stringify collapses non-finite numbers to null. Compare the
      // actual values and array identities on both sides of the await.
      for (const value of ['bad', '42', NaN, Infinity, -Infinity, 0, null, undefined, [], [1], [-1]]) {
        const a = await js.numbers(value), b = await sej.numbers(value);
        if (a.length !== b.length || a.some((item, i) => !Object.is(item, b[i])))
          differ.push(['numbers', String(value), a, b]);
      }
      localStorage.setItem('unrelated', 'unchanged');
      try { sej.panel('unrelated', {}); differ.push(['undeclared preference']); } catch {}
      if (localStorage.getItem('unrelated') !== 'unchanged') differ.push(['unrelated key changed']);
      for (const input of [function hidden() {}, Object.create({ arguments: [] }),
        Object.defineProperty({}, 'arguments', { get() { throw Error('Getter must not run'); } })]) {
        try { sej.dataRecord(input); differ.push(['private field escaped']); }
        catch (error) { if (error.message !== 'Invalid page field') differ.push(['private field', error.message]); }
      }
      for (const [name, args] of cases) {
        const a = await answer(js, name, args), b = await answer(sej, name, args);
        if (a !== b) differ.push([name, JSON.stringify(args), a, b]);
      }
      let invoked = false;
      sej.service().write = () => { invoked = true; };
      try { sej.address(location.href); differ.push(['replaced writer accepted']); } catch {}
      if (invoked) differ.push(['changed method called']);
      if (JSON.stringify(js.called) !== JSON.stringify(sej.called)) differ.push(['called', '', JSON.stringify(js.called), JSON.stringify(sej.called)]);
      // The console console-view.js draws, as its JavaScript draws it: the catalogue, a capability with no drawing, its links read again.
      const [jsView, sejView, data] = await Promise.all([import('/circuit/console-view.js'), import('/sej/console-view.js'), import('/circuit/console-data.js')]);
      const sample = { id: 'linked', namespace: 'test:circuits', scenario: { id: 'turn' } };
      if (jsView.maintenanceLink(sample, 'a/b') !== sejView.maintenanceLink(sample, 'a/b')) differ.push(['maintenanceLink']);
      document.addEventListener('click', e => e.preventDefault());
      const facet = data.pages.catalogue.inputs.facet.options[0].id, look = data.pages.capability.inputs.look.options[0].id;
      function drive(lib) {
        const main = document.querySelector('main'), [bar, map, lens] = [0, 1, 2].map(() => main.appendChild(document.createElement('div')));
        const went = [], trailed = [], out = [];
        const view = lib.createConsole({ bar, map, lens, navigate: u => went.push(String(u)), linkFor: u => '/linked' + u.pathname + u.search, trail: steps => trailed.push(steps) });
        const snap = (name, value) => out.push([name, bar.innerHTML, map.innerHTML, lens.innerHTML, JSON.stringify(value ?? null), JSON.stringify(trailed.at(-1) ?? null), JSON.stringify(went)]);
        view.catalogue({}, { facet, page: 1, filter: '', shown: {} }, { typed: w => went.push('typed:' + w) });
        snap('catalogue');
        const a = lens.appendChild(document.createElement('a'));
        a.setAttribute('href', '?facet=' + facet + '&page=2');
        a.click();
        snap('clicked');
        const nodes = view.show({ cap: 'x', look, circuit: { views: {} }, choices: [] }, null, null);
        snap('show', nodes);
        view.rewrite(lens);
        snap('rewrite');
        for (const host of [bar, map, lens]) host.remove();
        return out;
      }
      const a = drive(jsView), b = drive(sejView);
      return { differ, count: cases.length + 1, views: a.length, viewsDiffer: a.filter((row, i) => JSON.stringify(row) !== JSON.stringify(b[i])).map(row => row[0]),
        drawnChars: a.reduce((n, row) => n + row[1].length + row[2].length + row[3].length, 0) };
    });
    t.diagnostic(result.count + ' calls of the forms compared; ' + result.views + ' console states, ' + result.drawnChars + ' characters drawn');
    assert.deepEqual(result.differ, []);
    assert.deepEqual(result.viewsDiffer, []);
    assert.ok(result.drawnChars > 1000);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
