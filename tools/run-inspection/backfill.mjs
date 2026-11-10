// Infrastructure backfill; preserves completed indexes across restarts.
// Public inspection remains EXEC evidence.inspect_run_call_chain @run_id=... .
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {configuredEndpoint} from '../../clients/api/sfx-api.mjs';
const config={endpoint:configuredEndpoint({})};
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-call-chain-backfill-'));
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1];};
const lower=arg('--lower')??'',upper=arg('--upper');
const pageBytes=Number(arg('--page-bytes')??3932160);
const missingOnly=process.argv.includes('--missing-only');
const checkpointPath=arg('--checkpoint');
const saved=checkpointPath&&fs.existsSync(checkpointPath)?JSON.parse(fs.readFileSync(checkpointPath,'utf8')):null;
// Operator recovery scope; routine SQL inspection still accepts only @run_id.
const runArg=process.argv.indexOf('--run-id');
const runId=runArg<0?null:process.argv[runArg+1];
async function api(statement,input={}){
 const started=Date.now();
 const file=path.join(temp,'input.json');
 fs.writeFileSync(file,JSON.stringify({dataSource:'sfx-identity-database',statement,resultColumn:'value',input}));
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('../../clients/api/sfx-api.mjs',import.meta.url)),
  'capability','observe','sql-database-reader','--input','@'+file,'--json','--timeout','90'],
  {encoding:'utf8',maxBuffer:64*1024*1024,timeout:100000,windowsHide:true});
 const requestRunId=result.stderr?.match(/Run ([\w-]+)/)?.[1];
 if(result.error||result.status!==0)throw Error('API backfill failed; retained run '+(requestRunId??'not admitted')+'; completed indexes remain. '+(result.error?.code??''));
 console.log(JSON.stringify({requestRunId,elapsedMs:Date.now()-started}));
 const body=JSON.parse(result.stdout.replace(/^\uFEFF/,''));if(body.status!=='READ')throw Error('Identity SQL did not return a result.');
 return typeof body.value==='string'?JSON.parse(body.value):body.value;
}
try{
 const {cutoff}=saved??await api("SELECT (SELECT SYSUTCDATETIME() cutoff FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;");
 if(saved&&(saved.endpoint!==config.endpoint||saved.lower!==lower||saved.upper!==upper||saved.runId!==runId||Boolean(saved.missingOnly)!==missingOnly))throw Error('Checkpoint belongs to another migration scope.');
 let chunks=saved?.indexedChunks??0,invocations=saved?.indexedInvocations??0,afterRun=saved?.afterRun??lower,afterCursor=saved?.afterCursor??0;
 function save(complete=false){if(!checkpointPath)return;fs.mkdirSync(path.dirname(path.resolve(checkpointPath)),{recursive:true});const next=checkpointPath+'.next';fs.writeFileSync(next,JSON.stringify({endpoint:config.endpoint,cutoff,lower,upper,runId,missingOnly,afterRun,afterCursor,indexedChunks:chunks,indexedInvocations:invocations,complete},null,2)+'\n');fs.renameSync(next,checkpointPath);}
 for(;;){
  const page=await api(`SET NOCOUNT ON;
   DECLARE @cutoff datetime2=TRY_CONVERT(datetime2,JSON_VALUE(@input,'$.cutoff'));
   DECLARE @run varchar(128)=JSON_VALUE(@input,'$.runId'),@upper varchar(128)=JSON_VALUE(@input,'$.upper');
   DECLARE @afterRun varchar(128)=JSON_VALUE(@input,'$.afterRun'),@afterCursor bigint=TRY_CONVERT(bigint,JSON_VALUE(@input,'$.afterCursor'));
   SELECT TOP(8192) t.run_id,t.first_cursor,t.last_cursor,t.record_count,t.content_digest,DATALENGTH(t.content) content_bytes INTO #candidates
   FROM evidence.run_trace_chunk t WHERE t.received_at<=@cutoff ${runId?'AND t.run_id=@run':''}
   AND (@upper IS NULL OR t.run_id<@upper)
   AND t.run_id>=@afterRun
   AND (t.run_id>@afterRun OR (t.run_id=@afterRun AND t.first_cursor>@afterCursor))
   ${missingOnly?`AND NOT EXISTS(SELECT 1 FROM evidence.run_call_chain_chunk indexed
    WHERE indexed.run_id=t.run_id COLLATE Latin1_General_100_BIN2
    AND indexed.first_cursor=t.first_cursor AND indexed.source_digest=t.content_digest)`:''}
   ORDER BY t.run_id,t.first_cursor;
   ;WITH sized AS(SELECT *,SUM(CONVERT(bigint,content_bytes)) OVER(ORDER BY run_id,first_cursor ROWS UNBOUNDED PRECEDING) cumulativeBytes,
    ROW_NUMBER() OVER(ORDER BY run_id,first_cursor) rn FROM #candidates)
   SELECT run_id,first_cursor,last_cursor,record_count,content_digest INTO #page FROM sized WHERE cumulativeBytes<=CONVERT(bigint,JSON_VALUE(@input,'$.pageBytes')) OR rn=1;
   DECLARE @chunks nvarchar(max)=(SELECT t.run_id,t.first_cursor,t.last_cursor,t.record_count,
    LOWER(CONVERT(varchar(64),t.content_digest,2)) content_digest,source.content FROM #page t
    JOIN evidence.run_trace_chunk source ON source.run_id=t.run_id AND source.first_cursor=t.first_cursor
    WHERE NOT EXISTS(
    SELECT 1 FROM evidence.run_call_chain_chunk i WHERE i.run_id=t.run_id COLLATE Latin1_General_100_BIN2
    AND i.first_cursor=t.first_cursor AND i.source_digest=t.content_digest)
   ORDER BY t.run_id,t.first_cursor FOR JSON PATH);
   SELECT (SELECT COUNT(*) pageCount,(SELECT TOP(1) run_id FROM #page ORDER BY run_id DESC,first_cursor DESC) lastRun,
    (SELECT TOP(1) first_cursor FROM #page ORDER BY run_id DESC,first_cursor DESC) lastCursor,
   JSON_QUERY(COALESCE(@chunks,N'[]')) chunks FROM #page FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;`,{cutoff,afterRun,afterCursor,upper,pageBytes,...(runId?{runId}:{})});
  if(!page.pageCount)break;
  afterRun=page.lastRun;afterCursor=page.lastCursor;
  const rows=page.chunks;
  if(!Array.isArray(rows))throw Error('Backfill page did not return chunks; returned fields: '+Object.keys(page??{}).join(','));
  if(!rows.length){save();continue;}
  const batch=rows.map(c=>{
   const bytes=Buffer.from(c.content,'base64');
   if(crypto.createHash('sha256').update(bytes).digest('hex')!==c.content_digest)throw Error('Native chunk digest mismatch; original evidence remains unchanged.');
   const events=JSON.parse(brotliDecompressSync(bytes).toString('utf8'));
   if(events.length!==c.record_count||events[0]?.cursor!==c.first_cursor||events.at(-1)?.cursor!==c.last_cursor)throw Error('Native chunk cursor/count mismatch.');
   const calls=events.filter(e=>e.kind==='nested-capability-invocation.v1').map(e=>({cursor:e.cursor,at:e.at,kind:e.kind,payload:Object.fromEntries(['capabilityId','rootExecutionId','parentRootExecutionId','invokingCellId'].filter(k=>e.payload[k]!==undefined).map(k=>[k,e.payload[k]]))}));
   invocations+=calls.length;
   return {runId:c.run_id,first:c.first_cursor,last:c.last_cursor,count:c.record_count,digest:c.content_digest,events:calls};
  });
  await api(`SET NOCOUNT ON; SET XACT_ABORT ON;
   DECLARE @rows TABLE(n int IDENTITY,run_id varchar(128),first_cursor bigint,last_cursor bigint,record_count int,digest binary(32),events nvarchar(max));
   INSERT @rows SELECT runId,first_cursor,last_cursor,record_count,CONVERT(binary(32),digest,2),events FROM OPENJSON(@input,'$.chunks') WITH(runId varchar(128),first_cursor bigint '$.first',last_cursor bigint '$.last',record_count int '$.count',digest varchar(64),events nvarchar(max) AS JSON);
   DECLARE @n int=1,@run varchar(128),@first bigint,@last bigint,@count int,@digest binary(32),@events nvarchar(max);
   BEGIN TRANSACTION;
   WHILE @n<=(SELECT COUNT(*) FROM @rows) BEGIN
    SELECT @run=run_id,@first=first_cursor,@last=last_cursor,@count=record_count,@digest=digest,@events=events FROM @rows WHERE n=@n;
    EXEC evidence.index_run_call_chain_chunk @run_id=@run,@first_cursor=@first,@last_cursor=@last,@record_count=@count,@source_digest=@digest,@events_json=@events;
    SET @n+=1;
   END;
   COMMIT TRANSACTION;
   SELECT (SELECT N'INDEXED' status,COUNT(*) chunks FROM @rows FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;`,{chunks:batch});
  chunks+=rows.length;save();console.log(JSON.stringify({indexedChunks:chunks,indexedInvocations:invocations}));
 }
 save(true);
 console.log(JSON.stringify({status:'HISTORICAL_BACKFILL_COMPLETE',scope:runId??'ALL_BEFORE_CUTOFF',cutoff,indexedChunks:chunks,indexedInvocations:invocations}));
}catch(e){console.error(e.message);process.exitCode=1;}
finally{fs.rmSync(path.join(temp,'input.json'),{force:true});fs.rmdirSync(temp);}
