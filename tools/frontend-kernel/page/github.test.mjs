import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom } from '../../../live-circuit/circuit/agent/js/project.js';
import { githubRequest, listRepository, githubSnapshot, matchingPage, entryOf, keepSnapshot } from '../../../live-circuit/circuit/agent/js/github-project.js';

const contract = JSON.parse(await readFile(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project.schema.json',import.meta.url)));
const owner = 'Source-Owner', name = 'Drawing', url = 'https://github.com/' + owner + '/' + name;
const commit = 'abc01234'.repeat(5), path = 'src/index.ts', text = 'export function size(x: number) { return x; }';
const digest = s => 'sha256:' + createHash('sha256').update(s).digest('hex');
const source = { capability:'read-public-source-file', repository:name, commit, path, text, digest:digest(text) };
const repo = { capability:'read-public-source-repository', by:'github-git-trees', id:name, commit, taken:'2026-12-20',
  files:['README.md','.github/workflows/test.js',path,'test/index.test.ts','dist/index.js','vitest.config.ts'],
  copied:[], types:{}, operations:[], sites:[] };
const caller = 'src/main.js';
const saved = { [path]:text, [caller]:'import { size } from "./index.js";\n', 'project.json':JSON.stringify({page:true,entry:caller}) };
const current = () => {};
const inventory = tree => async request => {
  assert.equal(request.subject,repo.capability);
  assert.deepEqual(request.input, {organization:owner, repository:name});
  return {runId:'inventory',output:tree};
};
// The two reads as project-start.js makes them: what the repository holds, then each script at that commit.
async function read({ file=source, tree=repo, ...options }={}) {
  const call = async address => {
    const query = new URL(address, 'https://platform.invalid');
    assert.equal(query.pathname, '/workspace/public-source-files');
    assert.deepEqual(Object.fromEntries(query.searchParams),{ organization:owner,repository:name,commit,path });
    return {status:200,body:file};
  };
  return githubSnapshot(await listRepository(url,inventory(tree)),{call, current, progress:()=>{}, ...options});
}

test('URL is a public repository reference, never a target, grant or branch', () => {
  for (const suffix of ['', '/', '.git', '.git/']) assert.deepEqual(githubRequest(url+suffix).input,{organization:owner,repository:name});
  for (const via of ['tree','commit']) assert.equal(githubRequest(url+'/'+via+'/'+commit).input.commit,commit);
  for (const bad of ['http://github.com/a/b','https://a@github.com/a/b','https://github.com.other/a/b','https://github.com/../b',
    'https://github.com/a/..',url+'/tree/main',url+'?access=1',url+'#branch',url+'/blob/path',url+'%2f..']) {
    assert.throws(()=>githubRequest(bad),/GITHUB_URL/);
  }
});

test('only verified source is imported and a compatible saved caller is separate and optional', async () => {
  const base = await read();
  assert.equal(base.entry, path);
  assert.deepEqual(Object.keys(base.files),[path,'project.json']);
  assert.deepEqual(base.github.sources,[{path,digest:source.digest}]);
  const page = await read({savedPage:async()=>({id:'my-page',files:saved})});
  assert.equal(page.entry,caller);
  assert.equal(page.github.pageFrom,'my-page');
  assert.equal(page.files[caller],saved[caller]);
  const sources = { [path]: text };
  assert.equal(matchingPage(saved,sources,repo.files),caller);
  assert.equal(matchingPage({...saved,[path]:text+' '},sources,repo.files),null);
  assert.equal(matchingPage({...saved,'other.ts':''},sources,repo.files),null);
  assert.equal(matchingPage(saved,sources,[...repo.files,caller]),null);
  assert.equal((await read({entry:path,savedPage:()=>assert.fail()})).entry,path);
});

test('explicit entries take precedence and ambiguous source roots stop', () => {
  const files = { 'src/main.ts':'', 'src/index.ts':'', 'other.mjs':'' };
  assert.equal(entryOf(files),'src/main.ts');
  assert.equal(entryOf(files,'other.mjs'),'other.mjs');
  assert.throws(()=>entryOf({...files,'src/main.js':''}),/GITHUB_ENTRY/);
  assert.throws(()=>entryOf({'a.ts':'','b.js':''}),/GITHUB_ENTRY/);
  assert.throws(()=>entryOf(files,'../other.mjs'),/GITHUB_ENTRY/);
});

test('the listing names the scripts, what stands beside them and a path that is unsafe, and tests and builds are left out',async()=>{
  const listed = await listRepository(url,inventory({...repo,files:[...repo.files,'src/index.html']}));
  assert.deepEqual([listed.paths,listed.beside,listed.unsafe,listed.inventory,listed.repo.commit],[[path],['src/index.html'],null,'inventory',commit]);
  const odd = 'src/size of.js';
  assert.equal((await listRepository(url,inventory({...repo,files:[path,odd]}))).unsafe,odd);
  assert.deepEqual((await listRepository(url,inventory({...repo,files:['README.md']}))).paths,[]);
});

test('inventory, paths, entry and exact bytes are fail-closed',async()=>{
  for (const file of [{...source,commit:'0'.repeat(40)},{...source,path:'src/other.ts'},{...source,text:text+' '}]) {
    await assert.rejects(read({file}),/INVALID_FILE_RESULT|DIGEST_MISMATCH/);
  }
  for (const tree of [{...repo,id:'other'},{...repo,files:[path,path]},{...repo,files:['a/../main.js']}]) await assert.rejects(read({tree}));
  await assert.rejects(listRepository(url,async()=>({runId:'inventory',output:{status:'REFUSED',code:'NOT_PERMITTED'}})),/NOT_PERMITTED/);
  await assert.rejects(read({entry:'unknown.ts'}),/GITHUB_ENTRY/);
  await assert.rejects(read({current:()=>{throw Error('left')},call:()=>assert.fail()}),/left/);
});

test('one saved edit restores exact source bytes, commit and entry',async()=>{
  const snapshot = await read(), store = [], D=dataOfKept(), id='project-id';
  const run=async request=>{
    store.push(request);
    return {runId:'edit-id',output:{status:'KEPT',command:request.subject,projectId:id,conversationId:'c-1'}};
  };
  const edits = await keepSnapshot(snapshot,id,{current,run});
  assert.deepEqual(store.map(x=>[x.subject,x.input.project,x.input.conversationId]),[['send-agent-message',id,null]]);
  assert.deepEqual(store[0].input.edit,edits);
  const {P,refused}=projectFrom({projectId:id,name:snapshot.name},foldEdits({},edits),contract,D.X.kernels);
  assert.deepEqual(refused,[]);
  assert.equal(P.texts[path],text);
  assert.deepEqual(JSON.parse(P.texts['project.json']),JSON.parse(snapshot.files['project.json']));
  assert.deepEqual([snapshot.entry,snapshot.github.commit],[path,commit]);
});

test('more than one save takes goes into the conversation the first one opened',async()=>{
  const files = Object.fromEntries(Array.from({length:150},(_,i)=>['src/'+i+'.js','export const n = '+i+';\n'])), store = [];
  const snapshot = {files,github:{organization:owner,repository:name,commit}};
  const run = conversationId => async request => {
    store.push(request.input);
    return {runId:'edit-id',output:{status:'KEPT',command:request.subject,conversationId}};
  };
  assert.equal((await keepSnapshot(snapshot,'p',{current,run:run('c-1')})).length,150);
  assert.deepEqual(store.map(x=>[x.edit.length,x.conversationId,x.project]),[[100,null,'p'],[50,'c-1',undefined]]);
  await assert.rejects(keepSnapshot(snapshot,'p',{current,run:run(null)}),/NOT_KEPT/);
});

test('a refused save is never taken as kept',async()=>{
  const snapshot=await read();
  const run=async request=>({runId:'p',output:{command:request.subject,status:'REFUSED',code:'NOT_PERMITTED'}});
  await assert.rejects(keepSnapshot(snapshot,'p',{current,run}),/NOT_PERMITTED/);
});
