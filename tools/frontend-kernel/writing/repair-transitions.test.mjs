import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import { CIRCUIT } from '../compose.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { inputOf } from '../parser/revision.mjs';
import { inventory } from './modules.mjs';
import { linkedReader,attachmentOf } from './linked.mjs';
import { convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { packOf } from '../../../live-circuit/circuit/agent/js/kept.js';
import * as R from '../../../live-circuit/circuit/agent/js/remaining.js';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';

const old=await linkedReader({revision:38}),reader=await linkedReader();
const corpus=[
  "circuit/experience-pdf.js",
  "circuit/generated-page.js",
  "circuit/traversal.js",
  "circuit/workspace-reads.js",
  "agent/page.js",
  "api-catalogue/page.js",
  "assets/pdfcraft.js",
  "run-analysis/app.js",
  "run-analysis-views/frame.js",
  "sej/from-sej.js",
  "workbench/app.js",
  "workbench/morph.js",
  "workbench/page.js"
];
test('each unresolved reading earns its own lesson including after a fresh load',async t=>{
  const files=inventory({includeRetired:true}),converted={};
  assert.equal(old.bundleDigest,'sha256:6b3eedc87bff0495aeb66b5f979cd1fabaa9afbb22b706100f2cadd3444f148f');
  for(const id of corpus) await t.test(id,async()=>{
    const p=path.relative(CIRCUIT,files.get(id)).replaceAll('\\','/').replace(/^retirement\//,'');
    const input=await inputOf(p);
    input.file.name=id;
    const code=Buffer.from(input.file.content,'base64').toString();
    const answer=old.read(input), before={...convertedOf({answer,code,path:p,run:'prior-'+id}),
      kept:{state:'opened'},decision:answer.written.decision,authority:answer.authority};
    assert.ok(['failed','partial'].includes(R.statusOf(before)));
    assert.ok(before.decision.finding);
    const output=reader.read(input);
    assert.equal(output.written?.holes.length,0,JSON.stringify(output.written?.decision));
    assert.deepEqual(output.links,[]);
    const doc=await convertModule({...input,code,contract:sejProblems,schema:'qualification',previous:before,current:()=>true,
      invoke:async(_,step)=>step==='rules'?{output,runId:'after-'+id}:{}});
    await assert.rejects(packOf(doc),/UNVERIFIED_REPAIR/);
    doc.lesson=await F.learnRepair(dataOfKept({converted}),id,before,doc);
    assert.equal(doc.lesson?.transition?.rule,before.decision.finding.rule);
    assert.ok(doc.lesson.fixtures>=doc.order.length && doc.order.length>0);
    const bytes=new Map([input.file,...input.links].map(f=>[f.path,Buffer.from(f.content,'base64').toString()]));
    async function reload(d){
      const kept=await packOf(d);
      return R.readConversion(p,async()=>({status:200,body:{contractId:'sej-conversion.v1',path:p,kept}}),async name=>bytes.get(name));
    }
    converted[id]=await reload(doc);
    assert.equal(R.statusOf(converted[id]),'converted',converted[id].kept.code);
    assert.ok(R.lessonOf(converted[id]));
    const opened=converted[id], fresh=dataOfKept({converted:{[id]:opened}});
    const rerun=F.docFixtures(fresh,opened);
    assert.equal(rerun.length,doc.lesson.fixtures);
    assert.deepEqual([...new Set(rerun.map(r=>r.f.source))].sort(),[...doc.order].sort());
    for (const {run,f} of rerun) {
      assert.equal(run?.holds,true,f.source);
      assert.equal(run.outcome,f.expect.outcome);
      assert.equal(opened.sources[f.source].outcomes.find(o=>o.id===run.outcome)?.classification,'success');
    }
    const edited={...doc,fixtures:[{...doc.fixtures[0],answers:{changed:true}},...doc.fixtures.slice(1)]};
    assert.equal(R.lessonOf(await reload(edited)),null);
    doc.lesson.transition.rule='other';
    assert.equal(R.lessonOf(await reload(doc)),null);
  });
});

test('unmeasured browser effects and unconditional recursion cannot be repaired by a similar shape',()=>{
  const make=(name,source)=>attachmentOf({name,path:name,source});
  const read=(source,links=[])=>reader.read({file:make('entry.js',source),links,frontend:{includeSource:false,model:{types:{},names:{},failures:[]}}});
  for(const body of ['x.innerHTML = x.value','x.srcdoc = x.value','return localStorage.getItem(x)',
    'return sessionStorage.getItem(x)','return x.constructor','return caches.open(x)',
    'return document.execCommand("insertHTML",false,x)','return x.prototype','return new Function(x)'])
    assert.ok(read('export function change(x){'+body+'}').written.holes.length,body);
  const loop=read("import {g} from './lib.js';export function f(){return g()}",[make('lib.js',"import {f} from './entry.js'; export function g(){return f()}")]);
  assert.ok(loop.written.holes.length||loop.links.length);
});
