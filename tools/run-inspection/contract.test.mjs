import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
test('public reader has only run_id and returns the seven required columns',()=>{
 const s=read('01-install-identity.sql').split('CREATE OR ALTER PROCEDURE evidence.inspect_run_call_chain')[1];
 assert.match(s,/^ @run_id varchar\(128\)\s+AS/);
 assert.doesNotMatch(s,/@view|@focus_capability|@snapshot_id|PREPARATION_REQUIRED/);
 assert.match(s,/SELECT @source_snapshot_matches source_snapshot_matches,cursor_id,event_at,capability_id,/);
 assert.match(s,/enclosing_stage enclosing_ov3_stage,root_execution_id/);
});
test('automatic projection reuses the original append call and carries native source across its declared boundary',()=>{
 const base=JSON.parse(read('inputs/trace-append-port.json')).semantics,next=JSON.parse(read('inputs/trace-append-port-amended.json'));
 const old=base.configuration.expression.fields.dispatchRequest.fields,newer=next.configuration.expression.fields.dispatchRequest.fields;
 assert.equal(next.platformCapabilityId,base.platformCapabilityId);
 assert.deepEqual(newer.input,old.input);
 assert.match(newer.statement.value,/\[key\]=N'nativeEvents'/);
 assert.match(read('02-bind-trace-projection.sql'),/"path":"events"/);
 assert.match(newer.statement.value,/EXEC evidence.index_run_call_chain_chunk/);
 assert.match(newer.statement.value,/INSERT @r EXEC evidence.append_trace_chunk/);
 assert.equal(newer.dataSource.value,old.dataSource.value);
 assert.doesNotMatch(newer.statement.value,/ask-model|ask-system-one/);
});
