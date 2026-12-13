// Offline source amendment only. No database or network access.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const dir = new URL('./', import.meta.url);
const read = name => fs.readFileSync(new URL(name, dir), 'utf8');
const put = (name, value) => fs.writeFileSync(new URL(name, dir), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
const hash = (value, encoding) => crypto.createHash('sha256').update(value, encoding).digest('hex');
const id = 'ov3-remove-state-revalidation-20261109.1';
const prior = JSON.parse(read('../outcome-contract/candidate.json'));
const before = read('../outcome-contract/inputs/controller.sql');
const oldDigest = prior.modules.find(m => m.name === 'analysis.objective_agent_step_typed_v1').definitionDigestUtf16le;
assert.equal('sha256:' + hash(before, 'utf16le'), oldDigest);
const lf = before.replace(/\r\n/g, '\n');
const first = ` EXEC analysis.objective_loop_state_assert_v1 @keys=N'["oag_stack"]';\n`;
const start = lf.indexOf(' DECLARE @frameKeys nvarchar(max)=');
const end = lf.indexOf(' IF @step=', start);
assert.ok(start > 0 && end > start);
const second = lf.slice(start, end);
assert.equal(second.trim().split('\n').length, 3);
assert.ok(second.endsWith(' EXEC analysis.objective_loop_state_assert_v1 @keys=@frameKeys;\n'));
assert.equal(lf.split(first).length, 2);
const after = lf.replace(first, '').replace(second, '').replace(/\n/g, '\r\n');
assert.ok(!after.includes('objective_loop_state_assert_v1'));
const nextDigest = 'sha256:' + hash(after, 'utf16le');
const sourceDigest = 'sha256:' + hash(after);
fs.mkdirSync(new URL('inputs/', dir), { recursive: true });
put('inputs/controller.sql', after);
const candidate = { contractId: 'objective-state-revalidation-removal.v1', repairId: id,
  baseCandidate: 'ov3-typed-loop-20261108.1', requiresRepair: prior.repairId,
  module: 'analysis.objective_agent_step_typed_v1', priorDefinitionDigestUtf16le: oldDigest,
  definitionDigestUtf16le: nextDigest, sourceDigestUtf8: sourceDigest,
  runtimeCallsRemoved: 2, runtimeCallsAdded: 0,
  scope: 'Remove the two per-phase state assertions and their key-list construction. No replacement validation or storage/business/model change.' };
put('candidate.json', candidate);
const candidateDigest = 'sha256:' + hash(JSON.stringify(candidate));
const literal = s => `N'${s.replace(/'/g, "''")}'`;
const normalized = `CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) END`;
put('01-remove-state-revalidation.sql', `/* One-time estate installation in sidefx. Removes runtime work; adds none.
   Prior completed requests and source revisions remain retained. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'REMOVE_STATE_REVALIDATION_REQUIRES_SIDEFX',1;
DECLARE @source nvarchar(max)=${normalized};
DECLARE @current binary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source));
IF @current=0x${nextDigest.slice(7)} BEGIN SELECT N'ALREADY_APPLIED' status; RETURN; END;
IF @current IS NULL OR @current<>0x${oldDigest.slice(7)} THROW 51000,N'REMOVE_STATE_REVALIDATION_SOURCE_REVISION_DIFFERS',1;
SET @source=REPLACE(@source,${literal(first.replace(/\n/g,'\r\n'))},N'');
SET @source=REPLACE(@source,${literal(second.replace(/\n/g,'\r\n'))},N'');
DECLARE @bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@source COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @digest binary(32)=HASHBYTES('SHA2_256',@bytes);
BEGIN TRY
 BEGIN TRANSACTION;
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@digest)
  INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@digest,@bytes,DATALENGTH(@bytes));
 SET @source=STUFF(@source,1,6,N'ALTER');
 EXEC sys.sp_executesql @source;
 DECLARE @profile nvarchar(max);
 SELECT @profile=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
  AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control'
  AND declared_id=N'ov3-typed-loop-20261108.1.activation.1';
 IF @profile IS NOT NULL
 BEGIN
  SET @profile=JSON_MODIFY(@profile,'$.stateStorage.readIntegrity',N'Per-phase state assertion removed by owner instruction; existing state storage is unchanged.');
  EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',
   @declared_id=N'ov3-typed-loop-20261108.1.activation.1',@semantics_json=@profile;
 END;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',@digest,N'Remove added per-phase state revalidation; no replacement runtime policy.',
 N'analysis.objective_agent_step_typed_v1',N'PROCEDURE',0x${nextDigest.slice(7)},N'request-capability-from-objective-v3',N'writer',N'${id}',SYSUTCDATETIME());
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'STATE_REVALIDATION_REMOVED' status,N'02-readback.sql' next_script;
`);
put('02-readback.sql', `-- Independent one-time installation readback. No objective request is admitted.
SET NOCOUNT ON;
DECLARE @source nvarchar(max)=${normalized};
SELECT CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))=0x${nextDigest.slice(7)}
 THEN N'EXACT_READBACK_PASSED_NATIVE_LATENCY_PENDING' ELSE N'REVISION_DIFFERS' END status,
 N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source)),2)) definition_digest,
 CASE WHEN CHARINDEX(N'objective_loop_state_assert_v1',@source)=0 THEN 0 ELSE 1 END contains_state_assertion_call;
`);
const files = ['01-remove-state-revalidation.sql','02-readback.sql'].map(file => {
  const bytes = fs.readFileSync(new URL(file,dir));return {file,sha256:hash(bytes),bytes:bytes.length};
});
put('manifest.json', { format:'objective-state-revalidation-removal.v1',repairId:id,baseCandidate:candidate.baseCandidate,
  requiresRepair:prior.repairId,candidateDigest,executionOrder:files.map(f=>f.file),files,
  modules:[{name:candidate.module,source:'inputs/controller.sql',sourceDigestUtf8:sourceDigest,definitionDigestUtf16le:nextDigest}],
  pendingContinuation:{sourceRunId:'9acf3f2d-b1f7-583a-6d13-a29ec06bb072',conversationId:'d898289b-64a6-4933-b17f-9b278fbd0a9b',resumeInputDigest:'sha256:'+hash(read('resume-input.json'))} });
console.log(JSON.stringify({candidateDigest,removedRuntimeCalls:2,addedRuntimeCalls:0,files}));
