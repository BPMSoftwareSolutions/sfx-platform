/* 04 — Independently install analysis.read_objective_loop_indicators_v1
Estate database [sidefx]. Execute this file separately; do not wrap the packet
in an outer transaction. Previously committed altitudes remain intact on failure.
Candidate ov3-typed-loop-20261108.1. No consumer, API host, kernel or identity schema changes.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_REPAIR_REQUIRES_SIDEFX_ESTATE_DATABASE',1;
IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_ALTITUDE_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_REPAIR_CURRENT_ESTATE_REQUIRED',1;
DECLARE @cap nvarchar(400)=N'request-capability-from-objective-v3',@candidate nvarchar(200)=N'ov3-typed-loop-20261108.1';
DECLARE @candidateNs nvarchar(400)=N'sidefx:objective-control-candidates';
DECLARE @featureHex varchar(64)='06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6',@dslHex varchar(64)='6e6bbae1b204e51924dd097f13381ac37215d6bf59f63f4e636a11758475b6fb';
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'LOOP_ALTITUDE_WRITER_BUSY_RETRY_THIS_FILE',1;

DECLARE @compiled nvarchar(max),@compiledRef nvarchar(71);
SELECT @compiledRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.compiled' COLLATE Latin1_General_100_BIN2;
SELECT @compiled=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@compiledRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @compiled IS NULL THROW 51000,N'LOOP_ALTITUDE_COMPILED_NOT_RETAINED_RUN_ITS_SCRIPT',1;

IF ISNULL(JSON_VALUE(@compiled,'$.status'),N'')<>N'COMPILED' OR ISNULL(JSON_VALUE(@compiled,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@compiled,'$.document.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@compiled,'$.document.feature.digest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_REVISION_DIFFERS',1;
DECLARE @expectedDocument varchar(64)=SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64);
IF @expectedDocument IS NULL OR LEN(@expectedDocument)<>64 OR TRY_CONVERT(binary(32),@expectedDocument,2) IS NULL
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_DIGEST_MISSING',1;

DECLARE @module nvarchar(400)=N'analysis.read_objective_loop_indicators_v1',@kind nvarchar(20)=N'PROCEDURE';
DECLARE @body nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'CREATE OR ALTER PROCEDURE analysis.read_objective_loop_indicators_v1'
 +NCHAR(10)
 +N' @since datetime2(7)=NULL,@conversation_id nvarchar(64)=NULL'
 +NCHAR(10)
 +N'WITH EXECUTE AS OWNER'
 +NCHAR(10)
 +N'AS'
 +NCHAR(10)
 +N'BEGIN'
 +NCHAR(10)
 +N' SET NOCOUNT ON;'
 +NCHAR(10)
 +N' IF @since IS NULL SET @since=DATEADD(day,-30,SYSUTCDATETIME());'
 +NCHAR(10)
 +N' ;WITH rows AS ('
 +NCHAR(10)
 +N'  SELECT a.artifact_kind,a.content_artifact_pk,a.registered_date,co.content_digest,'
 +NCHAR(10)
 +N'   CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j,'
 +NCHAR(10)
 +N'   ROW_NUMBER() OVER(PARTITION BY a.artifact_kind ORDER BY a.content_artifact_pk) first_observation'
 +NCHAR(10)
 +N'  FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest'
 +NCHAR(10)
 +N'  WHERE a.artifact_kind LIKE N''objective-pursuit:%#%'''
 +NCHAR(10)
 +N' ), observations AS ('
 +NCHAR(10)
 +N'  SELECT *,TRY_CONVERT(datetime2(7),JSON_VALUE(j,''$.control.startedAt'')) started_at,'
 +NCHAR(10)
 +N'   TRY_CONVERT(datetime2(7),JSON_VALUE(j,''$.control.observedAt'')) observed_at'
 +NCHAR(10)
 +N'  FROM rows WHERE first_observation=1 AND ISJSON(j)=1 AND JSON_VALUE(j,''$.control.contractId'')=N''objective-loop-control.v1'''
 +NCHAR(10)
 +N' )'
 +NCHAR(10)
 +N' SELECT JSON_VALUE(j,''$.control.controllerRevision'') controller_revision,'
 +NCHAR(10)
 +N'  JSON_VALUE(j,''$.control.selectorReceipt.model'') selector_model,'
 +NCHAR(10)
 +N'  COUNT_BIG(*) observed_turns,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,''$.action'')=N''CALL'' AND JSON_VALUE(j,''$.blocked'') IS NULL,1,0))) issued_business_calls,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,''$.blocked'') IN (N''REPEATED_CALL'',N''COMPLETED_ACTION_ALREADY_RETAINED''),1,0))) rejected_repeats,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,''$.blocked'')=N''PROCEDURE_IDENTITY_KIND_MISMATCH'',1,0))) rejected_identity_mismatches,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,''$.blocked'')=N''PRIOR_EFFECT_RECONCILIATION_REQUIRED'',1,0))) uncertain_effects_not_reissued,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_QUERY(j,''$.control.continuation'') IS NOT NULL,1,0))) retained_continuations,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(observed_at>=started_at,1,0))) timed_turns,'
 +NCHAR(10)
 +N'  AVG(CASE WHEN observed_at>=started_at THEN CONVERT(decimal(20,3),DATEDIFF_BIG(millisecond,started_at,observed_at))/1000 END) mean_disposed_turn_seconds,'
 +NCHAR(10)
 +N'  SUM(TRY_CONVERT(bigint,JSON_VALUE(j,''$.control.selectorReceipt.usage.input_tokens''))) observed_selector_input_tokens,'
 +NCHAR(10)
 +N'  SUM(TRY_CONVERT(bigint,JSON_VALUE(j,''$.control.selectorReceipt.usage.output_tokens''))) observed_selector_output_tokens,'
 +NCHAR(10)
 +N'  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,''$.control.selectorReceipt.usage.input_tokens'') IS NULL,1,0))) missing_selector_usage,'
 +NCHAR(10)
 +N'  N''UNVERIFIED: diagnostic projection; complete admitted-attempt population, exact identity-role binding joins and qualified progress assessments remain required for SLO attainment.'' attainment'
 +NCHAR(10)
 +N' FROM observations'
 +NCHAR(10)
 +N' WHERE started_at>=@since AND (@conversation_id IS NULL OR JSON_VALUE(j,''$.control.originalRequestId'')=@conversation_id COLLATE Latin1_General_100_BIN2)'
 +NCHAR(10)
 +N' GROUP BY JSON_VALUE(j,''$.control.controllerRevision''),JSON_VALUE(j,''$.control.selectorReceipt.model'');'
 +NCHAR(10)
 +N'END;'
 +NCHAR(10);
DECLARE @sourceExpected binary(32)=0x766bbb73098954ad79fd277e394775d6f6c0a332ad39a69b2b680a4e12b8fec6,@expected binary(32)=0x37a52ee52dbe01104585dace806dfa53b299550f42b1f33a9ae0ff608047451c;
DECLARE @before nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>@sourceExpected THROW 51000,N'LOOP_REPAIR_EMBEDDED_MODULE_BYTES_CHANGED',1;
IF OBJECT_ID(@module) IS NOT NULL AND (@before IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@before))<>@expected)
 THROW 51000,N'LOOP_REPAIR_HELPER_REVISION_DIFFERS_PRESERVE_CURRENT_WORK',1;

DECLARE @bodyBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@body COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @bodyHash binary(32)=HASHBYTES('SHA2_256',@bodyBytes);
IF @bodyHash<>0x5e8671926ecff10126e184a83f9591ed1731007ef4b8b064669dd1d966ebb4b9 THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash AND content_bytes<>@bodyBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@bodyHash,@bodyBytes,DATALENGTH(@bodyBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash AND content_bytes=@bodyBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

IF @before IS NULL
BEGIN
 EXEC sys.sp_executesql @body;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',@bodyHash,N'Independent authoring altitude; workflow activation is separate.',@module,@kind,@expected,@cap,N'writer',@candidate,SYSUTCDATETIME());
END;
DECLARE @after nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF @after IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after))<>@expected
BEGIN SELECT @module module_name,CONVERT(varchar(64),@expected,2) expected_sha256_utf16le,CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after)),2) actual_sha256_utf16le;
 THROW 51000,N'LOOP_REPAIR_MODULE_READBACK_MISMATCH',1; END;
DECLARE @grantee sysname,@grantState char(1),@grantSql nvarchar(max);
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;

SELECT CASE WHEN @before IS NULL THEN N'MODULE_COMMITTED' ELSE N'MODULE_ALREADY_PRESENT_VERIFIED' END status,@module module_name,N'sha256:'+CONVERT(varchar(64),@expected,2) definition_digest_utf16le,
 N'05-bind-models-and-profile.sql' next_script;
