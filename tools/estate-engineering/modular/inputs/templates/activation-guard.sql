-- Readback of preserved definitions and exact membership is required on every
-- activation attempt; an unrelated newer selection is never overwritten.
IF EXISTS(SELECT 1 FROM OPENJSON(@activation,'$.dependencies')
 WITH(kind nvarchar(64),namespace nvarchar(400),id nvarchar(400),digest varchar(64)) p
 OUTER APPLY(SELECT COUNT_BIG(*) n,MIN(LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))) digest
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=p.kind COLLATE Latin1_General_100_BIN2
 AND d.namespace_id=p.namespace COLLATE Latin1_General_100_BIN2 AND d.declared_id=p.id COLLATE Latin1_General_100_BIN2) live
 WHERE live.n<>1 OR live.digest IS NULL OR live.digest<>p.digest)
 THROW 51000,N'LOOP_ACTIVATION_PRESERVED_DEPENDENCY_CHANGED',1;
DECLARE @memberVersion bigint=(SELECT ec.capability_version_pk FROM model.estate_capability ec
 JOIN model.capability c ON c.capability_pk=ec.capability_pk JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk AND ns.namespace_id=N'sidefx:capabilities'
 WHERE ec.estate_model_pk=@estate AND c.capability_id=@cap COLLATE Latin1_General_100_BIN2);
IF @memberVersion IS NULL OR EXISTS(
 SELECT s.scenario_id COLLATE Latin1_General_100_BIN2 FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk=cs.scenario_pk WHERE cs.capability_version_pk=@memberVersion
 EXCEPT SELECT JSON_VALUE(value,'$.scenarioId') COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@activation,'$.document.scenarios'))
 OR EXISTS(
 SELECT JSON_VALUE(value,'$.scenarioId') COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@activation,'$.document.scenarios')
 EXCEPT SELECT s.scenario_id COLLATE Latin1_General_100_BIN2 FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk=cs.scenario_pk WHERE cs.capability_version_pk=@memberVersion)
 THROW 51000,N'LOOP_ACTIVATION_SELECTED_MEMBERSHIP_CHANGED',1;
