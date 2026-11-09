import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url));
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,'');
const json=n=>JSON.parse(read(n));
const hash=(s,e='utf8')=>crypto.createHash('sha256').update(s,e).digest('hex');
const manifest=json('manifest.json'),candidate=json('candidate.json');

test('all delivered SQL and module source bytes match the retained manifest',()=>{
 for(const f of manifest.files){const b=fs.readFileSync(path.join(dir,f.file));assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);}
 for(const m of manifest.modules){assert.equal('sha256:'+hash(read(m.source)),m.sourceDigestUtf8);assert.equal('sha256:'+hash(read(m.source),'utf16le'),m.definitionDigestUtf16le);}
 assert.equal(candidate.stateReferenceSourceDigestUtf8,'sha256:'+hash(read('inputs/state-reference.sql')));
});

test('offline regeneration is byte-identical',()=>{
 const names=[...manifest.files.map(f=>f.file),'candidate.json','manifest.json','resume-input.json','inputs/controller-repaired.sql','inputs/profile-repaired.json'];
 const before=names.map(n=>fs.readFileSync(path.join(dir,n)));
 execFileSync(process.execPath,[path.join(dir,'build.mjs')],{stdio:'pipe'});
 for(const [i,n] of names.entries())assert.deepEqual(fs.readFileSync(path.join(dir,n)),before[i],n);
});

test('routing and admission logic is unchanged by the storage repair',()=>{
 const old=json('inputs/evidence/controller.json').body;
 let after=read('inputs/controller-repaired.sql')
  .replaceAll('analysis.objective_loop_state_get_v1','analysis.fv_session_text')
  .replaceAll('analysis.objective_loop_state_put_v1','analysis.put_session_text')
  .replace(' -- Content-backed frames; session context holds one fixed-size session identity.\n EXEC analysis.objective_loop_state_assert_v1 @keys=N\'["oag_stack"]\';\n','')
  .replace(/\n DECLARE @frameKeys[^]*? EXEC analysis.objective_loop_state_assert_v1 @keys=@frameKeys;/,'');
 assert.equal(after,old);
 const beforeProfile=JSON.parse(json('inputs/evidence/active-profile.json').rows[0].body).semantics;
 const afterProfile=json('inputs/profile-repaired.json');
 for(const k of ['selector','variation','workflowRevision','featureDigest','catalogue','continuation','identityRules','objectives'])assert.deepEqual(afterProfile[k],beforeProfile[k],k);
});

test('continuation preserves the original objective, principal, conversation and failed run',()=>{
 const original=json('inputs/original-verification-input.json'),resume=json('resume-input.json');
 assert.equal(resume.objective,original.objective);assert.equal(resume.principalId,original.principalId);
 assert.equal(resume.conversationId,'c70a85e0-72a4-4980-8cb7-f5f74b7fb640');
 assert.equal(resume.resumeFromRunId,'955d4235-38b1-74b7-f1d7-70dc21c76024');
 assert.equal(candidate.resumeInputDigestUtf8,'sha256:'+hash(read('resume-input.json')));
 assert.equal(resume.pursuit,undefined); // Ended SQL session cannot resume ephemeral `pursuit:continue`.
});

test('ordered units remain independent and active work is not rebuilt',()=>{
 assert.deepEqual(manifest.executionOrder,['00-progress.sql','01-retain-repair.sql','02-create-state-reference.sql','02a-install-state-reader.sql','02b-install-state-writer.sql','02c-install-state-validator.sql','03-activate-controller-repair.sql','04-readback.sql']);
 for(const name of manifest.executionOrder.filter(n=>!['00-progress.sql','04-readback.sql'].includes(n))){
  assert.match(read(name),/IF @@TRANCOUNT<>0/);assert.match(read(name),/COMMIT TRANSACTION/);
 }
 const activate=read('03-activate-controller-repair.sql');
 assert.doesNotMatch(activate,/apply_capability_from_dsl|DELETE\s+model\.|DROP\s+(?:PROCEDURE|TABLE)/i);
 assert.match(activate,/CONTROLLER_REVISION_CONFLICT/);assert.match(activate,/PROFILE_REVISION_CONFLICT/);
 assert.match(activate,/WORKFLOW_REVISION_CHANGED/);assert.match(activate,/VARIATION_BINDINGS_CHANGED/);
});
