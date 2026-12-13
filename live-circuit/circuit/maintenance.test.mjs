import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { catalogueMatches, circuitParts, draftScope, readTrail, sectionsFor, stage } from './maintenance-model.mjs';
import { scenarioConsole } from './console-scene.js';
import { components, traceOf, runOf, executionsOf } from './console-layout.js';
import { runsDocument, workDocument, catalogueDocument } from './console-documents.js';
import { V, C, contracts } from './console-data.js';
import { problems } from './contract-check.js';
import { resolve } from './console-blocks.js';
import { CIRCUIT_FILES } from './web-assets.mjs';

test('folded pages retain the captured operation and provider identities', async () => {
  const deck = JSON.parse(await readFile(new URL('../../docs/replay-timing-fidelity/scene.json',import.meta.url)));
  const {pages,parts,related} = circuitParts(deck);
  assert.equal(pages.length,2);
  assert.deepEqual(new Set(pages.flatMap(p => p.ids)),new Set(deck.nodes.filter(n => n.kind === 'operation').map(n => n.id)));
  for (const {slide} of pages) for (const {operationId,providerId} of slide.blueprint.providerPorts) {
    assert(related(operationId).includes(parts.get(providerId)));
    assert(related(providerId).includes(parts.get(operationId)));
  }
});

test('a repeated label never creates an inferred link or merges operations', () => {
  const model = circuitParts({nodes:[{id:'a',kind:'operation',label:'Same'},{id:'b',kind:'operation',label:'Same'}]});
  assert.equal(model.groups.get('operation').length,2);
  assert.deepEqual(model.related('a'),[]);
  assert.deepEqual(circuitParts(null).pages,[]);
});

// Retained API evidence: the scenario reads the desktop check also serves, one of them with operations whose
// binding it does not publish. Every expectation below is read from the console's data (views.json kinds,
// views and traces), the contracts or the read itself.
const reads=['replay-timing-fidelity','ui-landing-acceptance'];
const retained=async name=>JSON.parse(await readFile(new URL('../../docs/'+name+'/scene.json',import.meta.url)));

for(const name of reads) test(name+': every declared component kind and every view is drawn from the capability document its read adapts', async () => {
  const deck=await retained(name),scene=scenarioConsole(deck);
  const runs=runsDocument(scene.cap.id,[]),work=workDocument(scene.cap.id,[],C.words['change-note']);
  const levels=components(scene.cap,runs,work);
  for(const kind of Object.keys(V.kinds)) assert(levels[kind+'-1'],'the '+kind+' level is drawn');
  for(const [key,id] of scene.scenes) assert(deck.nodes.some(n=>n.id===id) || deck.observationMap.boundaries.some(b=>JSON.stringify(b).includes(JSON.stringify(id))),key+' stands for a published scene node');
  for(const look of Object.keys(V.views)) {
    const drawing=scene.drawing(look,runs);
    assert.equal(scene.drawing(look,runs),drawing);
    assert(drawing.nodes.length>0);
    for(const node of drawing.nodes) {
      if(!node.part) assert.equal(scene.evidenceId(node),null,node.id+' is navigation only');
      const q=new URLSearchParams(node.href);
      if(q.has('at')) assert(levels[q.get('at')+'-'+(q.get('n') || 1)],node.href);
    }
  }
  // A fact the read does not carry is named unread with a reason the console has words for, and holds null.
  for(const [at,reason] of Object.entries(scene.cap.unread)) {
    assert(C.unread[reason],at+' says why');
    const value=at.split('/').slice(1).reduce((v,k)=>Array.isArray(v) && !/^[0-9]+$/.test(k) ? v.map(x=>x?.[k]) : v?.[k],scene.cap);
    assert([value].flat().every(v=>v===null),at+' holds null');
  }
});

test('a read with no published boundary draws no circuit', () => assert.throws(()=>scenarioConsole({}),/boundary/));

for(const name of reads) test(name+': each view routes the dot and lights every run state along the trace its data declares', async () => {
  const deck=await retained(name),scene=scenarioConsole(deck),cap=scene.cap,ops=cap.authority.operations,N=ops.length;
  const timed=n=>Object.fromEntries(ops.slice(0,n).map(o=>[o.name,1]));
  const success=cap.then.variants.find(v=>v.classification==='success'),failure=cap.then.variants.find(v=>v.classification==='failure');
  const states=[{state:'completed',operations:timed(N),outcome:success.id},
    {state:'failed',operations:timed(N),outcome:failure.id,failure:{operation:ops[N-1].name,code:failure.id,words:failure.id}},
    {state:'failed',operations:timed(2),failure:{operation:ops[1].name,code:'STOPPED',words:'stopped'}},
    {state:'running',operations:timed(2),steps:3}];
  // A light's class at a moment of the dot's clock, as SVG's discrete animation sets it.
  const classAt=(l,t)=>{ const k=l.keyTimes.split(';').map(Number); return l.values.split(';')[k.findLastIndex(x=>x<=t)]; };
  for(const run of states) {
    const runs=runsDocument(cap.id,[{id:'retained-'+run.state,how:run.state,source:'retained',...run}]),R=runOf(cap,runs.runs[0]);
    const reached=run.state==='running' ? run.steps : run.failure ? ops.findIndex(o=>o.name===run.failure.operation)+1 : N;
    const views={};
    for(const look of Object.keys(V.views)) {
      const drawing=scene.drawing(look,runs),t=traceOf(look,drawing,runs.runs[0],R,N,executionsOf(cap,null));
      assert(t?.trace.d.startsWith('M'),look+' '+run.state+' has a route');
      assert.deepEqual(t.trace.marks.steps.map(m=>m.step),Array.from({length:reached},(_,i)=>i+1),look+' '+run.state+' marks each step reached');
      assert(t.lights.length>0 && t.lights.every(l=>l.values.split(';').length===l.keyTimes.split(';').length),look+' '+run.state+' lights its parts');
      // Where a run clock places the dot at a step, the part under it is lit as current.
      for(const m of t.trace.marks.steps) assert(t.lights.some(l=>classAt(l,m.t).includes('cm-lt-current')),look+' '+run.state+' step '+m.step+' is lit where the dot stands');
      Object.assign(drawing,t);views[look]=drawing;
    }
    // What the engine draws holds the circuit contract: every view with its route and lights, and every component.
    const circuit={$schema:'contracts/circuit.schema.json',capability:cap.id,read:{},tool:'live-circuit/circuit/console-layout.js',views,
      components:components(cap,runs,workDocument(cap.id,[],C.words['change-note']))};
    assert.deepEqual(problems(contracts.get(circuit.$schema),circuit),[],run.state);
  }
});

test('workspace references keep nested lookups, optional values and literal read text separate',()=>{
  const s={inputs:{at:'operation',n:1},levels:{'operation-1':{title:'{@inputs/n}',count:0}}};
  assert.equal(resolve('@levels/{@inputs/at}-{@inputs/n}?/count',s),0);
  assert.equal(resolve('Title {@levels/{@inputs/at}-{@inputs/n}/title}',s),'Title {@inputs/n}');
  assert.equal(resolve('@levels/missing?/title',s),undefined);
});

test('drill links retain punctuation and reject malformed trails', () => {
  const trail = [['part','a/b?c & d'],['row','α','0'],['field','name']];
  assert.deepEqual(readTrail(new URLSearchParams({trail:JSON.stringify(trail)})),trail);
  for (const bad of ['{','null','{}','[1]','[["field",{}]]']) assert.deepEqual(readTrail(new URLSearchParams({trail:bad})),[]);
});

test('drafts survive rereading a pinned revision and stay separate across selections', () => {
  const state = {namespace:'n',capability:'a',document:{capabilityVersionPk:1},serial:1};
  const key = (s=state,d='digest',id='root') => draftScope(s,{snapshotDigest:d},{id});
  assert.equal(key(),key({...state,serial:2}));
  for (const other of [key({...state,namespace:'x'}),key({...state,capability:'b'}),key({...state,document:{capabilityVersionPk:2}}),key(state,'changed'),key(state,'digest','child')])
    assert.notEqual(key(),other);
});

test('one proposal per target, preserving null, false and zero, with undo on restoration', () => {
  const changes = new Map(), target = ['section','0','field'];
  stage(changes,target,null,false,[],'Field');
  stage(changes,target,null,0,[],'Field');
  assert.equal(changes.size,1);
  assert.equal([...changes.values()][0].before,null);
  assert.equal([...changes.values()][0].after,0);
  stage(changes,target,null,null,[],'Field');
  assert.equal(changes.size,0);
});

test('declared coordinates take precedence and unknown groups remain reachable', () => {
  const nodes = new Map([['x',{node:'x.a',coordinate:'y'}],['z',{node:'z.b'}]]);
  assert.deepEqual(sectionsFor({nodes},'y'),[nodes.get('x')]);
  assert.deepEqual(sectionsFor({nodes},'z'),[nodes.get('z')]);
});

test('web and native packaging serve every module and stylesheet the Explorer page reaches', async () => {
  // Read from the page and its modules, not listed here: every local import, followed from explorer.js.
  const page = await readFile(new URL('./explorer.html', import.meta.url), 'utf8');
  for (const [, route] of page.matchAll(/(?:href|src)="(\/circuit\/[^"?#]+)"/g)) assert(CIRCUIT_FILES.has(route), route);
  const seen = new Set(), queue = ['explorer.js'];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    const asset = CIRCUIT_FILES.get('/circuit/' + file);
    assert.ok(asset, file + ' is served');
    const [stored, type, adapter] = asset;
    if (adapter) {
      assert.match(type, /^text\/javascript\b/);
      assert.equal(stored, file.replace(/\.js$/, '.sej.json'));
      assert.equal(CIRCUIT_FILES.get('/circuit/' + stored)?.[0], stored);
      assert.match(adapter.toString(), /\b(?:bootDocument|startDocument)\(/);
      assert.ok(adapter.includes(JSON.stringify('/circuit/' + stored)));
      const bundle = JSON.parse(await readFile(new URL(stored, import.meta.url), 'utf8'));
      assert.equal(bundle.file, file);
      assert.equal(bundle.parity.copy.path, 'retirement/' + file);
      queue.push(...bundle.imports);
    } else assert.equal(stored, file);
    if (!/\.m?js$/.test(file)) continue;
    // Follow imports from the served module, including absolute kernel imports in adapters.
    const source = adapter?.toString() ?? await readFile(new URL(file, import.meta.url), 'utf8');
    const at = new URL(file, import.meta.url), root = new URL('./', import.meta.url).href;
    for (const [, to] of source.matchAll(/(?:from|import\()\s*['"]((?:\.{1,2}\/|\/circuit\/)[^'"]+)['"]/g)) {
      if (to.startsWith('/circuit/')) queue.push(to.slice('/circuit/'.length));
      else {
        const url = new URL(to, at).href;
        if (url.startsWith(root)) queue.push(url.slice(root.length));
      }
    }
  }
  assert(seen.has('console-data.js') && seen.has('contract-check.js') && seen.has('console/registry.json'));
});

test('the catalogue document lists every capability its read lists once, by group, and says what the read does not carry', async () => {
  // The catalogue read the desktop check serves: the retained reads' own identities.
  const decks=await Promise.all(reads.map(retained)),listed=decks.map(d=>({capabilityId:d.capabilityId,namespaceId:d.namespaceId}));
  const doc=catalogueDocument(listed,{at:decks[0].readAt,consoles:[listed[0].capabilityId,'not-listed']});
  assert.equal(doc.health.declared,listed.length);
  assert.deepEqual(doc.groups.flatMap(g=>g.ids).sort(),listed.map(c=>c.capabilityId).sort());
  assert.deepEqual(doc.consoles,[listed[0].capabilityId],'only a listed capability is a console here');
  for(const [at,reason] of Object.entries(doc.unread)) assert(C.unread[reason],at+' says why');
  for(const k of Object.keys(doc.health)) assert.equal(doc.health[k]===null,Boolean(doc.unread['/health/'+k]),k);
  // Before the read answers, nothing it carries is said, not even how many it lists.
  const waiting=catalogueDocument(null,{at:decks[0].readAt});
  assert.deepEqual([waiting.health.declared,waiting.unread['/health/declared'],waiting.groups],[null,'unanswered',[]]);
});

test('the catalogue filter matches words in any order across the returned fields', () => {
  const items = [
    { capabilityId: 'generate-executive-financial-report-v12', namespaceId: 'sidefx:capabilities', title: 'Executive financial report' },
    { capabilityId: 'request-capability-from-objective-v3', namespaceId: 'sidefx:capabilities' },
    { capabilityId: 'ask-model', namespaceId: 'sidefx:agents', description: 'Ask a model one question' }];
  const ids = filter => catalogueMatches(items, filter).map(c => c.capabilityId);
  assert.deepEqual(ids(''), items.map(c => c.capabilityId));
  assert.deepEqual(ids('report financial'), ['generate-executive-financial-report-v12']);
  assert.deepEqual(ids('objective request'), ['request-capability-from-objective-v3']);
  assert.deepEqual(ids('question'), ['ask-model']);
  assert.deepEqual(ids('agents'), ['ask-model']);
  assert.deepEqual(ids('Executive Financial'), ['generate-executive-financial-report-v12']);
  assert.deepEqual(ids('financial objective'), []);
});
