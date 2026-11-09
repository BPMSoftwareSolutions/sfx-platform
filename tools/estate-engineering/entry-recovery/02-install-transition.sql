/* 02 Install deterministic entry policy and diagnostics. Estate database sidefx. ov3-entry-recovery-20261108.1.
Execute each file separately; completed earlier units remain committed. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'ENTRY_REPAIR_REQUIRES_SIDEFX',1;
IF @@TRANCOUNT<>0 THROW 51000,N'ENTRY_REPAIR_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@repair nvarchar(200)=N'ov3-entry-recovery-20261108.1';
IF @estate IS NULL THROW 51000,N'ENTRY_REPAIR_ESTATE_REQUIRED',1;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int; EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'ENTRY_REPAIR_WRITER_BUSY_RETRY_UNIT',1;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition d JOIN source.content_object c ON c.content_digest=0x88ed2ed5a3c20e8b90e6676aa9bef92368e3f56490265e066dce518b474c342e WHERE d.estate_model_pk=@estate AND d.object_kind=N'OBJECTIVE_ENTRY_REPAIR' AND d.namespace_id=N'sidefx:objective-control' AND d.declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(d.definition_json,'$.semantics.candidateDigest')=N'sha256:88ed2ed5a3c20e8b90e6676aa9bef92368e3f56490265e066dce518b474c342e' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest) THROW 51000,N'ENTRY_REPAIR_RUN_01_RETAIN_CONTRACT',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_get_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_get_v1'))))<>0xb34029c4e1a6c0f43d9d1b03d458a4ba37620b8ede256a04fabe487490880d2c THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_loop_state_get_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_put_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_put_v1'))))<>0x18039ebc0f88167a3305856fe481e4075d42ecff27e68608db71da59f9402349 THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_loop_state_put_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_assert_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_assert_v1'))))<>0xac34e41ddb7dec9769d63558a80d4a012a936f5d05ea5a680ea338b5dff06eff THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_loop_state_assert_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_validate_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_validate_v1'))))<>0x8cfe31c268fe6297a024309403b27bfed44b83fb26725a0c2d51ec70ec077ace THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_contract_validate_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_handoff_assert_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_handoff_assert_v1'))))<>0x2bf23a176284aabe73927c9586babad11d7267d0851749894d81a7bfac75c7f8 THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_handoff_assert_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_contract_indicators_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_contract_indicators_v1'))))<>0x2995a947afbcc8bb6afeea29bce38ecd130194a3709c51df22765482efbcb642 THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_read_objective_contract_indicators_v1',1;
DECLARE @body0 nvarchar(max),@before0 binary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1'))));
SELECT @body0=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x64a67d9059a22215dcf707bc5456297c5330a28c979abb4b7ff2c487914f5e5f AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @body0 IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body0))<>0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988 THROW 51000,N'ENTRY_REPAIR_RETAINED_MODULE_CHANGED',1;
IF @before0 IS NOT NULL AND @before0<>0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988 THROW 51000,N'ENTRY_REPAIR_TRANSITION_REVISION_CONFLICT',1;
IF @before0 IS NULL OR @before0<>0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988
BEGIN
 IF @before0 IS NOT NULL SET @body0=STUFF(@body0,1,6,N'ALTER');
 EXEC sys.sp_executesql @body0;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1'))))<>0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988 THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_entry_transition_v1',1;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at) VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0x64a67d9059a22215dcf707bc5456297c5330a28c979abb4b7ff2c487914f5e5f,N'Forward source-provenance and deterministic-entry/retry repair.',N'analysis.objective_entry_transition_v1',N'PROCEDURE',0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988,N'request-capability-from-objective-v3',N'writer',@repair,SYSUTCDATETIME());
END;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1'))))<>0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988 THROW 51000,N'ENTRY_REPAIR_MODULE_MISMATCH_objective_entry_transition_v1',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'TRANSITION_VERIFIED' status,N'03-activate-entry.sql' next_script;
