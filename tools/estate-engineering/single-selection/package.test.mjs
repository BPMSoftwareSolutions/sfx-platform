import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const dir=new URL('./',import.meta.url),read=f=>fs.readFileSync(new URL(f,dir),'utf8'),json=f=>JSON.parse(read(f));
const hash=(s,e)=>crypto.createHash('sha256').update(s,e).digest('hex');
test('generic entry has one selector and arguments connect directly to child invocation',()=>{
 const d=json('inputs/workflow.json'),b=json('inputs/base-document.json'),root=d.scenarios.find(s=>s.root),turn=d.scenarios[1];
 assert.equal(root.operations.length,1);assert.equal(root.operations[0].operationId,'request-capability-from-objective-v3.prepare-catalogue');
 assert.doesNotMatch(read('inputs/catalogue.sql'),/ask-system-one|ask-model|apply-declared-change|confidence|THROW/);
 const ops=turn.operations.map(o=>o.operationId.split('.').at(-1));
 assert.deepEqual(ops,['compose','select','prepare-variation','compose-model','model','decide','act','observe','retain','route']);
 assert.equal(d.scenarios.length,b.scenarios.length);
 for(let i=2;i<b.scenarios.length;i++)assert.deepEqual(d.scenarios[i].operations,b.scenarios[i].operations);
 assert.deepEqual(d.contracts,b.contracts);assert.deepEqual(d.executionGraph,b.executionGraph);
 assert.doesNotMatch(read('inputs/controller.sql')+read('inputs/catalogue.sql')+read('inputs/tool-selection.sql'),/MSFT|equity-market-price|region.*US/);
});
test('result persistence and historical recovery survive without new request-time checks',()=>{
 const c=read('inputs/controller.sql'),b=read('../remove-state-revalidation/inputs/controller.sql');
 assert.doesNotMatch(c,/LOOP_DISPATCH_INTENT_NOT_COMMITTED|LOOP_DISPATCH_INTENT_READBACK_MISMATCH|DECLARE @intentDoc|objective_loop_state_assert_v1/);
 assert.match(c,/SELECT @dout value; RETURN;/);
 assert.match(c,/IF @rootDoc IS NULL SELECT TOP\(1\) @rootDoc=CONVERT\(nvarchar\(max\),v\) FROM @rows/);
 assert.match(c,/originalRequest',JSON_QUERY\(analysis.objective_loop_state_get_v1/);
 assert.match(c,/artifact_kind LIKE N'objective-dispatch:'/);
 assert.match(c,/@step=N'turn-observe'/);assert.match(c,/@step=N'finish-record'/);
 assert.equal((c.match(/THROW /g)||[]).length,(b.match(/THROW /g)||[]).length-2);
 const source=read('inputs/tool-selection.sql');assert.match(source,/N'objective-pursuit:'\+@conv\+N'#'/);
 assert.doesNotMatch(source,/N'objective-dispatch:'\+@conv\+N'#'/);
});
test('maintained SQL reproduces exact bytes and the native DSL contribution compiled',()=>{
 const m=json('manifest.json'),before=hash(read('manifest.json'));
 execFileSync(process.execPath,[fileURLToPath(new URL('build.mjs',dir))]);assert.equal(hash(read('manifest.json')),before);
 for(const f of m.files){assert.equal(hash(read(f.file)),f.sha256);assert.equal(Buffer.byteLength(read(f.file)),f.bytes);}
 for(const x of m.modules){assert.equal(hash(read(x.source)),x.sourceDigestUtf8);assert.equal(hash(read(x.source),'utf16le'),x.definitionDigestUtf16le);}
 const compiled=json('qualification/compile-result.json');assert.equal(compiled.status,'COMPILED');assert.deepEqual(compiled.diagnostics,[]);
 assert.equal(compiled.sourceDigest,'sha256:'+hash(read('inputs/workflow.dsl')));
 for(const [i,s]of compiled.document.scenarios.entries())assert.deepEqual(s.operations,json('inputs/workflow.json').scenarios[i].operations);
});
