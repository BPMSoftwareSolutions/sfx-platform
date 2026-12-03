import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { catalogueMatches, circuitParts, draftScope, readTrail, sectionsFor, stage } from './maintenance-model.mjs';
import { scenarioConsole, sceneLevels } from './console-scene.js';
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

test('all five console drawings retain their published component targets without inventing a run', async () => {
  const deck=JSON.parse(await readFile(new URL('../../docs/replay-timing-fidelity/scene.json',import.meta.url)));
  const scene=scenarioConsole(deck),levels=sceneLevels(scene,2);
  assert.equal(levels['change-1'].count,2);
  assert.equal(levels['operation-1'].next,'at=operation&n=2');
  assert.equal(scene.byLevel.get('operation-1').scene,deck.operationBindings[0].nodeId);
  const wide=scene.drawing('wide');
  assert.equal(scene.evidenceId(wide.nodes.find(n=>n.part==='then')),scene.cap.then.scene);
  assert.equal(scene.evidenceId(wide.nodes.find(n=>n.end==='unmatched')),null);
  for(const look of ['wide','blueprint','node','language','estate']) {
    const drawing=scene.drawing(look);
    assert.equal(scene.drawing(look),drawing);
    assert(drawing.nodes.length>0);
    for(const node of drawing.nodes) {
      if(!node.part) assert.equal(scene.evidenceId(node),null,node.id+' is navigation only');
      const q=new URLSearchParams(node.href);
      if(q.has('at')) assert(levels[q.get('at')+'-'+(q.get('n') || 1)],node.href);
    }
  }
  assert.throws(()=>scenarioConsole({}),/boundary/);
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
    assert.equal(CIRCUIT_FILES.get('/circuit/' + file)?.[0], file, file + ' is served');
    if (!/\.m?js$/.test(file)) continue;
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    for (const [, to] of source.matchAll(/(?:from|import\()\s*'\.\/([^']+)'/g)) queue.push(to);
  }
  assert(seen.has('console-data.js') && seen.has('contract-check.js') && seen.has('console/registry.json'));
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
