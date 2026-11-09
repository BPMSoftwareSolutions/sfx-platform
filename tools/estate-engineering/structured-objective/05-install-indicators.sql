/* 05-install-indicators.sql
Estate database sidefx. Execute separately; never wrap the packet in an outer transaction.
ov3-structured-objective-20261108.1. Previously committed work remains intact. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'OBJECTIVE_REPAIR_REQUIRES_SIDEFX',1;
IF @@TRANCOUNT<>0 THROW 51000,N'OBJECTIVE_REPAIR_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'OBJECTIVE_REPAIR_ESTATE_REQUIRED',1;
DECLARE @repair nvarchar(200)=N'ov3-structured-objective-20261108.1',@profileId nvarchar(400)=N'ov3-typed-loop-20261108.1.activation.1';
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'OBJECTIVE_REPAIR_WRITER_BUSY_RETRY_UNIT',1;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition d JOIN source.content_object c ON c.content_digest=0xdb702fd72d672b9c7270a3adf4e7ab0393ffa0a3171a1e29e5a56471d61e6bc2 WHERE d.estate_model_pk=@estate AND d.object_kind=N'OBJECTIVE_STRUCTURED_REPAIR' AND d.namespace_id=N'sidefx:objective-control' AND d.declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(d.definition_json,'$.semantics.candidateDigest')=N'sha256:db702fd72d672b9c7270a3adf4e7ab0393ffa0a3171a1e29e5a56471d61e6bc2' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest) THROW 51000,N'OBJECTIVE_REPAIR_RUN_01_RETAIN_CONTRACT',1;
DECLARE @body nvarchar(max);
SELECT @body=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x72737d2ca4e6c58fe73bf642459f5fd338b38622ab3246b3e2670472ae10c6d7 AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @body IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>0x2995a947afbcc8bb6afeea29bce38ecd130194a3709c51df22765482efbcb642 THROW 51000,N'OBJECTIVE_REPAIR_RETAINED_MODULE_CHANGED',1;
IF OBJECT_ID(N'analysis.read_objective_contract_indicators_v1') IS NULL BEGIN EXEC sys.sp_executesql @body;
INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at) VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0x72737d2ca4e6c58fe73bf642459f5fd338b38622ab3246b3e2670472ae10c6d7,N'Forward-only structured-objective amendment; previous work retained.',N'analysis.read_objective_contract_indicators_v1',N'PROCEDURE',0x2995a947afbcc8bb6afeea29bce38ecd130194a3709c51df22765482efbcb642,N'request-capability-from-objective-v3',N'writer',@repair,SYSUTCDATETIME());
END;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_contract_indicators_v1')) IS NULL THROW 51000,N'OBJECTIVE_REPAIR_MISSING_read_objective_contract_indicators_v1_RUN_05',1;
IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_contract_indicators_v1'))))<>0x2995a947afbcc8bb6afeea29bce38ecd130194a3709c51df22765482efbcb642 THROW 51000,N'OBJECTIVE_REPAIR_REVISION_CONFLICT_read_objective_contract_indicators_v1',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'MODULE_VERIFIED' status;
