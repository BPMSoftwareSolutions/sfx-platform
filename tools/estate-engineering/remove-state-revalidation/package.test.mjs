import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,dir),'utf8');
const hash=(s,e)=>crypto.createHash('sha256').update(s,e).digest('hex');
test('controller differs only by removal of the two assertions and their key list',()=>{
 const before=read('../outcome-contract/inputs/controller.sql').replace(/\r\n/g,'\n');
 const expected=before.replace(' EXEC analysis.objective_loop_state_assert_v1 @keys=N\'["oag_stack"]\';\n','')
  .replace(/ DECLARE @frameKeys nvarchar\(max\)=[\s\S]*? EXEC analysis.objective_loop_state_assert_v1 @keys=@frameKeys;\n/,'');
 const after=read('inputs/controller.sql').replace(/\r\n/g,'\n');
 assert.equal(after,expected);assert.notEqual(after,before);
 assert.doesNotMatch(after,/objective_loop_state_assert_v1|@frameKeys/);
 assert.equal((before.match(/objective_loop_state_assert_v1/g)||[]).length,2);
});
test('installer is a small amendment to the exact installed controller',()=>{
 const c=JSON.parse(read('candidate.json')),m=JSON.parse(read('manifest.json'));
 assert.equal(c.priorDefinitionDigestUtf16le,'sha256:'+hash(read('../outcome-contract/inputs/controller.sql'),'utf16le'));
 assert.equal(c.definitionDigestUtf16le,'sha256:'+hash(read('inputs/controller.sql'),'utf16le'));
 assert.equal(m.candidateDigest,'sha256:'+hash(JSON.stringify(c)));
 const install=read('01-remove-state-revalidation.sql');assert.ok(Buffer.byteLength(install)<5000);
 assert.doesNotMatch(install,/DELETE |DROP |TRUNCATE /i);
 for(const file of m.files){const bytes=fs.readFileSync(new URL(file.file,dir));assert.equal(hash(bytes),file.sha256);assert.equal(bytes.length,file.bytes);}
});
