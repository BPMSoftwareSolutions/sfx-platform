import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkedReader, attachmentOf } from './linked.mjs';
import { inputOf } from '../parser/revision.mjs';
import { sejProblems } from '../validate-sej.mjs';
import * as R from '../../../live-circuit/circuit/agent/js/remaining.js';
import { convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { packOf } from '../../../live-circuit/circuit/agent/js/kept.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';

const reader = await linkedReader({revision:38});
const file = (path, source) => attachmentOf({ name: path, path, source });
const sample = `import { mountShell as open } from './shell.js';
const desk = open({});
const region = document.createElement('div');
region.className = 'surface';
region.innerHTML = '<div class="root" aria-busy="true"></div>';
desk.page.append(region);
region.innerHTML = dynamic();`;
const read = (source = sample) => reader.read({
  file: file('client.js',source), links: [file('shell.js','export function mountShell(){return {}}')],
  frontend: { includeSource:false, model:{names:{},types:{},failures:[]} }
});

test('the declared binding repairs a bounded mount even when later code prevents complete conversion', () => {
  const {written} = read();
  assert.equal(written.repair?.finding.code,'STATIC_PAGE_MOUNT');
  assert.equal(written.repair.finding.line,5);
  assert.ok(written.holes.length);
  assert.deepEqual(sejProblems(written.repair.source,'source'),[]);
  assert.ok(written.repair.source.steps.some(s=>s.provider==='embody'));
  assert.ok(!JSON.stringify(written.repair.source).includes('innerHTML'));
});
test('dynamic markup, an existing receiver, a different parent, shadowing and active content cannot teach', () => {
  for (const [a,b] of [
    ['document.createElement(\'div\')','document.body'],['desk.page','other.page'],
    ['region.innerHTML','region.srcdoc'],['aria-busy','onclick'],['<div','<script'],
    ['class="root"','class="root" style="color:red"'],['const desk','const document = other;const desk'],
    ['= \'<div','= text + \'<div'],['desk.page.append(region)','desk.page.append(other)']
  ]) assert.equal(read(sample.replace(a,b)).written?.repair,undefined,b);
});
test('the training example and two independent page entries each supply their own mount evidence', async () => {
  const previous = await linkedReader({revision:36}), records = {}, old = {}, fresh = {};
  // The coding agent's page opens from its own SEJ (agent/js/opening.sej.json), so it mounts nothing to learn from.
  for(const [folder,classes] of [['workbench',['app','pop-float']],['run-analysis',['ra-root']],
    ['api-catalogue',['app','pop-float']]]) {
    const input=await inputOf(folder+'/js/page.js');
    input.file.name=folder+'/page.js';
    const answer=reader.read(input), {written}=answer;
    assert.equal(written?.repair?.finding.code,'STATIC_PAGE_MOUNT',folder);
    assert.deepEqual(written.repair.children.map(c=>c.class),classes);
    if (folder==='run-analysis') {
      assert.deepEqual(written.holes,[]);
      assert.ok(written.controller.module);
    } else assert.ok(written.holes.length, 'later issues remain visible');
    const path=input.file.path, code=Buffer.from(input.file.content,'base64').toString(), id=input.file.name;
    old[id]=records[id]={...convertedOf({answer:previous.read(input),path,code,run:'prior-'+id}),kept:{state:'opened'}};
    fresh[id]=await convertModule({...input,code,previous:old[id],contract:sejProblems.forRevision(38),schema:'test',
      current:()=>true,invoke:async(_,step)=>step==='rules'?{output:answer,runId:'new-'+id}:{}});
  }
  const [seed,...others]=Object.keys(records);
  const D=dataOfKept({converted:records}), S=F.initial(D,{screen:'files'});
  const shell=Buffer.from((await inputOf('shell.js')).file.content,'base64').toString();
  const restore=async (d,dependency=shell)=>{
    const kept=await packOf(d);
    return R.readConversion(d.path,async()=>({status:200,body:{contractId:'sej-conversion.v1',path:d.path,kept}}),async p=>p==='shell.js'?dependency:d.code);
  };
  for(const id of [seed,...others]){
    const doc=fresh[id];
    // Sorted wire keys must not change provider order or attribute values.
    doc.mount.children=doc.mount.children.map(child=>Object.fromEntries(Object.entries(child).sort()));
    const learned=await F.learnRepair(D,id,old[id],doc);
    if (learned) doc.lesson=learned;
    assert.equal(doc.mount.attempt.status,'passed',doc.mount.attempt.reason);
    const complete=id==='run-analysis/page.js';
    assert.equal(doc.holes.length,complete ? 0 : old[id].holes.length-4);
    records[id]=await restore(doc);
    assert.equal(R.mountLesson(records[id])?.origin.file,seed);
    assert.equal(R.statusOf(records[id]),complete ? 'converted' : 'partial');
    if (complete) {
      assert.equal(R.lessonOf(records[id])?.circuits,doc.order.length);
      assert.equal(doc.lesson.learning.digest,doc.decision.digest);
      const detail=F.viewHtml(D,F.initial(D,{screen:'file',file:id}));
      assert.doesNotMatch(detail,/Full file still incomplete/);
      const changed=structuredClone(doc);
      changed.lesson.learning.digest='sha256:'+'0'.repeat(64);
      assert.equal(R.lessonOf(await restore(changed)),null);
    }
    if(id===seed) {
      assert.deepEqual(R.mountPlan(records).ids,others);
      assert.deepEqual(F.learnedRetries(D,S).files.map(f=>f.id).sort(),[...others].sort());
      assert.ok(F.targets(D,S).has('batch:learned'));
      assert.match(F.batchHtml(D,S),/Apply page initialization lesson · 2/);
    }
  }
  assert.deepEqual(R.mountPlan(records).ids,[]);
  assert.equal(R.mountPlan(records).transfers.length,2);
  assert.match(F.batchHtml(D,S),/2 independent repairs/);
  assert.ok(!F.targets(D,S).has('batch:learned'));
  const detail=F.viewHtml(D,F.initial(D,{screen:'file',file:seed}));
  assert.match(detail,/Learned here/);
  assert.match(detail,/ordered provider calls passed/);
  assert.doesNotMatch(detail,/not run yet|Nothing here has been compared/);
  assert.match(detail,/browser parity/i);
  assert.equal((await restore(fresh[seed],shell+'\n')).kept.state,'stale');
  const retry=structuredClone(fresh[seed]);
  retry.run='retry-'+seed;
  await F.learnRepair(D,seed,records[seed],retry);
  records[seed]=await restore(retry);
  assert.equal(records[seed].mount.history[0].after.run,'new-'+seed);
  assert.equal(R.mountPlan(records).transfers.length,2);
  const changed=structuredClone(fresh[seed]);
  changed.mount.source.steps.splice(1,1);
  assert.equal(R.mountLesson(await restore(changed)),null);
  const denied=structuredClone(fresh[seed]);
  denied.mount.source.steps.splice(1,1);
  await R.checkMount({},old[seed],denied);
  assert.equal(denied.mount.attempt.status,'failed');
  assert.equal(R.mountLesson(await restore(denied)),null);
  const mismatch=structuredClone(fresh[seed]);
  await R.checkMount({},old[others[0]],mismatch);
  assert.equal(R.mountLesson(await restore(mismatch)),null);
});
