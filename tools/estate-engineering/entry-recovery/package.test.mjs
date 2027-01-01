import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url)),read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,''),json=n=>JSON.parse(read(n)),hash=(s,e='utf8')=>crypto.createHash('sha256').update(s,e).digest('hex'),m=json('manifest.json');
test('delivered bytes and SQL metadata identities match the retained candidate',()=>{
 for(const f of m.files){const b=fs.readFileSync(path.join(dir,f.file));assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);}
 for(const x of m.modules){assert.equal('sha256:'+hash(read(x.source)),x.sourceDigestUtf8);assert.equal('sha256:'+hash(read(x.source),'utf16le'),x.definitionDigestUtf16le);}
});
test('rebuilding the forward amendment preserves it and every prior delivered SQL packet',()=>{
 const paths=[...m.files.map(f=>f.file),'manifest.json','candidate.json','inputs/entry.sql','inputs/controller.sql','inputs/profile.json','resume-input.json','msft-resume-input.json'];
 for(const d of ['../modular','../session-state-repair','../structured-objective'])paths.push(d+'/manifest.json',...json(d+'/manifest.json').files.map(f=>d+'/'+f.file));
 const before=paths.map(p=>fs.readFileSync(path.join(dir,p)));execFileSync(process.execPath,['--import',new URL('../../frontend-kernel/register.mjs',import.meta.url).href,path.join(dir,'build.mjs')],{stdio:'pipe'});
 paths.forEach((p,i)=>assert.deepEqual(fs.readFileSync(path.join(dir,p)),before[i],p));
});
test('same original verification and separate original MSFT conversation are retained',()=>{
 const r=json('resume-input.json'),old=json('../structured-objective/resume-input.json');
 for(const k of ['objective','conversationId','principalId'])assert.equal(r[k],old[k]);
 assert.equal(r.resumeFromRunId,'ba4dac78-e442-6a1b-c79c-89c558efe77f');
 assert.equal(json('msft-resume-input.json').conversationId,'e80a7608-df81-4020-bbc9-9cd85711a06c');
});
test('every mutation has its own commit and rejects conflicting revisions',()=>{
 for(const n of ['01-retain-contract.sql','02-install-transition.sql','03-activate-entry.sql']){
  const s=read(n);assert.match(s,/@@TRANCOUNT<>0/);assert.match(s,/COMMIT TRANSACTION/);assert.match(s,/ROLLBACK TRANSACTION/);
 }
 assert.match(read('03-activate-entry.sql'),/ENTRY_REPAIR_PROFILE_REVISION_CONFLICT/);
 assert.match(read('04-readback.sql'),/check_capability_feature_conformance/);
});
test('actual regression qualification is retained without claiming native closure',()=>{
 const q=json('qualification.json');assert.equal(q.candidateDigest,m.candidateDigest);
 assert.equal(q.localSqlQualification,'PASSED');assert.equal(q.nativeQualification,'PENDING_OWNER_INSTALL_AND_OV3_RESUME');
 assert.equal(q.sloAttainment,'NOT_ESTABLISHED');assert.equal(hash(fs.readFileSync(path.join(dir,q.evidence.file))),q.evidence.sha256);
 assert.ok(q.passedChecks.some(s=>s.includes('native turn-35')));assert.ok(q.passedChecks.some(s=>s.includes('actual MSFT')));
});
test('implementation is linked to the governing invariant/variation taxonomy',()=>{
 const c=json('candidate.json'),tax=read('inputs/taxonomy.md'),governing=read('../../../docs/sla/objective-routing-taxonomy.md');
 assert.equal(c.taxonomyDigestUtf8,'sha256:'+hash(tax));
 for(const id of [...c.policy.universalInvariants,...c.policy.variants,...c.policy.routeFamilies])assert.ok(tax.includes(id)&&governing.includes(id),id);
 assert.equal(c.policy.fixedStepModelCalls,0);assert.equal(c.policy.businessAuthority,false);
});
