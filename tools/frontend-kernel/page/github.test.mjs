import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import { initial, targets, viewHtml } from '../../../live-circuit/circuit/agent/js/frontend.js';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';
import { projectFrom } from '../../../live-circuit/circuit/agent/js/project.js';
import { githubRequest, githubSnapshot, matchingPage, entryOf, saveSnapshot, checkSnapshot } from '../../../live-circuit/circuit/agent/js/github-project.js';

const contract = JSON.parse(await readFile(new URL('../../../live-circuit/circuit/agent/frontend/contracts/project.schema.json',import.meta.url)));
const owner = 'Source-Owner', name = 'Drawing', url = 'https://github.com/' + owner + '/' + name;
const commit = 'abc01234'.repeat(5), path = 'src/index.ts', text = 'export function size(x: number) { return x; }';
const digest = s => 'sha256:' + createHash('sha256').update(s).digest('hex');
const source = { capability:'read-public-source-file', repository:name, commit, path, text, digest:digest(text) };
const repo = { capability:'read-public-source-repository', by:'github-git-trees', id:name, commit, taken:'2026-12-20',
  files:['README.md','.github/workflows/test.js',path,'test/index.test.ts','dist/index.js','vitest.config.ts'],
  copied:[], types:{}, operations:[], sites:[] };
const index = { contractId:'host-catalog-list.v1', revision:'94@'+digest('manifest'), operations:[],
  capabilities:[source.capability,repo.capability,'arrange-agent-conversation','send-agent-message','parse-frontend-syntax'] };
const caller = 'src/main.js';
const saved = { [path]:text, [caller]:'import { size } from "./index.js";\n', 'project.json':JSON.stringify({page:true,entry:caller}) };
const current = () => {};
function read({ file=source, tree=repo, catalogue=index, ...options }={}) {
  const call = async address => {
    if (address === '/workspace/host-catalog/index') return {status:200,body:catalogue};
    const query = new URL(address, 'https://platform.invalid');
    assert.equal(query.pathname, '/workspace/public-source-files');
    assert.deepEqual(Object.fromEntries(query.searchParams),{ organization:owner,repository:name,commit,path });
    return {status:200,body:file};
  };
  const run = async request => {
    assert.equal(request.subject,repo.capability);
    assert.deepEqual(request.input, {organization:owner, repository:name});
    return {runId:'inventory',output:tree};
  };
  return githubSnapshot({url, call, run, current, progress:()=>{}, ...options});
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

test('inventory, publication, paths, entry and exact bytes are fail-closed',async()=>{
  for (const file of [{...source,commit:'0'.repeat(40)},{...source,path:'src/other.ts'},{...source,text:text+' '}]) {
    await assert.rejects(read({file}),/INVALID_FILE_RESULT|DIGEST_MISMATCH/);
  }
  for (const tree of [{...repo,id:'other'},{...repo,files:[]},{...repo,files:[path,path]},{...repo,files:['a/../main.js']},
    {...repo,files:Array.from({length:99},(_,i)=>i+'.js')}]) await assert.rejects(read({tree}));
  await assert.rejects(read({catalogue:{...index,capabilities:[repo.capability]}}),/UNPUBLISHED/);
  await assert.rejects(read({entry:'unknown.ts'}),/GITHUB_ENTRY/);
  await assert.rejects(read({current:()=>{throw Error('left')},run:()=>assert.fail()}),/left/);
});

test('one saved edit restores exact source bytes, commit and entry before a run',async()=>{
  const snapshot = await read(), store = [], D=dataOfKept();
  const run=async request=>{
    store.push(request);
    return {runId:store.length===1?'project-id':'edit-id',output:{status:'KEPT',command:request.subject,project:request.input.project}};
  };
  const id = await saveSnapshot(snapshot,{current,run,color:'blue',progress:()=>{}});
  assert.deepEqual(store.map(x=>x.subject),['arrange-agent-conversation','send-agent-message']);
  assert.equal(store[1].input.project,id);
  const files = foldEdits({},store[1].input.edit);
  const {P,refused}=projectFrom({projectId:id,name:snapshot.name},files,contract,D.X.kernels);
  assert.deepEqual(refused,[]);
  assert.equal(P.texts[path],text);
  checkSnapshot(snapshot,P,P.texts);
  assert.throws(()=>checkSnapshot(snapshot,P,{...P.texts,[path]:'edited'}),/GITHUB_CHANGED/);
  D.places={projects:[]}; D.projects[id]=P; D.adds=true; D.reads=true;
  const picker=initial(D,{screen:'ide'}), screen=initial(D,{screen:'ide',project:id});
  assert.ok(targets(D,picker).has('github:run'));
  assert.match(viewHtml(D,picker),/GitHub repository URL/);
  assert.ok(targets(D,screen).has('github:toggle'));
  assert.match(viewHtml(D,screen),/Source-Owner\/Drawing · abc01234/);
  D.github={open:true};
  assert.ok(targets(D,screen).has('github:run'));
  assert.match(viewHtml(D,screen),/Import and run/);
});

test('refused creation or persistence never enables a conversion',async()=>{
  const snapshot=await read();
  for (const command of ['arrange-agent-conversation','send-agent-message']) {
    const run=async request=>({runId:'p',output:{command:request.subject,project:request.input.project,status:request.subject===command?'REFUSED':'KEPT',code:'NOT_PERMITTED'}});
    await assert.rejects(saveSnapshot(snapshot,{current,run,color:'blue',progress:()=>{}}),/NOT_PERMITTED/);
  }
});
