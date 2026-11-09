/* 00 Read independently committed progress. Estate database sidefx. ov3-entry-recovery-20261108.1.
Execute each file separately; completed earlier units remain committed. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'ENTRY_REPAIR_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@repair nvarchar(200)=N'ov3-entry-recovery-20261108.1';
IF @estate IS NULL THROW 51000,N'ENTRY_REPAIR_ESTATE_REQUIRED',1;
SELECT N'01-retain-contract.sql' script,CASE WHEN EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_ENTRY_REPAIR' AND declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(definition_json,'$.semantics.candidateDigest')=N'sha256:88ed2ed5a3c20e8b90e6676aa9bef92368e3f56490265e066dce518b474c342e') THEN N'RETAINED' ELSE N'RETAIN_OR_REVIEW' END status;
SELECT N'02-install-transition.sql' script,N'analysis.objective_entry_transition_v1' object_name,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_entry_transition_v1'))))=0xca32d49d4f1fe980c61d715c791495262a842997c54642873321fdcb8e2cf988 THEN N'EXACT_MODULE_PRESENT' ELSE N'INSTALL_OR_REVIEW' END status;
SELECT N'03-activate-entry.sql' script,N'analysis.objective_contract_entry_v1' object_name,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_entry_v1'))))=0x6584343f62f40f7289247c44a3743b79e348e030eabc3d44ae6a2a6026d7adbd THEN N'EXACT_MODULE_PRESENT' ELSE N'INSTALL_OR_REVIEW' END status;
SELECT N'03-activate-entry.sql' script,N'analysis.objective_agent_step_typed_v1' object_name,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))))=0x6d43d3121dd4e346c774f3d458d052d9ad4c3fcd783685a970561ed8c96bd988 THEN N'EXACT_MODULE_PRESENT' ELSE N'INSTALL_OR_REVIEW' END status;
SELECT N'04-readback.sql' required_independent_readback,N'No operational acceptance claimed' qualification;
