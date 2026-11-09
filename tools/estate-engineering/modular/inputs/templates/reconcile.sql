-- A compiled contribution is not necessarily the complete selected capability.
-- Preserve the reviewed existing members; do not prune live or historical rows.
DECLARE @priorActivation nvarchar(max);
SELECT @priorActivation=JSON_VALUE(definition_json,'$.semantics.payloadDigest')
FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2
 AND declared_id=@candidate+N'.activation' COLLATE Latin1_General_100_BIN2;
IF @priorActivation IS NOT NULL
BEGIN
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@priorActivation,8,64),2)
  AND HASHBYTES('SHA2_256',content_bytes)=content_digest)
  THROW 51000,N'LOOP_ACTIVATION_RETAINED_CONTENT_MISSING',1;
 DECLARE @replay nvarchar(max)=(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@priorActivation,8,64),2));
 IF ISNULL(JSON_VALUE(@replay,'$.contractId'),N'')<>N'objective-loop-activation-composition.v1'
  OR ISNULL(JSON_VALUE(@replay,'$.status'),N'')<>N'PREPARED'
  OR ISNULL(JSON_VALUE(@replay,'$.baseCompiledDigest'),N'')<>@compiledRef COLLATE Latin1_General_100_BIN2
  OR ISNULL(JSON_VALUE(@replay,'$.featureDigest'),N'')<>N'sha256:'+@activationFeatureHex
  THROW 51000,N'LOOP_ACTIVATION_REPLAY_REVISION_CONFLICT',1;
 COMMIT TRANSACTION;
 SELECT N'ACTIVATION_CANDIDATE_ALREADY_RETAINED' status,@priorActivation payload_digest,N'06b-bind-activation.sql' next_script;
 RETURN;
END;
DECLARE @selectedVersion bigint;
SELECT @selectedVersion=ec.capability_version_pk FROM model.estate_capability ec
 JOIN model.capability c ON c.capability_pk=ec.capability_pk
 JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk AND ns.namespace_id=N'sidefx:capabilities'
 WHERE ec.estate_model_pk=@estate AND c.capability_id=@cap COLLATE Latin1_General_100_BIN2;
IF @selectedVersion IS NULL THROW 51000,N'LOOP_ACTIVATION_CAPABILITY_NOT_SELECTED',1;
DECLARE @extra TABLE(id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,scenario_digest varchar(64),authority_digest varchar(64));
INSERT @extra SELECT id,scenario_digest,authority_digest FROM OPENJSON(@preservedScenarios)
 WITH(id nvarchar(400),scenario_digest varchar(64),authority_digest varchar(64));
IF EXISTS(SELECT id FROM @extra
 EXCEPT SELECT s.scenario_id COLLATE Latin1_General_100_BIN2 FROM model.capability_scenario cs
 JOIN model.scenario s ON s.scenario_pk=cs.scenario_pk WHERE cs.capability_version_pk=@selectedVersion)
 THROW 51000,N'LOOP_ACTIVATION_SCENARIO_SET_REVIEW_REQUIRED',1;
-- Exact bidirectional set check; the full candidate must describe every member.
IF EXISTS(SELECT s.scenario_id COLLATE Latin1_General_100_BIN2 FROM model.capability_scenario cs
 JOIN model.scenario s ON s.scenario_pk=cs.scenario_pk WHERE cs.capability_version_pk=@selectedVersion
 AND NOT EXISTS(SELECT 1 FROM @extra x WHERE x.id=s.scenario_id COLLATE Latin1_General_100_BIN2)
 AND NOT EXISTS(SELECT 1 FROM OPENJSON(@compiled,'$.document.scenarios') j WHERE JSON_VALUE(j.value,'$.scenarioId')=s.scenario_id COLLATE Latin1_General_100_BIN2))
 THROW 51000,N'LOOP_ACTIVATION_UNREVIEWED_SCENARIO',1;
DECLARE @assembled nvarchar(max)=JSON_QUERY(@compiled,'$.document');
DECLARE @dependencies TABLE(kind nvarchar(64),namespace nvarchar(400),id nvarchar(400),digest varchar(64));
DECLARE @sid nvarchar(400),@sd nvarchar(max),@ad nvarchar(max),@authority nvarchar(400),@ns nvarchar(400)=N'sidefx:capability:'+@cap;
DECLARE @scenarioVersion bigint,@inputVersion bigint,@outputVersion bigint;
DECLARE members CURSOR LOCAL FAST_FORWARD FOR SELECT id FROM @extra ORDER BY id;
OPEN members; FETCH NEXT FROM members INTO @sid;
WHILE @@FETCH_STATUS=0
BEGIN
 SET @sd=NULL; SET @ad=NULL;
 SELECT @sd=d.definition_json FROM analysis.v_selected_semantic_definition d JOIN @extra x ON x.id=d.declared_id COLLATE Latin1_General_100_BIN2
 WHERE d.estate_model_pk=@estate AND d.object_kind=N'SCENARIO' AND d.namespace_id=@ns COLLATE Latin1_General_100_BIN2 AND d.declared_id=@sid COLLATE Latin1_General_100_BIN2
 AND LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))=x.scenario_digest;
 IF @sd IS NULL THROW 51000,N'LOOP_ACTIVATION_PRESERVED_SCENARIO_REVISION_CHANGED',1;
 SET @authority=JSON_VALUE(@sd,'$.semantics.tags."event-authority"[0]');
 SELECT @ad=d.definition_json FROM analysis.v_selected_semantic_definition d JOIN @extra x ON x.id=@sid COLLATE Latin1_General_100_BIN2
 WHERE d.estate_model_pk=@estate AND d.object_kind=N'EXECUTION_AUTHORITY' AND d.namespace_id=@ns COLLATE Latin1_General_100_BIN2 AND d.declared_id=@authority COLLATE Latin1_General_100_BIN2
 AND LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))=x.authority_digest;
 IF @ad IS NULL THROW 51000,N'LOOP_ACTIVATION_PRESERVED_AUTHORITY_REVISION_CHANGED',1;
 INSERT @dependencies SELECT N'SCENARIO',@ns,@sid,scenario_digest FROM @extra WHERE id=@sid COLLATE Latin1_General_100_BIN2;
 INSERT @dependencies SELECT N'EXECUTION_AUTHORITY',@ns,@authority,authority_digest FROM @extra WHERE id=@sid COLLATE Latin1_General_100_BIN2;
 DECLARE @ops nvarchar(max)=JSON_QUERY(@ad,'$.semantics.authority.operations'),@ports nvarchar(max),@scenario nvarchar(max),@variants nvarchar(max);
 SELECT @ports=N'['+ISNULL(STRING_AGG(CONVERT(nvarchar(max),JSON_QUERY(d.definition_json,'$.semantics')),N',') WITHIN GROUP(ORDER BY d.declared_id),N'')+N']'
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'PORT' AND d.namespace_id=@ns COLLATE Latin1_General_100_BIN2
 AND EXISTS(SELECT 1 FROM OPENJSON(@ops) op WHERE JSON_VALUE(op.value,'$.portId')=d.declared_id COLLATE Latin1_General_100_BIN2);
 IF EXISTS(SELECT 1 FROM OPENJSON(@ops) op WHERE JSON_VALUE(op.value,'$.kind')=N'invoke-port'
 AND NOT EXISTS(SELECT 1 FROM OPENJSON(@ports) p WHERE JSON_VALUE(p.value,'$.portId')=JSON_VALUE(op.value,'$.portId') COLLATE Latin1_General_100_BIN2))
 THROW 51000,N'LOOP_ACTIVATION_PRESERVED_PORT_MISSING',1;
 INSERT @dependencies SELECT N'PORT',d.namespace_id,d.declared_id,LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'PORT' AND d.namespace_id=@ns COLLATE Latin1_General_100_BIN2
 AND EXISTS(SELECT 1 FROM OPENJSON(@ops) op WHERE JSON_VALUE(op.value,'$.portId')=d.declared_id COLLATE Latin1_General_100_BIN2);
 INSERT @dependencies SELECT N'SCENARIO',d.namespace_id,d.declared_id,LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'SCENARIO'
 AND EXISTS(SELECT 1 FROM OPENJSON(@ops) op WHERE JSON_VALUE(op.value,'$.scenarioId')=d.declared_id COLLATE Latin1_General_100_BIN2);
 SELECT @scenarioVersion=cs.scenario_version_pk FROM model.capability_scenario cs JOIN model.scenario s ON s.scenario_pk=cs.scenario_pk
 WHERE cs.capability_version_pk=@selectedVersion AND s.scenario_id=@sid COLLATE Latin1_General_100_BIN2;
 SELECT @inputVersion=input_contract_version_pk FROM model.scenario_input WHERE scenario_version_pk=@scenarioVersion;
 SELECT @outputVersion=contract_version_pk FROM model.scenario_outcome_contract WHERE scenario_version_pk=@scenarioVersion;
 SELECT @variants=(SELECT variant_id variantId,classification FROM model.outcome_variant WHERE scenario_version_pk=@scenarioVersion ORDER BY variant_id FOR JSON PATH);
 SELECT @scenario=(SELECT @sid scenarioId,JSON_VALUE(@sd,'$.semantics.scenario.name') name,
 JSON_VALUE(@sd,'$.semantics.tags.input[0]') inputId,JSON_VALUE(@sd,'$.semantics.tags."input-contract"[0]') inputContract,
 JSON_VALUE(@sd,'$.semantics.tags.event[0]') eventId,@authority eventAuthority,
 JSON_VALUE(@sd,'$.semantics.tags.outcome[0]') outcomeId,JSON_VALUE(@sd,'$.semantics.tags."outcome-contract"[0]') outcomeContract,
 CAST(1 AS bit) terminal,CAST(0 AS bit) root,
 JSON_VALUE(@sd,'$.semantics.scenario.steps[0].text') given,JSON_VALUE(@sd,'$.semantics.scenario.steps[1].text') [when],JSON_VALUE(@sd,'$.semantics.scenario.steps[2].text') [then],
 JSON_QUERY(@variants) variants,JSON_QUERY(@ops) operations,JSON_QUERY(@ports) portBindings FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SET @assembled=JSON_MODIFY(@assembled,'append $.scenarios',JSON_QUERY(@scenario));
 DECLARE @contracts TABLE(id nvarchar(400),schema_json nvarchar(max));
 DELETE @contracts;
 INSERT @contracts SELECT c.contract_id,CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM model.contract_version cv JOIN model.contract c ON c.contract_pk=cv.contract_pk
 JOIN model.schema_object so ON so.schema_object_pk=cv.schema_object_pk JOIN source.content_object co ON co.content_object_pk=so.content_object_pk
 WHERE cv.contract_version_pk IN(@inputVersion,@outputVersion) AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest;
 IF (SELECT COUNT(*) FROM @contracts)<>2 THROW 51000,N'LOOP_ACTIVATION_BOUND_CONTRACT_BYTES_MISSING',1;
 DECLARE @cid nvarchar(400),@schema nvarchar(max),@contract nvarchar(max);
 WHILE EXISTS(SELECT 1 FROM @contracts)
 BEGIN
  SELECT TOP(1) @cid=id,@schema=schema_json FROM @contracts ORDER BY id;
  IF EXISTS(SELECT 1 FROM OPENJSON(@assembled,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@cid COLLATE Latin1_General_100_BIN2
   AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(c.value,'$.schema'),0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@schema,0) COLLATE Latin1_General_100_BIN2)
   THROW 51000,N'LOOP_ACTIVATION_CONTRACT_ID_REVISION_CONFLICT',1;
  IF NOT EXISTS(SELECT 1 FROM OPENJSON(@assembled,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@cid COLLATE Latin1_General_100_BIN2)
  BEGIN
   SET @contract=(SELECT @cid id,JSON_QUERY(@schema) [schema] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   SET @assembled=JSON_MODIFY(@assembled,'append $.contracts',JSON_QUERY(@contract));
  END;
  DELETE @contracts WHERE id=@cid COLLATE Latin1_General_100_BIN2;
 END;
 FETCH NEXT FROM members INTO @sid;
END;
CLOSE members; DEALLOCATE members;
-- Keep source lineage honest: this is a native document composition, not a claim
-- that the four-scenario DSL alone compiles into this six-scenario document.
SET @assembled=JSON_MODIFY(@assembled,'$.feature.digest',N'sha256:'+@activationFeatureHex);
DECLARE @check nvarchar(max),@checkRequest nvarchar(max)=(SELECT @activationFeature featureText,JSON_QUERY(@assembled) document FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.check_capability_feature_conformance @input=@checkRequest,@estate_model_pk=@estate,@result=@check OUTPUT,@emit=0;
IF ISNULL(JSON_VALUE(@check,'$.status'),N'')<>N'CONFORMANT'
BEGIN SELECT @check conformance; THROW 51000,N'LOOP_ACTIVATION_COMPOSITION_FEATURE_DRIFT',1; END;
DECLARE @assembledDigest varchar(64)=LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@assembled COLLATE Latin1_General_100_BIN2_UTF8))),2));
DECLARE @activation nvarchar(max)=(SELECT N'objective-loop-activation-composition.v1' contractId,N'PREPARED' status,
 @compiledRef baseCompiledDigest,N'sha256:'+@dslHex contributionDslDigest,N'sha256:'+@featureHex contributionFeatureDigest,
 N'sha256:'+@activationFeatureHex featureDigest,@selectedVersion observedCapabilityVersion,
 JSON_QUERY(@assembled) document,N'sha256:'+@assembledDigest documentDigest,
 JSON_QUERY((SELECT DISTINCT kind,namespace,id,digest FROM @dependencies ORDER BY kind,namespace,id FOR JSON PATH)) dependencies
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
