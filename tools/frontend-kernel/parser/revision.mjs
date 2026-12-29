// Build a release file for Revise its steps. No publication or activation.
// Execute the archive-verified local programs only, including the previous
// reader, and keep the active ordered inputs. New cases use packaged sources.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { closureOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { stepsOf } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { CIRCUIT } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { linkedReader, attachmentOf } from '../writing/linked.mjs';
import { checkParserProvider, checkParserCases } from './preflight.mjs';
import { providerPlan } from './binding.mjs';

export async function inputOf(root) {
  const held = await closureOf(root, async name => {
    const asset = CIRCUIT_FILES.get('/circuit/retirement/' + name) ?? CIRCUIT_FILES.get('/circuit/' + name);
    if (!asset) throw Error('Missing packaged file ' + name);
    // A page part served as SEJ is read from the code it was written from, where that is kept.
    const file = asset[0].endsWith('.sej.json') && existsSync(path.join(CIRCUIT, 'retirement', name)) ? 'retirement/' + name : asset[0];
    return (await readFile(path.join(CIRCUIT, file), 'utf8')).replaceAll('\r\n', '\n');
  });
  const [file, ...links] = [...held].map(([p, source]) =>
    attachmentOf({ name: (p === root ? 'circuit/' : 'client/') + p, path: p, source }));
  return { file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } };
}

// Catalogue cases must succeed end to end. Isolate the shell contract from
// the unrelated listeners and subsequent reads in a live page entry.
export function mountInput() {
  const file = (path,source) => attachmentOf({name:'client/'+path,path,source});
  return {file:file('entry.js',`import {mountShell} from './shell.js';
const shell = mountShell({});
const surface = document.createElement('div');
surface.className = 'surface';
surface.innerHTML = '<div class="app" aria-busy="true"></div><div class="pop" role="tooltip" hidden></div>';
shell.page.append(surface);`),
    links:[file('shell.js','export function mountShell(){ return { page:document.createElement("div") }; }')],
    frontend:{includeSource:false,model:{names:{},types:{},failures:[]}}};
}

export function intervalInput() {
  const source = `let count = 0;
const handle = setInterval(() => { count++; if (count === 2) clearInterval(handle); }, 10);
export function ticks() { return count; }`;
  return {file:attachmentOf({name:'client/interval.js',path:'interval.js',source}),links:[],
    frontend:{includeSource:false,model:{names:{},types:{},failures:[]}}};
}

// Both sides of a project link have to qualify. Source spans stay in the
// TypeScript file and the import names its JS output without producing it.
export function pageInputs() {
  const file = (path, source) => attachmentOf({ name: path, path, source });
  const library = file('src/shape.ts', `export type Target = string | SVGElement;
export function paint(target: Target, fill: string) {
  const node = typeof target === 'string' ? document.querySelector(target) as SVGElement | null : target;
  if (!node) return false;
  node.setAttribute('fill', fill);
  return true;
}`);
  const entry = file('src/main.js', `import { paint } from './shape.js';
const button = document.createElement('button');
button.addEventListener('click', () => paint('#shape', 'red'));
document.body.append(button);`);
  const frontend = { includeSource:false, model:{names:{},types:{},failures:[]} };
  return [{ file: library, links: [], frontend }, { file: entry, links: [library], frontend }];
}

export function repairInputs() {
  const make=(path,source)=>attachmentOf({name:'client/'+path,path,source});
  const example=(source,links=[])=>({file:make('main.js',source),links,
    frontend:{includeSource:false,model:{names:{},types:{},failures:[]}}});
  return [
    example(`export class Counter {
      constructor(n) { this.n=n; }
      step() { this.n+=1; return this.n; }
    }
    export function* count(c) { for(const n of [1,2]) yield c.step(); return 7; }
    export function* carry(c) { const first=yield 0; yield first; return yield* count(c); }`),
    example(`export function copy(node,format,data) { node.innerHTML=format(data); }
      export function same(a,b){return a.constructor===b.constructor;}
      export function show(){return NodeFilter.SHOW_TEXT;}
      export function log(e){console.error(e);}
      export function rethrow(){return e=>{throw e;};}
      export function edit(){return document.execCommand('copy');}`),
    example(`import {odd} from './other.js';export function even(n){return n===0 ? true : odd(n-1)}`,
      [make('other.js',`import {even} from './main.js';export function odd(n){return n===0 ? false : even(n-1)}`)]),
    example(`let answer;
      if (document) { answer=read(); function read() {return document.title;} }
      export function result(){return answer;}`),
    example(`const store='sfx-workspace-reads';
      export function clear(){return caches.delete(store);}
      export function read(id){return localStorage.getItem(\`sfx.project.\${id}.draft\`);}`),
    example(`import './setup.js'; export function title(){return document.title;}`,
      [make('setup.js',`document.title='Ready';`)])
  ];
}

export async function revisionOf(active, selection) {
  const command = 'parse-frontend-syntax', entry = active.originals.get(command);
  const steps = structuredClone(stepsOf(entry.document));
  const settings = steps[0].configuration.expression.fields.request.else.values[1];
  const serving = await linkedReader({ revision: settings.value.authority.revision });
  assert.equal(hash(steps[1].configuration), hash(serving.step), 'Unexpected serving step');
  assert.equal(hash(settings.value), hash(serving.declared), 'Unexpected serving rules');
  const reader = await linkedReader({ admit: [serving.bundleDigest] });
  // A prepared transition may already admit both programs. Rebuilding
  // mapping-only changes must verify that exact dependency as well as the
  // active bytes. Never accept an arbitrary provider during a retry.
  const prepared = hash(selection.selected.declaration.semantics)===hash(reader.dependency);
  checkParserProvider(prepared ? reader : serving, serving.program, selection);
  const replay = reader => root => {
    const { request } = evaluate(steps[0].configuration.expression, { root, input: root });
    const input = reader.readPrepared(structuredClone(request));
    return evaluate(steps[2].configuration.expression, { root, input });
  };
  checkParserCases(entry.fixtures, replay(serving));
  assert.ok(reader.declared.authority.revision > serving.declared.authority.revision, 'No newer revision');
  settings.value = reader.declared;
  steps[1].configuration = reader.step;
  const inputs = entry.fixtures.map(f => f.input);
  for (const path of ['download.js', 'sql/sql-text.js', 'live-watch.js', 'workbench/js/draw.js',
    'sej/js/splitter.js', 'objective-run.js']) {
    const candidate = await inputOf(path);
    if (!inputs.some(x => hash(x) === hash(candidate))) inputs.push(candidate);
  }
  const mount = mountInput();
  if (!inputs.some(x => hash(x) === hash(mount))) inputs.push(mount);
  const interval = intervalInput();
  if (!inputs.some(x => hash(x) === hash(interval))) inputs.push(interval);
  for (const candidate of [...repairInputs(), ...pageInputs()]) {
    const result=reader.read(candidate);
    assert.deepEqual(result.written.holes,[]);
    assert.deepEqual(result.links,[]);
    if (!inputs.some(x=>hash(x)===hash(candidate))) inputs.push(candidate);
  }
  const cases = inputs.map(input => ({ input, expected: replay(reader)(input) }));
  checkParserCases(cases, replay(reader));
  const release = { command, basis: active.catalogDigest, steps, cases };
  const id = reader.entry.providerProfileId;
  providerPlan(reader);
  return { release, id, reader, report: { command, generation: active.manifest.generation, basis: active.catalogDigest,
    provider: selection.provider.digest, serving: serving.bundleDigest, program: reader.bundleDigest,
    revision: reader.declared.authority.revision, cases: cases.length, bytes: Buffer.byteLength(JSON.stringify(release)),
    stepsDigest: hash(steps), casesDigest: hash(cases) } };
}
