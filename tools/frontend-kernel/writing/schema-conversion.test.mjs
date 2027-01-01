import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import { CIRCUIT } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { schemaOf } from '../build-sej-schema.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { inputOf, mountInput } from '../parser/revision.mjs';
import { inventory, moduleProposal } from './modules.mjs';
import { linkedReader, attachmentOf } from './linked.mjs';
import { checkRepair } from '../../../live-circuit/circuit/agent/js/qualification.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { packOf } from '../../../live-circuit/circuit/agent/js/kept.js';
import { convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import * as R from '../../../live-circuit/circuit/agent/js/remaining.js';

const corpus = {
  'circuit/experience-pdf.js':'tree-filter', 'circuit/generated-page.js':'isolated-frame',
  'circuit/traversal.js':'class-binding', 'circuit/workspace-reads.js':'cache-access',
  'agent/page.js':'preference-access', 'api-catalogue/page.js':'console-output',
  'assets/pdfcraft.js':'class-binding', 'run-analysis/app.js':'import-ring',
  'run-analysis/page.js':null, 'run-analysis-views/frame.js':'import-ring',
  'sej/from-sej.js':'generator', 'workbench/app.js':'import-ring',
  'workbench/morph.js':'constructor-read', 'workbench/page.js':'block-function'
};
const reader = await linkedReader({revision:38});
const profile = schemaOf().$defs.conversion38.const;
const selected = mapping => mapping.writes.rules.find(r => r.id === 'module-bindings').revisions.at(-1).sej.$module;
test('the selected contract controls lowering before parsing and preserves the previous declaration', async () => {
  const old = await linkedReader({revision:37});
  assert.equal(old.bundleDigest,'sha256:ac29e1e76eda2404c11d54101c171c1c4caacb02ada90502d7f5ca65c4603b34');
  const rule = selected(reader.declared.mapping);
  assert.equal(rule.conversion.digest,hash(profile));
  assert.deepEqual(rule.controller.intervals,profile.intervals);
  const stricter = structuredClone(profile);
  stricter.mount.maxChildren = 1;
  const mapping = moduleProposal(profile.revision, stricter).definition.semantics.frontend;
  const input = await inputOf('workbench/js/page.js');
  assert.ok(reader.read(input).written.repair);
  assert.equal(reader.read({...input,declared:{mapping}}).written.repair,undefined);
});

test('the schema contains no application files and accepts a different declared import and export', () => {
  const schema=JSON.stringify(schemaOf());
  assert.equal(/[\w/-]+\.m?js"/.test(schema),false);
  assert.equal(/mountShell|LiveMotion|sfx\.theme|PlaybackClock/.test(schema),false);
  const mapping=structuredClone(reader.declared.mapping);
  const binding=selected(mapping).pageMount;
  const sample=mountInput();
  const rename=(f,path,extra='')=>attachmentOf({path,name:'client/'+path,
    source:Buffer.from(f.content,'base64').toString().replaceAll(binding.shell,'layout.mjs')
      .replaceAll(binding.factory,'openLayout').replaceAll('.page.', '.area.')+extra});
  const input={...sample,file:rename(sample.file,'display.js','\nsurface.innerHTML = dynamic();'),
    links:[rename(sample.links[0],'layout.mjs')]};
  assert.equal(reader.read(input).written.repair,undefined);
  Object.assign(binding,{shell:'layout.mjs',factory:'openLayout',destination:'area'});
  const {written}=reader.read({...input,declared:{mapping}});
  assert.ok(written.repair);
  assert.equal(written.decision.digest,hash(profile));
  checkRepair(sejProblems,written.repair);
});

test('the remaining console entries carry reproducible decisions and only proved repairs survive reload', async t => {
  const files = inventory({includeRetired:true});
  const baseline = await linkedReader({revision:36});
  for(const [name,expected] of Object.entries(corpus)) await t.test(name, async () => {
    const filePath = path.relative(CIRCUIT,files.get(name)).replaceAll('\\','/').replace(/^retirement\//,'');
    const input = await inputOf(filePath);
    input.file.name = name;
    const code = Buffer.from(input.file.content,'base64').toString();
    const answer = reader.read(input);
    const {decision,repair} = answer.written;
    assert.equal(decision.digest,hash(profile));
    assert.equal(decision.finding?.rule ?? null,expected);
    if (!expected) {
      assert.ok(answer.written.controller.module);
      const steps = Object.values(answer.written.sources).flatMap(s=>s.steps);
      assert.equal(steps.filter(s=>s.provider==='timer' && s.expression.fields.set?.fields.port==='setInterval').length,2);
      assert.equal(answer.written.holes.length,0);
    }
    assert.deepEqual(sejProblems(decision,'decision'),[]);
    const convert = output => convertModule({...input,code,contract:sejProblems.forRevision(38),schema:'test',
      current:()=>true, invoke:async (request,step)=>{
        if(step!=='rules') return {};
        assert.equal(request.input.frontend.revision,profile.revision);
        return {output,runId:'fresh-'+name};
      }});
    const doc = await convert(answer);
    assert.equal(R.lessonOf(doc),null);
    if (repair) {
      for (const change of ['provider','omission']) {
        const invalid = structuredClone(answer), steps = invalid.written.repair.source.steps;
        const i = steps.findIndex(s=>s.expression?.fields?.name==='setAttribute');
        assert.ok(i>=0);
        if(change==='provider') steps[i].provider='exchange';
        else steps.splice(i,1);
        const {rule,source,children,finding}=invalid.written.repair;
        assert.ok(sejProblems({rule,source,children,operation:finding.operation},'repair')
          .some(problem=>problem.includes('provider sequence')));
        await assert.rejects(convert(invalid),/CONVERSION|MOUNT/);
      }
      const previous = {...convertedOf({answer:baseline.read(input),path:filePath,code,run:'earlier-'+name}),kept:{state:'opened'}};
      await R.checkMount({},previous,doc);
      assert.equal(doc.mount.attempt.status,'passed',doc.mount.attempt.reason);
    }
    const restore = async value => {
      const kept = await packOf(value);
      const links = new Map([input.file,...input.links].map(f=>[f.path,Buffer.from(f.content,'base64').toString()]));
      return R.readConversion(filePath,async()=>({status:200,body:{contractId:'sej-conversion.v1',path:filePath,kept}}),async p=>links.get(p));
    };
    const restored = await restore(doc);
    assert.equal(restored.kept.state,'opened',restored.kept.code);
    assert.deepEqual(restored.decision,decision);
    assert.equal(R.patternKeys(restored).length,expected ? 1 : 0);
    assert.equal(!!R.mountLesson(restored),!!repair);
    if(expected) assert.ok(['failed','partial'].includes(R.statusOf(restored)));
    else assert.equal(R.statusOf(restored),'converted');
    assert.notEqual((await restore({...doc,decision:{...decision,digest:'sha256:'+'0'.repeat(64)}})).kept.state,'opened');
  });
});
