import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { CIRCUIT } from '../compose.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { previewRun } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom, draftKey } from '../../../live-circuit/circuit/agent/js/project.js';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { entry, library, parameters } from './project.mjs';

const options = await parameters(), answer = await readPageProject(options);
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
  const edited = { ...running, ide: { ...running.ide, files: { ...P.texts, [entry]: '' } } };
  assert.equal(previewRun(D, edited).key, run.key);
  assert.notEqual(previewRun(D,F.apply(D,running,'run:go')).key,run.key);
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
