import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const dir=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(dir,'../../..');
const read=p=>fs.readFileSync(path.join(dir,p),'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=json('manifest.json');
const catalogue=JSON.parse(fs.readFileSync(path.join(repo,'docs/sla/authoring-workloads.v1.json'),'utf8'));

test('every delivered script has an exact digest and an explicit execution position',()=>{
  assert.equal(new Set(manifest.executionOrder).size,12);
  assert.deepEqual([...manifest.executionOrder].sort(),manifest.files.map(f=>f.file).sort());
  for(const f of manifest.files){
    const b=fs.readFileSync(path.join(dir,f.file));
    assert.equal(b.length,f.bytes,f.file);
    assert.equal(hash(b),f.sha256,f.file);
  }
  assert.deepEqual(manifest.executionOrder.slice(-5),['05-bind-models-and-profile.sql','06a-reconcile-activation.sql','06b-bind-activation.sql','06-activate-workflow.sql','07-readback.sql']);
});

test('candidate source identity and completed 01 through 04 bytes are preserved',()=>{
  const old=json('inputs/evidence/prior-packet-manifest.json');
  assert.equal(manifest.candidateId,old.candidateId);
  assert.equal(manifest.dslDigest,old.dslDigest);
  assert.equal(manifest.featureDigest,old.featureDigest);
  for(const f of old.files.filter(f=>/^0[1-4]/.test(f.file)))
    assert.equal(manifest.files.find(n=>n.file===f.file).sha256,f.sha256,f.file);
});

test('recorded additive-writer regression distinguishes contribution from complete membership',()=>{
  const original=json('inputs/compile-result.json');
  const declared=new Set(original.document.scenarios.map(s=>s.scenarioId));
  assert.equal(declared.size,4);
  const preserved=['deterministic','model'].map(k=>json('inputs/evidence/'+k+'-scenario.json').rows[0]);
  const selected=new Set([...declared,...preserved.map(s=>s.declared_id)]);
  assert.equal(selected.size,6);
  assert.equal([...selected].filter(x=>!declared.has(x)).length,2);
  const source=json('inputs/evidence/ov3-declare-capability-document.json').body;
  assert.match(source,/EXEC model\.declare_scenario/);
  assert.doesNotMatch(source,/DELETE\s+(?:FROM\s+)?model\.capability_scenario/i);
  const reconcile=read('06a-reconcile-activation.sql');
  assert.equal((reconcile.match(/Scenario: Request capability/g)||[]).length,6);
  for(const p of preserved){
    assert.equal(hash(p.body),p.definition_digest);
    assert.ok(reconcile.includes(p.definition_digest));
    assert.ok(reconcile.includes(p.declared_id));
  }
  assert.match(reconcile,/append \$\.scenarios/);
  assert.match(reconcile,/baseCompiledDigest/);
  assert.match(reconcile,/check_capability_feature_conformance/);
  assert.doesNotMatch(reconcile,/DELETE\s+(?:FROM\s+)?model\./i);
});

test('activation consumes the retained complete composition and keeps native conformance',()=>{
  const activate=read('06-activate-workflow.sql'),readback=read('07-readback.sql');
  assert.match(activate,/objective-loop-activation-composition\.v1/);
  assert.match(activate,/model\.declare_capability_document/);
  assert.match(activate,/model\.declare_capability_feature/);
  assert.match(activate,/LOOP_ACTIVATION_INSTALLED_FEATURE_DRIFT/);
  assert.match(activate,/LOOP_ACTIVATION_SELECTED_MEMBERSHIP_CHANGED/);
  assert.match(activate,/LOOP_ACTIVATION_DOCUMENT_DIGEST_MISMATCH/);
  assert.doesNotMatch(activate,/EXEC model\.apply_capability_from_dsl/);
  assert.doesNotMatch(activate,/EXEC model\.remove_capability_scenario/);
  assert.match(readback,/LOOP_REPAIR_PORT_READBACK_MISMATCH/);
  assert.match(readback,/check_capability_feature_conformance/);
  for(const file of ['00-progress.sql','07-readback.sql']){
    assert.doesNotMatch(read(file),/BEGIN TRANSACTION|EXEC model\.|INSERT source\.|UPDATE model\./i,file);
  }
});

test('write units reject packet transactions; reconciliation commits before activation',()=>{
  for(const file of manifest.executionOrder.filter(x=>!['00-progress.sql','07-readback.sql'].includes(x))){
    const sql=read(file);
    assert.match(sql,/IF @@TRANCOUNT<>0 THROW/,file);
    assert.equal((sql.match(/BEGIN TRANSACTION;/g)||[]).length,1,file);
    assert.match(sql,/ROLLBACK TRANSACTION;\s+THROW;/,file);
  }
  const stage=read('06a-reconcile-activation.sql');
  assert.match(stage,/ACTIVATION_COMPOSITION_RETAINED/);
  assert.doesNotMatch(stage,/EXEC model\.declare_capability_document/);
  assert.match(read('06b-bind-activation.sql'),/NOT IN\(N'sha256:'\+@expectedDocument,N'sha256:'\+@baseDocument\)/);
  assert.match(read('00-progress.sql'),/Base contribution profile retained; current binding advanced by 06b/);
});

test('every workload has a bounded contribution, zero inference and honest budget status',()=>{
  const objectives=JSON.parse(fs.readFileSync(path.join(repo,'docs/sla/authoring-objectives.v1.json'),'utf8'));
  assert.equal(objectives.workloadContract,'authoring-workloads.v1.json');
  assert.deepEqual(catalogue.workloads.filter(w=>w.packetId===manifest.candidateId).map(w=>w.script),manifest.executionOrder);
  for(const id of catalogue.requirements.parentObjectives)
    assert.ok(objectives.correctnessRequirements.some(x=>x.id===id),id);
  for(const w of catalogue.workloads){
    assert.ok(w.inputs.length&&w.outputs.length);
    assert.equal(w.inferenceCalls,0);
    assert.equal(w.performance.status,'proposed-not-active');
    assert.equal(w.performance.attainment,'UNEVALUATED');
    assert.ok(w.performance.deadlineSeconds>0);
  }
  assert.equal(catalogue.measurements.zeroObservations,'UNEVALUATED');
  assert.equal(catalogue.requirements.outerPacketTransactionAllowed,false);
});

test('packet regenerates identically in a relocated workspace without a database',()=>{
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-modular-packet-'));
  try {
    const moved=path.join(scratch,'tools/estate-engineering/modular');
    fs.mkdirSync(path.dirname(moved),{recursive:true});
    fs.cpSync(dir,moved,{recursive:true});
    fs.mkdirSync(path.join(scratch,'docs/sla'),{recursive:true});
    fs.copyFileSync(path.join(repo,'docs/sla/authoring-objectives.v1.json'),path.join(scratch,'docs/sla/authoring-objectives.v1.json'));
    execFileSync(process.execPath,[path.join(moved,'build-modular.mjs')],{cwd:scratch,stdio:'pipe'});
    assert.equal(fs.readFileSync(path.join(moved,'manifest.json'),'utf8'),read('manifest.json'));
    for(const f of manifest.files)assert.equal(hash(fs.readFileSync(path.join(moved,f.file))),f.sha256,f.file);
    for(const file of ['build-modular.mjs','build-activation.mjs','prepare-tests.mjs','test-modular.ps1'])
      assert.doesNotMatch(read(file),/C:[/\\](?:temp|Users)|SqlConnection|connectionString/i,file);
  } finally {
    const target=path.resolve(scratch),parent=path.resolve(os.tmpdir());
    assert.equal(path.dirname(target),parent);
    assert.ok(path.basename(target).startsWith('sfx-modular-packet-'));
    fs.rmSync(target,{recursive:true,force:true});
  }
});
