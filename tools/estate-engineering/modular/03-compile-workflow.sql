/* 03 — Compile retained workflow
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

DECLARE @source nvarchar(max),@sourceRef nvarchar(71);
SELECT @sourceRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.source' COLLATE Latin1_General_100_BIN2;
SELECT @source=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@sourceRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @source IS NULL THROW 51000,N'LOOP_ALTITUDE_SOURCE_NOT_RETAINED_RUN_ITS_SCRIPT',1;

IF ISNULL(JSON_VALUE(@source,'$.dslDigest'),N'')<>N'sha256:'+@dslHex OR ISNULL(JSON_VALUE(@source,'$.featureDigest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_SOURCE_REVISION_DIFFERS',1;
DECLARE @dsl nvarchar(max);
SELECT @dsl=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),@dslHex,2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @dsl IS NULL THROW 51000,N'LOOP_ALTITUDE_DSL_BYTES_MISSING',1;

DECLARE @compiled nvarchar(max),@compiledRef nvarchar(71);
SELECT @compiledRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.compiled' COLLATE Latin1_General_100_BIN2;
SELECT @compiled=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@compiledRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @compiledRef IS NOT NULL AND @compiled IS NULL THROW 51000,N'LOOP_ALTITUDE_COMPILED_RETAINED_BYTES_MISSING',1;

IF @compiled IS NULL
BEGIN
 DECLARE @compile TABLE(value nvarchar(max));
 DECLARE @compileInput nvarchar(max)=(SELECT @dsl source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 INSERT @compile EXEC analysis.compile_capability_dsl @input=@compileInput,@estate_model_pk=@estate;
 IF (SELECT COUNT(*) FROM @compile)<>1 THROW 51000,N'LOOP_ALTITUDE_COMPILER_RESULT_COUNT_INVALID',1;
 SELECT @compiled=value FROM @compile;
END;
IF ISNULL(JSON_VALUE(@compiled,'$.status'),N'')<>N'COMPILED'
BEGIN SELECT @compiled compiler_diagnostics; THROW 51000,N'LOOP_ALTITUDE_COMPILE_UNFINISHED_PRIOR_SOURCE_RETAINED',1; END;
IF ISNULL(JSON_VALUE(@compiled,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@compiled,'$.document.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@compiled,'$.document.feature.digest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_REVISION_DIFFERS',1;
DECLARE @document nvarchar(max)=JSON_QUERY(@compiled,'$.document');

DECLARE @documentBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@document COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @documentHash binary(32)=HASHBYTES('SHA2_256',@documentBytes);
IF @documentHash<>TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64),2) THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@documentHash AND content_bytes<>@documentBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@documentHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@documentHash,@documentBytes,DATALENGTH(@documentBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@documentHash AND content_bytes=@documentBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

IF ISNULL(JSON_VALUE(@compiled,'$.documentDigest'),N'')<>N'sha256:'+LOWER(CONVERT(varchar(64),@documentHash,2)) THROW 51000,N'LOOP_ALTITUDE_DOCUMENT_HASH_INVALID',1;

DECLARE @compiledBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@compiled COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @compiledHash binary(32)=HASHBYTES('SHA2_256',@compiledBytes);

IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@compiledHash AND content_bytes<>@compiledBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@compiledHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@compiledHash,@compiledBytes,DATALENGTH(@compiledBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@compiledHash AND content_bytes=@compiledBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @checkpointId nvarchar(400)=@candidate+N'.compiled';
DECLARE @checkpoint nvarchar(max)=(SELECT N'objective-loop-candidate-altitude.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'compiled' altitude,N'sha256:'+LOWER(CONVERT(varchar(64),@compiledHash,2)) payloadDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @prior nvarchar(max);
SELECT @prior=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2;
IF @prior IS NOT NULL AND (ISNULL(JSON_VALUE(@prior,'$.payloadDigest'),N'')<>JSON_VALUE(@checkpoint,'$.payloadDigest')
 OR ISNULL(JSON_VALUE(@prior,'$.candidateId'),N'')<>@candidate COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@prior,'$.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_CANDIDATE_DIFFERS_PRESERVE_COMPLETED_REVISION',1;
IF @prior IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE',@namespace_id=@candidateNs,@declared_id=@checkpointId,@semantics_json=@checkpoint;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.payloadDigest')=JSON_VALUE(@checkpoint,'$.payloadDigest'))
 THROW 51000,N'LOOP_ALTITUDE_DECLARATION_READBACK_MISSING',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;

SELECT N'COMPILED_CANDIDATE_RETAINED' status,JSON_VALUE(@compiled,'$.documentDigest') workflow_digest,N'04a-install-json-identity.sql' next_script;
