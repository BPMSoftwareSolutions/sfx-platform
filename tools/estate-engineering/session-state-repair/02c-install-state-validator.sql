/* 02 — Install analysis.objective_loop_state_assert_v1
Estate database sidefx. Execute this unit separately. Earlier successful units remain committed.
Repair ov3-session-state-20261108.1. No workflow rebuild, host, consumer, kernel or identity-schema change.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_STATE_REPAIR_REQUIRES_SIDEFX',1;
IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_STATE_REPAIR_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_STATE_REPAIR_ESTATE_MISSING',1;
DECLARE @repair nvarchar(200)=N'ov3-session-state-20261108.1',@cap nvarchar(400)=N'request-capability-from-objective-v3',@profileId nvarchar(400)=N'ov3-typed-loop-20261108.1.activation.1';
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'LOOP_STATE_REPAIR_WRITER_BUSY_RETRY_UNIT',1;
DECLARE @candidate nvarchar(max),@candidateRef nvarchar(71);
SELECT @candidateRef=JSON_VALUE(definition_json,'$.semantics.candidateDigest') FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND namespace_id=N'sidefx:objective-control-repairs' AND declared_id=@repair COLLATE Latin1_General_100_BIN2;
IF ISNULL(@candidateRef,N'')<>N'sha256:c9db9a63f368d6d1f2e1706b946b7aac9a074acd675f31e10623dd23a8ebccc7' THROW 51000,N'LOOP_STATE_REPAIR_RUN_01_RETAIN_CANDIDATE',1;
SELECT @candidate=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@candidateRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @candidate IS NULL THROW 51000,N'LOOP_STATE_REPAIR_CANDIDATE_BYTES_MISSING',1;
IF OBJECT_ID(N'analysis.objective_loop_state_reference_v1',N'U') IS NULL
 THROW 51000,N'LOOP_STATE_REPAIR_RUN_02_CREATE_STATE_REFERENCE',1;
DECLARE @tableId int=OBJECT_ID(N'analysis.objective_loop_state_reference_v1');
IF (SELECT COUNT(*) FROM sys.columns WHERE object_id=@tableId)<>3
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'session_id' AND TYPE_NAME(user_type_id)=N'uniqueidentifier' AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'state_key' AND TYPE_NAME(user_type_id)=N'nvarchar' AND max_length=240 AND collation_name=N'Latin1_General_100_BIN2' AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'content_digest' AND TYPE_NAME(user_type_id)=N'binary' AND max_length=32 AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.indexes i WHERE i.object_id=@tableId AND i.is_primary_key=1 AND i.type=1 AND i.is_disabled=0
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,1)=N'session_id'
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,2)=N'state_key'
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,3) IS NULL)
 THROW 51000,N'LOOP_STATE_REPAIR_STATE_REFERENCE_SCHEMA_CONFLICT',1;
DECLARE @body nvarchar(max);
SELECT @body=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0xc0873d846ae4898be1b2ad0195ae4ded68897aa7956adc86664344d89690ad3a AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @body IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>0xac34e41ddb7dec9769d63558a80d4a012a936f5d05ea5a680ea338b5dff06eff THROW 51000,N'LOOP_STATE_REPAIR_MODULE_SOURCE_MISSING_OR_CHANGED',1;
IF OBJECT_ID(N'analysis.objective_loop_state_assert_v1') IS NULL
BEGIN
 EXEC sys.sp_executesql @body;
INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0xc0873d846ae4898be1b2ad0195ae4ded68897aa7956adc86664344d89690ad3a,N'Independent storage helper; active controller unchanged.',N'analysis.objective_loop_state_assert_v1',N'PROCEDURE',0xac34e41ddb7dec9769d63558a80d4a012a936f5d05ea5a680ea338b5dff06eff,@cap,N'writer',@repair,SYSUTCDATETIME());
END;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_assert_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_assert_v1'))))<>0xac34e41ddb7dec9769d63558a80d4a012a936f5d05ea5a680ea338b5dff06eff THROW 51000,N'LOOP_STATE_REPAIR_MODULE_MISMATCH_objective_loop_state_assert_v1',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'STORAGE_HELPER_VERIFIED' status,N'03-activate-controller-repair.sql' next_script;
