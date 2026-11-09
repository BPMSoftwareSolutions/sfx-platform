/* 00 Inspect independently committed contributions
Estate database sidefx. Execute separately; never wrap the packet in an outer transaction.
ov3-structured-objective-20261108.1. Previously committed work remains intact. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'OBJECTIVE_REPAIR_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'OBJECTIVE_REPAIR_ESTATE_REQUIRED',1;
DECLARE @repair nvarchar(200)=N'ov3-structured-objective-20261108.1',@profileId nvarchar(400)=N'ov3-typed-loop-20261108.1.activation.1';
DECLARE @steps TABLE(ordinal int,script nvarchar(100),status nvarchar(100));
INSERT @steps SELECT 1,N'01-retain-contract.sql',CASE WHEN EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_STRUCTURED_REPAIR' AND declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(definition_json,'$.semantics.candidateDigest')=N'sha256:db702fd72d672b9c7270a3adf4e7ab0393ffa0a3171a1e29e5a56471d61e6bc2') THEN N'COMPLETE' ELSE N'RETAIN_OR_REVIEW' END;
INSERT @steps VALUES(2,N'02-install-validator.sql',CASE WHEN OBJECT_ID(N'analysis.objective_contract_validate_v1') IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_validate_v1'))))=0x8cfe31c268fe6297a024309403b27bfed44b83fb26725a0c2d51ec70ec077ace THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);
INSERT @steps VALUES(3,N'03-install-handoff.sql',CASE WHEN OBJECT_ID(N'analysis.objective_handoff_assert_v1') IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_handoff_assert_v1'))))=0x2bf23a176284aabe73927c9586babad11d7267d0851749894d81a7bfac75c7f8 THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);
INSERT @steps VALUES(4,N'04-install-entry.sql',CASE WHEN OBJECT_ID(N'analysis.objective_contract_entry_v1') IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_entry_v1'))))=0x1c145c605a6c4d7b7f3717670b8e5207e1ea2fbf8dc78c17f5ea30d72c5fe754 THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);
INSERT @steps VALUES(5,N'05-install-indicators.sql',CASE WHEN OBJECT_ID(N'analysis.read_objective_contract_indicators_v1') IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_contract_indicators_v1'))))=0x2995a947afbcc8bb6afeea29bce38ecd130194a3709c51df22765482efbcb642 THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);
INSERT @steps VALUES(6,N'06-activate-controller.sql',CASE WHEN OBJECT_ID(N'analysis.objective_agent_step_typed_v1') IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))))=0xdcd8c68ae78af30ba56b246359f00dd6db83162b0b1a01f99ba27829a30cbd29 THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);
SELECT * FROM @steps ORDER BY ordinal;
SELECT COALESCE((SELECT TOP(1) script FROM @steps WHERE status<>N'COMPLETE' ORDER BY ordinal),N'07-readback.sql') next_script;
