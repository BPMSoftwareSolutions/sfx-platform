import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { experience } from '../js/run-experience.js';
import { projectPath, sourceArchive } from '../js/application-source.js';
import { openSourceTree } from '../js/application.js';

const library = JSON.parse(CIRCUIT_FILES.get(experience.download.library)[2]);

// Resolve static and dynamic imports from the distribution alone, including
// JSON modules whose paths are computed by the different data registries.
test('the extracted application imports without the checkout or the hosted project',async t=>{
  const origin = 'https://source.invalid';
  const loader = `
    let files;
    export function initialize(data) { files = data; }
    export function resolve(specifier,context,next) {
      if (!specifier.startsWith('${origin}/') && !context.parentURL?.startsWith('${origin}/')) return next(specifier,context);
      const url = new URL(specifier,context.parentURL);
      if (url.origin !== '${origin}' || !Object.hasOwn(files,url.pathname)) throw Error('Missing module '+url.href);
      return {url:url.href,shortCircuit:true};
    }
    export function load(url,context,next) {
      if (!url.startsWith('${origin}/')) return next(url,context);
      const path = new URL(url).pathname;
      return {format:path.endsWith('.json')?'json':'module',source:files[path],shortCircuit:true};
    }
  `;
  register('data:text/javascript,'+encodeURIComponent(loader),{parentURL:import.meta.url,data:library});
  t.mock.method(globalThis,'fetch',async url=>{
    const path = new URL(url,origin).pathname;
    assert.ok(Object.hasOwn(library,path),path);
    return new Response(library[path]);
  });
  const entry = await import(origin+'/circuit/agent/js/application.js');
  assert.equal(typeof entry.openSourceTree,'function');
  const renderer = await import(origin+'/circuit/experience.js');
  assert.equal(typeof renderer.createExperience,'function');
});

test('application-source-tree ships a complete registered module closure without session data',()=>{
  for (const path of [experience.application.path,'/circuit/agent/js/application.js','/circuit/experience.js',
    '/circuit/experience.css','/circuit/experience-document.sej.json','/circuit/agent/frontend/data/project-behavior.json',
    '/circuit/agent/frontend/data/interface/run-project.v1.feature']) assert.ok(library[path],path);
  for (const [path,source] of Object.entries(library)) {
    assert.ok(path.startsWith('/circuit/') && CIRCUIT_FILES.has(path),path);
    if (!path.endsWith('.js') && !path.endsWith('.mjs')) continue;
    for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]((?:\.{1,2}\/|\/circuit\/)[^'"]+)['"]/g)) {
      const dependency = new URL(match[1],'https://local.invalid'+path).pathname;
      assert.ok(library[dependency],path+' · '+dependency);
    }
  }
});

test('download preserves exact source bytes, paths and tar checksums',async()=>{
  const files = new Map(Object.entries(library).map(([k,v])=>[k.slice(1),v]));
  const buffer = Buffer.from(await sourceArchive(files).arrayBuffer());
  let offset = 0;
  for (const [path,source] of files) {
    const h = buffer.subarray(offset,offset+512);
    const field = (start,length)=>h.toString('ascii',start,start+length).split('\0')[0];
    assert.equal([field(345,155),field(0,100)].filter(Boolean).join('/'),path);
    assert.equal(field(156,1),'0');
    const checksum = parseInt(field(148,8),8);
    assert.equal(h.reduce((sum,x,i)=>sum+(i>=148 && i<156?32:x),0),checksum);
    const size = parseInt(field(124,12),8);
    assert.equal(buffer.toString('utf8',offset+512,offset+512+size),source,path);
    offset += 512 + Math.ceil(size/512)*512;
  }
  assert.deepEqual(buffer.subarray(offset),Buffer.alloc(1024));
});

test('source export excludes history, unrelated files and traversal and fails before API reads on drift',async()=>{
  for (const path of ['evidence/attempts.json','scenarios/providers.json','notes.txt','../session.json','features/../history','features/./a','/project.json'])
    assert.throws(()=>projectPath(path));
  assert.throws(()=>sourceArchive(new Map([['../bad','']])));
  const index = {project:'00000000-0000-0000-0000-000000000001',files:[{path:'project.json',digest:'changed'}]};
  await assert.rejects(openSourceTree(async path=>path === '/'+experience.download.index?JSON.stringify(index):'{}',
    async()=>assert.fail('Unexpected workspace read')),/changed project source/);
});
