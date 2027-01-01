import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url)),read=f=>fs.readFileSync(path.join(dir,f)),json=f=>JSON.parse(read(f).toString().replace(/^\uFEFF/,''));
const hash=(s,e)=>crypto.createHash('sha256').update(s,e).digest('hex');
test('exact retained modules, candidate and independently resumable delivery bytes',()=>{
 const m=json('manifest.json'),c=json('candidate.json');
 assert.equal(m.candidateDigest,'sha256:'+hash(JSON.stringify(c)));
 assert.deepEqual(m.executionOrder,['00-progress.sql','01-retain-contract.sql','02-install-tool-selection.sql','03-activate-controller.sql','04-readback.sql','05-inspect-evidence.sql']);
 for(const f of m.files){assert.equal(hash(read(f.file)),f.sha256);assert.equal(read(f.file).length,f.bytes);}
 for(const x of c.modules){assert.equal(x.sourceDigestUtf8,'sha256:'+hash(read(x.source)));assert.equal(x.definitionDigestUtf16le,'sha256:'+hash(read(x.source).toString(),'utf16le'));}
 assert.equal(json('inputs/profile.json').catalogue.pageSize,64);
});
test('deterministic regeneration preserves every earlier packet and this candidate',()=>{
 const snapshots=new Map();
 for(const d of ['../modular','../session-state-repair','../structured-objective','../entry-recovery','.'])
  for(const f of fs.readdirSync(path.join(dir,d)))if(/\.sql$|^(manifest|candidate)\.json$/.test(f))snapshots.set(d+'/'+f,hash(read(d+'/'+f)));
 execFileSync(process.execPath,['--import',new URL('../../frontend-kernel/register.mjs',import.meta.url).href,path.join(dir,'build.mjs')]);
 for(const [p,h]of snapshots)assert.equal(hash(read(p)),h,p);
});
test('runtime selection is catalogue generic; EV2 remains a fixture only',()=>{
 for(const f of ['inputs/controller.sql','inputs/tool-selection.sql','inputs/profile.json','inputs/workflow-contract.json'])
  assert.doesNotMatch(read(f).toString(),/MSFT|equity-current-price|resolve-equity-market|scalar-source-token|OBJECTIVE_DIRECT_ROUTE_PROFILE/);
 assert.equal(fs.existsSync(path.join(dir,'inputs/route-profile.json')),false);
 assert.match(read('inputs/tool-selection.sql').toString(),/ATOMIC_TOOL_REQUEST/);
});
test('qualified SQL behavior is bound to this candidate and does not claim native attainment',()=>{
 const q=json('qualification.json'),m=json('manifest.json');assert.equal(q.candidateDigest,m.candidateDigest);assert.equal(q.repairId,m.repairId);
 assert.equal(hash(read(q.evidence.file)),q.evidence.sha256);assert.equal(q.localSqlQualification,'PASSED');
 assert.equal(q.nativeQualification,'PENDING_OWNER_INSTALL_AND_OV3_RESUME');assert.equal(q.sloAttainment,'NOT_ESTABLISHED');
 assert.ok(q.passedChecks.some(x=>x.includes('inspect-procedure-fixture')));assert.ok(q.passedChecks.some(x=>x.includes('resolve-equity-market-price-evidence-v2')));
 assert.ok(q.passedChecks.some(x=>x.includes('replay')));assert.ok(q.passedChecks.some(x=>x.includes('composite')));
});
