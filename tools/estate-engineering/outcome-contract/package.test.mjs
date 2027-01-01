import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const d=new URL('./',import.meta.url),read=f=>fs.readFileSync(new URL(f,d)),json=f=>JSON.parse(read(f).toString().replace(/^\uFEFF/,'')),hash=(v,e)=>crypto.createHash('sha256').update(v,e).digest('hex');
test('exact independently resumable sources and owner scripts reproduce',()=>{
 const m=json('manifest.json'),c=json('candidate.json');
 assert.equal(m.candidateDigest,'sha256:'+hash(JSON.stringify(c)));
 for(const f of m.files){assert.equal(hash(read(f.file)),f.sha256);assert.equal(read(f.file).length,f.bytes);}
 for(const x of m.modules){assert.equal(x.sourceDigestUtf8,'sha256:'+hash(read(x.source)));assert.equal(x.definitionDigestUtf16le,'sha256:'+hash(read(x.source).toString(),'utf16le'));}
 const before=hash(read('manifest.json'));execFileSync(process.execPath,['--import',new URL('../../frontend-kernel/register.mjs',import.meta.url).href,new URL('build.mjs',d).pathname.replace(/^\/(.:)/,'$1')]);assert.equal(hash(read('manifest.json')),before);
});
test('no domain-specific outcome logic or model confidence predicate determines success',()=>{
 const o=read('inputs/outcome.sql').toString(),s=read('inputs/tool-selection.sql').toString(),c=read('inputs/controller.sql').toString();
 for(const text of [o,s,c])assert.doesNotMatch(text,/MSFT|EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED|resolve-equity-market-price/);
 assert.doesNotMatch(o,/ask-model|ask-system-one|confidence/);
 assert.doesNotMatch(s,/confidence<|coverage<|REVIEW_RESULT.*Actual evidence/);
 assert.doesNotMatch(c,/selectionConfidence<0\.8/);
});
test('actual SQL qualification stays bound to the candidate without native acceptance',()=>{
 const q=json('qualification.json'),m=json('manifest.json');assert.equal(q.candidateDigest,m.candidateDigest);
 assert.equal(hash(read(q.evidence.file)),q.evidence.sha256);assert.equal(q.localSqlQualification,'PASSED');
 assert.equal(q.nativeQualification,'PENDING_OWNER_INSTALL_AND_OV3_RESUME');assert.equal(q.sloAttainment,'NOT_ESTABLISHED');
 assert.ok(q.passedChecks.some(x=>x.includes('single-outcome')));assert.ok(q.passedChecks.some(x=>x.includes('replay')));
});
