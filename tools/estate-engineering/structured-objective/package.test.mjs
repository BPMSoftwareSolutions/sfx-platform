import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url)),read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,''),json=n=>JSON.parse(read(n));
const hash=(s,e='utf8')=>crypto.createHash('sha256').update(s,e).digest('hex'),m=json('manifest.json');
test('SQL and module revisions match retained manifest',()=>{
 for(const f of m.files){const b=fs.readFileSync(path.join(dir,f.file));assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);}
 for(const x of m.modules){assert.equal('sha256:'+hash(read(x.source)),x.sourceDigestUtf8);assert.equal('sha256:'+hash(read(x.source),'utf16le'),x.definitionDigestUtf16le);}
});
test('deterministic regeneration preserves new and completed packet bytes',()=>{
 const names=[...m.files.map(f=>f.file),'manifest.json','candidate.json','inputs/controller.sql','inputs/profile.json','resume-input.json'];
 const older=['../modular/manifest.json','../session-state-repair/manifest.json'].flatMap(n=>{const d=path.dirname(n);return [n,...json(n).files.map(f=>d+'/'+f.file)];});
 const all=[...names,...older],before=all.map(n=>fs.readFileSync(path.join(dir,n)));
 execFileSync(process.execPath,['--import',new URL('../../frontend-kernel/register.mjs',import.meta.url).href,path.join(dir,'build.mjs')],{stdio:'pipe'});
 all.forEach((n,i)=>assert.deepEqual(fs.readFileSync(path.join(dir,n)),before[i],n));
});
test('each mutation is an independently committed unit with exact readback',()=>{
 for(const n of m.executionOrder.filter(n=>/^0[1-6]-/.test(n))){const s=read(n);assert.match(s,/@@TRANCOUNT<>0/);assert.match(s,/COMMIT TRANSACTION/);assert.match(s,/ROLLBACK TRANSACTION/);}
 assert.match(read('06-activate-controller.sql'),/OBJECTIVE_REPAIR_CONTROLLER_REVISION_CONFLICT/);
 assert.match(read('07-readback.sql'),/check_capability_feature_conformance/);
});
test('native qualification remains open and preserves original conversation',()=>{
 const q=json('qualification.json'),r=json('resume-input.json'),old=json('../session-state-repair/resume-input.json');
 assert.equal(q.candidateDigest,m.candidateDigest);assert.equal(q.nativeQualification,'PENDING_OWNER_INSTALL_AND_OV3_RESUME');
 assert.equal(r.objective,old.objective);assert.equal(r.principalId,old.principalId);assert.equal(r.conversationId,old.conversationId);
 assert.equal(hash(fs.readFileSync(path.join(dir,q.evidence.file))),q.evidence.sha256);
 assert.equal(q.sloAttainment,'NOT_ESTABLISHED');
});
test('provider contracts corroborate interpretation versus typed review',()=>{
 const evidence=json('inputs/evidence/system-one-document.json');
 assert.equal(evidence.document.capabilityId,'ask-system-one');assert.match(evidence.document.meaning.intent,/no text generation/);
 const profile=json('inputs/profile.json');assert.equal(profile.variation.controlAuthority,false);
 assert.deepEqual(profile.structuredObjective.handoffDecisionScopes,[['obligation','action','arguments'],['arguments'],[]]);
});
