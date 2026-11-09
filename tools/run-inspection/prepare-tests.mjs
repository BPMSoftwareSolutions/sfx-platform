// Isolated SQL qualification; no database client or network dependency.
import fs from 'node:fs';
import {brotliCompressSync,brotliDecompressSync} from 'node:zlib';
import crypto from 'node:crypto';
const target=process.argv[2],nativeFile=process.argv[3],dir=new URL('./',import.meta.url);
if(!target)throw Error('Usage: prepare-tests.mjs <output.sql> [native-chunks.json]');
const lit=s=>"N'"+s.replace(/'/g,"''")+"'",jsonlit=v=>{const s=JSON.stringify(v);return "CONVERT(nvarchar(max),N'')"+Array.from({length:Math.ceil(s.length/3000)},(_,i)=>'\n +'+lit(s.slice(i*3000,i*3000+3000))).join('');};
let sql=`:ON ERROR EXIT
IF DB_NAME()<>N'SfxRunInspectionFixture' THROW 51000,N'ISOLATED_FIXTURE_REQUIRED',1;
IF SCHEMA_ID(N'evidence') IS NULL EXEC(N'CREATE SCHEMA evidence');
IF OBJECT_ID(N'evidence.run') IS NULL CREATE TABLE evidence.run(run_id varchar(128) PRIMARY KEY,capability_id nvarchar(1024),admitted_at datetimeoffset(7));
IF OBJECT_ID(N'evidence.run_trace_chunk') IS NULL CREATE TABLE evidence.run_trace_chunk(run_id varchar(128),first_cursor bigint,last_cursor bigint,record_count int,content_digest binary(32),content varbinary(max));
GO
`+fs.readFileSync(new URL('01-install-identity.sql',dir),'utf8')+'\n';
const table="DECLARE @chain TABLE(source_snapshot_matches bit,cursor_id bigint,event_at datetimeoffset(7),capability_id nvarchar(1024),position nvarchar(max),enclosing_ov3_stage nvarchar(max),root_execution_id nvarchar(max));\n";
function add(run,cap,chunks){
 sql+=`DELETE evidence.run_call_chain_call WHERE run_id=${lit(run)};
DELETE evidence.run_call_chain_chunk WHERE run_id=${lit(run)};
DELETE evidence.run_trace_chunk WHERE run_id=${lit(run)};
DELETE evidence.run WHERE run_id=${lit(run)};
INSERT evidence.run VALUES(${lit(run)},${lit(cap)},'2026-01-01T00:00:00Z');\n`;
 for(const c of chunks){
  sql+=`INSERT evidence.run_trace_chunk VALUES(${lit(run)},${c.first_cursor},${c.last_cursor},${c.record_count},0x${c.content_digest},0x${Buffer.from(c.content,'base64').toString('hex')});\n`;
 }
 sql+=`BEGIN TRY EXEC evidence.inspect_run_call_chain @run_id=${lit(run)}; THROW 51000,N'INCOMPLETE_INDEX_ACCEPTED',1; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'CALL_CHAIN_INDEX_INCOMPLETE_REPAIR_EVIDENCE_INGESTION' THROW; END CATCH;\nGO\n`;
 for(const [i,c]of chunks.entries()){
  const events=JSON.parse(brotliDecompressSync(Buffer.from(c.content,'base64')).toString('utf8'));
  sql+=`DECLARE @source nvarchar(max)=${jsonlit(i%2?{recordsJson:JSON.stringify(events)}:{events})};
EXEC evidence.index_run_call_chain_chunk @run_id=${lit(run)},@first_cursor=${c.first_cursor},@last_cursor=${c.last_cursor},@record_count=${c.record_count},@source_digest=0x${c.content_digest},@source_input=@source;
EXEC evidence.index_run_call_chain_chunk @run_id=${lit(run)},@first_cursor=${c.first_cursor},@last_cursor=${c.last_cursor},@record_count=${c.record_count},@source_digest=0x${c.content_digest},@source_input=@source;
GO\n`;
 }
}
const ev=(n,root,cell)=>({cursor:n,at:`2026-01-01T00:00:0${n}Z`,kind:'nested-capability-invocation.v1',payload:{rootExecutionId:root,parentRootExecutionId:'opaque-parent',invokingCellId:'cell:mechanic:other-root.'+cell,capabilityId:'arbitrary-capability'}});
const events=[ev(1,'opaque-child-a','first'),ev(2,'opaque-child-b','act')],bytes=brotliCompressSync(Buffer.from(JSON.stringify(events)));
add('generic-inspection-fixture','other-root',[{first_cursor:1,last_cursor:2,record_count:2,content_digest:crypto.createHash('sha256').update(bytes).digest('hex'),content:bytes.toString('base64')}]);
sql+=table+`INSERT @chain EXEC evidence.inspect_run_call_chain @run_id='generic-inspection-fixture';
IF (SELECT COUNT(*) FROM @chain)<>2 OR EXISTS(SELECT 1 FROM @chain WHERE source_snapshot_matches<>1) THROW 51000,N'GENERIC_CALLS_LOST',1;
IF NOT EXISTS(SELECT 1 FROM @chain WHERE cursor_id=2 AND position=N'DISPATCH_START') THROW 51000,N'GENERIC_POSITION_FAILED',1;
IF (SELECT COUNT(*) FROM evidence.run_call_chain_call WHERE run_id='generic-inspection-fixture')<>2 THROW 51000,N'REPLAY_DUPLICATED_ROWS',1;
PRINT 'PASS generic run, repeated capability, native input array/string forms, incomplete-index reporting and idempotent ingestion';
GO\n`;
const emptyEvents=[{cursor:1,at:'2026-01-01T00:00:01Z',kind:'run.started',payload:{}},{cursor:2,at:'2026-01-01T00:00:02Z',kind:'run.exited',payload:{state:'failed'}}];
const emptyBytes=brotliCompressSync(Buffer.from(JSON.stringify(emptyEvents)));
add('no-nested-calls-fixture','direct-read',[{first_cursor:1,last_cursor:2,record_count:2,content_digest:crypto.createHash('sha256').update(emptyBytes).digest('hex'),content:emptyBytes.toString('base64')}]);
sql+=table+`INSERT @chain EXEC evidence.inspect_run_call_chain @run_id='no-nested-calls-fixture';
IF EXISTS(SELECT 1 FROM @chain) THROW 51000,N'EMPTY_TRACE_INVENTED_CALLS',1;
IF (SELECT COUNT(*) FROM evidence.run_call_chain_chunk WHERE run_id='no-nested-calls-fixture')<>1 THROW 51000,N'EMPTY_TRACE_NOT_INDEXED',1;
PRINT 'PASS retained failed run with no nested invocations returns an indexed empty chain';
GO\n`;
if(nativeFile){
 let r=JSON.parse(fs.readFileSync(nativeFile,'utf8').replace(/^\uFEFF/,'')),chunks=r.value?.chunks??r.value??r;if(typeof chunks==='string')chunks=JSON.parse(chunks);
 const run=chunks[0].run_id;add(run,'request-capability-from-objective-v3',chunks);
 const s=JSON.parse(fs.readFileSync(new URL('../../docs/sla/agent-loop-verifications/2026-11-09-msft-latency/sql-inspection/trace-snapshot.json',dir),'utf8'));
 const expected=s.events.filter(e=>e.kind==='nested-capability-invocation.v1').map(e=>({cursor_id:e.cursor,event_at:e.at,capability_id:e.payload.capabilityId,position:e.cursor<310?'BEFORE_EV2':e.cursor===310?'EV2_START':'AFTER_EV2_START',enclosing_ov3_stage:e.payload.rootExecutionId.split('execution:graph:request-capability-from-objective-v3:cell:mechanic:request-capability-from-objective-v3.')[1].split(':')[0],root_execution_id:e.payload.rootExecutionId}));
 sql+=table+`INSERT @chain EXEC evidence.inspect_run_call_chain @run_id=${lit(run)};
DECLARE @expected nvarchar(max)=${jsonlit(expected)};
IF (SELECT COUNT(*) FROM @chain)<>14 OR EXISTS(SELECT 1 FROM @chain WHERE source_snapshot_matches<>1) THROW 51000,N'NATIVE_CALL_POPULATION_DIFFERS',1;
IF EXISTS(SELECT cursor_id,event_at,capability_id,position,enclosing_ov3_stage,root_execution_id FROM @chain EXCEPT
 SELECT * FROM OPENJSON(@expected) WITH(cursor_id bigint,event_at datetimeoffset(7),capability_id nvarchar(1024),position nvarchar(max),enclosing_ov3_stage nvarchar(max),root_execution_id nvarchar(max)))
 THROW 51000,N'NATIVE_SEVEN_COLUMN_READBACK_DIFFERS',1;
PRINT 'PASS exact seven columns and all 14 rows from the owner-provided native call chain';
GO\n`;
}
sql+=`IF (SELECT COUNT(*) FROM sys.parameters WHERE object_id=OBJECT_ID(N'evidence.inspect_run_call_chain') AND parameter_id>0)<>1 THROW 51000,N'READER_HAS_EXTRA_PARAMETERS',1;
PRINT 'PASS public reader has exactly one parameter: @run_id';
GO\n`;
fs.writeFileSync(target,'\uFEFF'+sql);
