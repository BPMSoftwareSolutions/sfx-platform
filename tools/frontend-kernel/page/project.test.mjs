import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { CIRCUIT } from '../compose.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { previewRun, ideSej, here } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom, draftKey } from '../../../live-circuit/circuit/agent/js/project.js';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { pagePolicy } from '../../../live-circuit/circuit/kernel/js/page-policy.js';
import { entry, library, parameters } from './project.mjs';

const options = await parameters(), answer = await readPageProject(options);
test('the drawing entry becomes a closed graph with all gesture handlers on node-page', async () => {
  const text = await readFile(new URL('editor/main.js', import.meta.url), 'utf8');
  const revision = await readPageProject({ ...options, files: { ...options.files, [entry]: text } });
  assert.deepEqual(revision.readings.map(r => r.path), [library, entry]);
  assert.deepEqual(revision.written.holes, []);
  assert.deepEqual(Object.keys(revision.page.modules.at(-1).written.original.out), ['saveDrawing','openDrawing']);
  for (const handler of ['start','drag','finish','container','shape','select','nudge']) {
    assert.ok(revision.written.sources['src-main-' + handler],handler);
  }
  assert.deepEqual(revision.page.modules.at(-1).written.controller.bindings.map(x => x.name), ['setAttrs','translate']);
  assert.equal(JSON.stringify(revision.page).includes(text), false);
});

test('pointer and matrix reads apply only to their native objects and capture is tied to the current press', () => {
  class Element {}
  class SVGGraphicsElement extends Element {}
  class PointerEvent {}
  class DOMMatrixReadOnly {}
  const document = {body: new Element()};
  const policy = pagePolicy({ Element, SVGGraphicsElement, PointerEvent, DOMMatrixReadOnly, document });
  const svg = Object.assign(new SVGGraphicsElement(), {namespaceURI:'http://www.w3.org/2000/svg',localName:'svg'});
  const pointer = Object.assign(new PointerEvent(), {type:'pointerdown', target:svg, pointerId:42});
  const cb = () => {}, listeners = new WeakSet([cb]);
  const check = q => policy.check(q, x=>x, x=>x, listeners);
  const call = (name,...args) => check({action:'method',receiver:svg,name,args});
  const read = (receiver,name) => check({action:'read',receiver,name});
  call('addEventListener','pointerdown',cb);
  assert.throws(()=>call('setPointerCapture',42),/PAGE_METHOD/);
  policy.reset(pointer);
  call('setPointerCapture',42);
  call('getScreenCTM');
  read(pointer,'clientX');
  read(new DOMMatrixReadOnly(),'a');
  assert.throws(()=>call('setPointerCapture',41),/PAGE_METHOD/);
  policy.reset({type:'pointerup'});
  assert.throws(()=>call('setPointerCapture',42),/PAGE_METHOD/);
  assert.throws(()=>read({clientX:0},'clientX'),/PAGE_READ/);
  assert.throws(()=>read({a:0},'a'),/PAGE_READ/);
  assert.throws(()=>read(document.body,'parentElement'),/PAGE_READ/);
  assert.throws(()=>call('addEventListener','pointermove',()=>{}),/PAGE_METHOD/);
  assert.throws(()=>call('addEventListener','message',cb),/PAGE_METHOD/);
  assert.throws(()=>call('setAttribute','cursor','url(remote)'),/PAGE_METHOD/);
  for (const name of ['style','onpointerdown','href']) assert.throws(()=>call('setAttribute',name,'x'),/PAGE_METHOD/);
});

test('the original TypeScript and its JS consumer run as a closed page revision in the IDE', () => {
  assert.deepEqual(answer.readings.map(r => r.path), [library, entry]);
  assert.equal(Object.keys(answer.written.sources).length, 8);
  assert.equal(answer.page.authority.revision, 40);
  for (const line of [13, 17]) assert.ok(answer.written.trace['src-main-on-line-' + line].some(f => f.line === line && f.file === entry));
  assert.ok(!JSON.stringify(answer.page).includes('Tiny SVG DOM manipulation helpers'));
});
test('the IDE opens silently, runs only on request, pins edits and restarts on a second press', async () => {
  const D = dataOfKept();
  const schema = JSON.parse(await readFile(resolve(CIRCUIT, 'agent/frontend/contracts/project.schema.json')));
  const { P, refused } = projectFrom({projectId:'tiny', name:'Tiny'}, options.files, schema, D.X.kernels);
  assert.deepEqual(refused, []);
  D.projects[P.id] = P;
  D.reads = true;
  const S = F.initial(D, { screen: 'ide', project: P.id });
  assert.equal(previewRun(D,S), null);
  assert.match(F.viewHtml(D,S), /src\/index.ts/);
  const changed = { ...P.texts, [entry]: 'import "./missing.js";' };
  D.drafts = { [draftKey(P, changed)]: { unserved: true, code: 'INCOMPLETE_PAGE_MODULE' } };
  assert.match(F.viewHtml(D, { ...S, ide: { ...S.ide, files: changed } }), /INCOMPLETE_PAGE_MODULE/);
  D.drafts = { [draftKey(P, P.texts)]: answer };
  const running = F.apply(D, { ...S, ide: {...S.ide} }, 'run:go');
  const run = previewRun(D, running);
  assert.equal(run.page, answer.page);
  assert.match(F.viewHtml(D,running), /Running revision 1/);
  const d = {name:'Copy',choice:'One',dirty:true};
  const withDrawing = { ...running, ide:{...running.ide,run:{...running.ide.run,drawing:d}} };
  D.drawingFiles.set('One','unexposed drawing data');
  assert.doesNotMatch(F.viewHtml(D,running), /Save drawing/);
  const html = F.viewHtml(D,withDrawing);
  assert.match(html,/Save drawing/);
  assert.match(html,/Open drawing/);
  assert.match(html,/<option selected>One<\/option>/);
  assert.doesNotMatch(html,/unexposed drawing data/);
  assert.ok(F.targets(D,withDrawing).has('drawing:open'));
  assert.equal(previewRun(D,withDrawing).key,run.key);
  const edited = { ...running, ide: { ...running.ide, files: { ...P.texts, [entry]: '' } } };
  assert.equal(previewRun(D, edited).key, run.key);
  assert.notEqual(previewRun(D,F.apply(D,running,'run:go')).key,run.key);
});
test('the board downloads the circuit it shows, and every circuit of its side, as SEJ', async () => {
  const D = dataOfKept();
  const schema = JSON.parse(await readFile(resolve(CIRCUIT, 'agent/frontend/contracts/project.schema.json')));
  const { P } = projectFrom({ projectId: 'tiny', name: 'Tiny' }, options.files, schema, D.X.kernels);
  D.projects[P.id] = P;
  D.reads = true;
  // A draft no reading has answered has no circuit, so it offers neither download (files of its own: readings are kept by draft).
  const { P: U } = projectFrom({ projectId: 'unread', name: 'Unread' }, { ...options.files, [entry]: `${options.files[entry]}\n// not read yet\n` }, schema, D.X.kernels);
  D.projects[U.id] = U;
  const unread = F.initial(D, { screen: 'ide', project: U.id });
  assert.ok(here(D, unread).unread);
  for (const t of ['sej:one', 'sej:all']) assert.ok(!F.targets(D, unread).has(t), t);
  assert.equal(ideSej(D, unread, 'one'), null);
  assert.equal(ideSej(D, unread, 'all'), null);
  D.drafts = { [draftKey(P, P.texts)]: answer };
  const S = F.initial(D, { screen: 'ide', project: P.id }), html = F.viewHtml(D, S), shown = here(D, S).source;
  const check = options.contract.forRevision(answer.page.modules.at(-1).written.n);
  for (const t of ['sej:one', 'sej:all']) { assert.ok(F.targets(D, S).has(t), t); assert.match(html, new RegExp(`data-t="${t}"`)); }
  // One circuit: the one the board shows, as the SEJ source the reading wrote, held to the source profile.
  const one = ideSej(D, S, 'one');
  assert.equal(one.file, `${shown}.sej.json`);
  assert.deepEqual(JSON.parse(one.text), answer.written.sources[shown]);
  assert.deepEqual(check(JSON.parse(one.text), 'source'), []);
  // Every circuit: each module's written SEJ as the preview runs it, named by the side the board shows.
  const all = ideSej(D, S, 'all'), doc = JSON.parse(all.text);
  assert.equal(all.file, `${P.slug ?? P.id}.draft.sej.json`);
  assert.equal(doc.digest, here(D, S).B.digest);
  assert.deepEqual(doc.modules, answer.page.modules);
  const circuits = doc.modules.flatMap((m) => Object.values(m.written.sources));
  assert.equal(circuits.length, Object.keys(answer.written.sources).length);
  for (const src of circuits) assert.deepEqual(check(src, 'source'), [], src.id);
  // Once it runs, the board shows the revision, and the file says which.
  const running = F.apply(D, { ...S, ide: { ...S.ide } }, 'run:go');
  assert.equal(ideSej(D, running, 'all').file, `${P.slug ?? P.id}.revision-1.sej.json`);
  assert.deepEqual(JSON.parse(ideSej(D, running, 'all').text).modules, answer.page.modules);
});
test('missing, untrusted and unrepresentable modules stop before launch', async () => {
  for (const files of [{ [entry]: options.files[entry] }, { ...options.files, [library]: 'export enum Color { Red }' },
    { [entry]: 'document.body.innerHTML = "html";' }, { [entry]: 'fetch("/workspace");' }]) {
    await assert.rejects(readPageProject({ ...options, files }));
  }
  for (const change of [a => a.reading.digest = '', a => a.written.controller.bindings[0].digest = '',
    a => a.written.decision.digest = '', a => a.written.holes.push({})]) {
    await assert.rejects(readPageProject({ ...options, invoke: async input => {
      const r = await options.invoke(input); change(r.output); return r;
    } }));
  }
});

test('the TypeScript grammar keeps source lines, refuses runtime syntax and respects older pinned readers', async () => {
  const file = source => options.attach('src/methods.ts', source);
  const read = async (source, revision) => (await options.invoke({ file:file(source), links:[],
    frontend:{ includeSource:false, model:{names:{},types:{},failures:[]}, revision } })).output;
  const typed = 'interface Box { x: number }\nexport function get(box: Box): number { return box.x!; }';
  const result = await read(typed, 40);
  assert.equal(result.status, 'WRITTEN');
  assert.deepEqual(result.written.holes, []);
  assert.ok(Object.values(result.written.trace).flat().some(record => record.line === 2));
  for (const example of ['export enum Color { Red }', 'export namespace Space { export const n=1 }',
    'export class Box { constructor(public x:number) {} }']) {
    assert.equal((await read(example,40)).code, 'INVALID_SYNTAX');
  }
  assert.equal((await read(typed,39)).code, 'INVALID_SYNTAX');
});
