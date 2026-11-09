/* 06b — Forward binding revision for the retained activation candidate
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

DECLARE @activation nvarchar(max),@activationRef nvarchar(71);
SELECT @activationRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.activation' COLLATE Latin1_General_100_BIN2;
SELECT @activation=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@activationRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @activation IS NULL THROW 51000,N'LOOP_ALTITUDE_ACTIVATION_NOT_RETAINED_RUN_ITS_SCRIPT',1;

IF ISNULL(JSON_VALUE(@activation,'$.contractId'),N'')<>N'objective-loop-activation-composition.v1' OR ISNULL(JSON_VALUE(@activation,'$.status'),N'')<>N'PREPARED'
 OR ISNULL(JSON_VALUE(@activation,'$.baseCompiledDigest'),N'')<>@compiledRef COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@activation,'$.contributionDslDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@activation,'$.featureDigest'),N'')<>N'sha256:425f9e24ea8d7cdf1d99315c53b0de0d3e35f54342352e633748a089ee70ef7d'
 THROW 51000,N'LOOP_ACTIVATION_CANDIDATE_LINEAGE_MISMATCH',1;
DECLARE @baseDocument varchar(64)=@expectedDocument;
SET @compiled=@activation;
SET @expectedDocument=SUBSTRING(JSON_VALUE(@activation,'$.documentDigest'),8,64);
IF @expectedDocument IS NULL OR @expectedDocument<>LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),JSON_QUERY(@activation,'$.document') COLLATE Latin1_General_100_BIN2_UTF8))),2))
 THROW 51000,N'LOOP_ACTIVATION_DOCUMENT_DIGEST_MISMATCH',1;
SET @featureHex='425f9e24ea8d7cdf1d99315c53b0de0d3e35f54342352e633748a089ee70ef7d';
SET @candidate=@candidate+N'.activation.1';
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1'))))<>0x7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_objective_loop_canonical_json_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))))<>0x9420b55de4e46bb0846adae50928580a880ce3fff0787c230b571bbf34e53d37
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_objective_agent_step_typed_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1'))))<>0x37a52ee52dbe01104585dace806dfa53b299550f42b1f33a9ae0ff608047451c
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_read_objective_loop_indicators_v1',1;-- Readback of preserved definitions and exact membership is required on every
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
 DECLARE @roles TABLE(id nvarchar(400) COLLATE Latin1_General_100_BIN2);
 INSERT @roles VALUES(N'objective-argument-variation'),(N'objective-reply-variation');
 DECLARE @role nvarchar(400),@roleSem nvarchar(max),@priorRole nvarchar(max);
 WHILE EXISTS(SELECT 1 FROM @roles)
 BEGIN
  SELECT TOP(1) @role=id FROM @roles ORDER BY id;
  SET @roleSem=(SELECT N'deepseek/deepseek-flash' modelProviderId,@cap workflowId,N'sha256:'+@expectedDocument workflowRevision,
    @role roleId,CAST(0 AS bit) controlAuthority,N'Bounded variation only; System One selects actions and deterministic estate contracts admit effects.' responsibility
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  SET @priorRole=NULL;
  SELECT @priorRole=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
   WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers' AND declared_id=@role COLLATE Latin1_General_100_BIN2;
  IF @priorRole IS NOT NULL AND (ISNULL(JSON_VALUE(@priorRole,'$.modelProviderId'),N'')<>N'deepseek/deepseek-flash'
    OR ISNULL(JSON_VALUE(@priorRole,'$.workflowId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@priorRole,'$.workflowRevision'),N'') NOT IN(N'sha256:'+@expectedDocument,N'sha256:'+@baseDocument)
    OR ISNULL(JSON_VALUE(@priorRole,'$.roleId'),N'')<>@role COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@priorRole,'$.controlAuthority'),N'')<>N'false')
   THROW 51000,N'LOOP_REPAIR_VARIATION_ROLE_REVISION_DIFFERS_PRESERVE_CURRENT_WORK',1;
  IF @priorRole IS NULL OR JSON_VALUE(@priorRole,'$.workflowRevision')<>N'sha256:'+@expectedDocument EXEC model.declare_semantic_object @object_kind=N'MODEL_SELECTION',@namespace_id=N'sidefx:model-providers',@declared_id=@role,@semantics_json=@roleSem;
  DELETE @roles WHERE id=@role COLLATE Latin1_General_100_BIN2;
 END;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION'
 AND namespace_id=N'sidefx:model-providers' AND declared_id=N'objective-argument-variation' AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash'
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument
 AND JSON_VALUE(definition_json,'$.semantics.workflowId')=@cap COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.roleId')=N'objective-argument-variation' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')
 THROW 51000,N'LOOP_ALTITUDE_MODEL_BINDING_NOT_READY',1;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION'
 AND namespace_id=N'sidefx:model-providers' AND declared_id=N'objective-reply-variation' AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash'
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument
 AND JSON_VALUE(definition_json,'$.semantics.workflowId')=@cap COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.roleId')=N'objective-reply-variation' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')
 THROW 51000,N'LOOP_ALTITUDE_MODEL_BINDING_NOT_READY',1;DECLARE @profile nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'{"contractId":"objective-loop-control-profile.v1","revision":"2026-11-08.1","owner":"estate database","capabilityId":"request-capability-from-objective-v3","selector":{"capabilityId":"ask-system-one","role":"objective-agent-control.v1","minimumConfidence":0.8},"variation":{"roles":["objective-argument-variation","objective-reply-variation"],"modelProviderId":"deepseek/deepseek-flash","route":"existing governed model invocation with declared MODEL_SELECTION rows","controlAuthority":false,"maximumSelectedEvidenceCharacters":4000},"continuation":{"segmentTurnBudget":32,"requestTurnLimit":null,"automaticSchedulerInstalled":false,"originalIdentityPreserved":true},"catalogue":{"pageSize":64,"scope":"all admitted MCP tools or explicit caller scope; ranking affects order only"},"identityRules":[{"parameter":"procedureName","kind":"PROCEDURE","qualifiedParts":2}],"sloIds":["AUT-LOOP-CONTROL-INTEGRITY","AUT-LOOP-PROGRESS-INTEGRITY"],"qualificationStatus":"INSTALLABLE_REVISION_REQUIRES_OPERATIONAL_QUALIFICATION","debtId":"AUT-DEBT-OBJECTIVE-CONTROL-001","modules":[{"name":"analysis.objective_loop_canonical_json_v1","kind":"FUNCTION","sourceDigestUtf8":"sha256:ec66c55092882ee53237e6ee2d801af8a362b4f8550b51e1ecfcbc50e67ecabf","sourceDigestUtf16le":"sha256:faeb3befbb397a9392132e30c8e3696fe333eb43f4ee946217e89c4b0fff5b8f","definitionDigestUtf16le":"sha256:7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536"},{"name":"analysis.objective_agent_step_typed_v1","kind":"PROCEDURE","sourceDigestUtf8":"sha256:6e10bbb94e8f4df92d1704c567b3741222485539925c4d17783378613a3375c4","sourceDigestUtf16le":"sha256:a388671f1f9fb39fad56461efc7a0c4b5da06136675240b4cad9e7c63416f400","definitionDigestUtf16le":"sha256:9420b55de4e46bb0846adae50928580a880ce3fff0787c230b571bbf34e53d37"},{"name":"analysis.read_objective_loop_indicators_v1","kind":"PROCEDURE","sourceDigestUtf8":"sha256:5e8671926ecff10126e184a83f9591ed1731007ef4b8b064669dd1d966ebb4b9","sourceDigestUtf16le":"sha256:766bbb73098954ad79fd277e394775d6f6c0a332ad39a69b2b680a4e12b8fec6","definitionDigestUtf16le":"sha256:37a52ee52dbe01104585dace806dfa53b299550f42b1f33a9ae0ff608047451c"}],"objectives":[{"id":"AUT-LOOP-CONTROL-INTEGRITY","name":"Typed agent-loop control integrity","status":"governing-requirement","predicate":"Each admitted loop attempt obeys exact typed state, action, revision and authority contracts; any inferred next action uses the declared System One role and generative variation supplies only validated candidates.","unit":"Loop attempt keyed by originalRequestId, workflowRevision, turnId and attemptId; include retries and open attempts, deduplicate telemetry.","target":{"operator":"minimum","value":1,"measure":"conforming-fraction"},"window":"rolling-30d","errorBudget":"none","owner":"estate database; identity database supplies model/role bindings and run evidence","contract":"objective-turn-control.md","indicators":"agent-loop-slis.md","evidenceRefs":["agent-loop-baseline-2026-11-08.json"],"measureme'
 +N'nt":{"numerator":"Attempts with verified typed state/action/authority enforcement, declared System One selection when inference is required, validated bounded variation and legal dispatch or rejection/recovery. Fixed deterministic transitions need no inference.","denominator":"All admitted loop attempts in the window by attempt admission time, including invalid selections, failures, retries and still-open attempts.","grouping":["source","environment","controllerContractRevision","roleBindingRevision","requestClass"],"unknown":"Missing proof is UNVERIFIED and not good. Reconcile with run/checkpoint inventories; incomplete population coverage prevents attainment; zero population is unevaluated.","repair":"Retain original observations; append repair and requalification. A rejected invalid model output with no effects and a legal retained recovery can pass controller integrity while failing the selection-validity diagnostic.","classification":"Apply to the effective objective/controller revisions; historical failure evidence is diagnostic, not retroactive window attainment. A model name or confidence does not prove type correctness."},"measurementStatus":"Governing requirement. AUT-DEBT-OBJECTIVE-CONTROL-001 is open; installed typed enforcement and complete measurement coverage are not established."},{"id":"AUT-LOOP-PROGRESS-INTEGRITY","name":"Agent-loop progress and continuation integrity","status":"governing-requirement","predicate":"Every issued turn disposition has evidenced obligation progress or a legal retained recovery, wait or continuation; no-progress cannot silently abandon or fulfill the original request.","unit":"First issued disposition per originalRequestId, workflowRevision, turnId and attemptId; later corrections remain linked and do not erase failures.","target":{"operator":"minimum","value":1,"measure":"conforming-fraction"},"window":"rolling-30d","errorBudget":"none","owner":"estate database; identity database retains dispositions, checkpoints and evidence","contract":"objective-turn-control.md","indicators":"agent-loop-slis.md","evidenceRefs":["agent-loop-baseline-2026-11-08.json"],"measurement":{"numerator":"Dispositions with verified predeclared progress predicates or legal retained reason, unfinished obligation and executable next action/external resume condition; fulfillment additionally requires acceptance and audience delivery evidence.","denominator":"All first issued turn dispositions in the window by disposition time, including no-progress, recovery, wait, rejected and failed attempts.","grouping":["source","environment","controllerContractRevision","roleBindingRevision","requestClass"],"unknown":"Missing proof is UNVERIFIED and not good. Reconcile dispositions with attempts and checkpoints; report open-attempt count/age separately. Incomplete population coverage prevents attainment; zero population is unevaluated.","repair":"Preserve first observations and completed effects. Retained continuation is not productive advan'
 +N'cement or fulfillment; repeat cycles cannot be relabelled as recovery.","classification":"Measures correct handling, not universal productive advancement or timely completion. Historical diagnostics do not retrospectively establish SLO attainment."},"measurementStatus":"Governing requirement. The failed retained run supplies a diagnostic baseline; automated progress assessment and complete window coverage are not established."}],"governingCommit":"183b324a1686c12ffa5fd2e24f291110f042a5d9"}';
SET @profile=JSON_MODIFY(@profile,'$.workflowRevision',N'sha256:'+@expectedDocument);
SET @profile=JSON_MODIFY(@profile,'$.featureDigest',N'sha256:'+@featureHex);

DECLARE @priorProfile nvarchar(max);
SELECT @priorProfile=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2;
IF @priorProfile IS NOT NULL AND analysis.objective_loop_canonical_json_v1(@priorProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2
 THROW 51000,N'LOOP_ACTIVATION_PROFILE_CONFLICT',1;
IF @priorProfile IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',@declared_id=@candidate,@semantics_json=@profile;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
 AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(definition_json,'$.semantics'),0) COLLATE Latin1_General_100_BIN2=analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ACTIVATION_PROFILE_READBACK_MISSING',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;

SELECT N'ACTIVATION_BINDINGS_COMMITTED' status,N'sha256:'+@expectedDocument workflow_digest,N'06-activate-workflow.sql' next_script;
