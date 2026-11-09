/* 06a — Preserve selected scenarios and retain the complete activation candidate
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
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1'))))<>0x7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_objective_loop_canonical_json_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))))<>0x9420b55de4e46bb0846adae50928580a880ce3fff0787c230b571bbf34e53d37
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_objective_agent_step_typed_v1',1;
IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1'))))<>0x37a52ee52dbe01104585dace806dfa53b299550f42b1f33a9ae0ff608047451c
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_read_objective_loop_indicators_v1',1;
DECLARE @preservedScenarios nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'[{"id":"request-capability-from-objective-v3-deterministic-summary","scenario_digest":"b243db16135ae5d4a72a105b7a3b9674f6192a47afc62d91d27cb52189869ac7","authority_digest":"fb7d4f4666ffa8c48cb43f80dde634d280872b44910db9fdb9fc6f43f0d86c37"},{"id":"request-capability-from-objective-v3-model-summary","scenario_digest":"4ad626527f4118fd1689d45dfe781ad3f44bd95ec001996bad2c1edbf3cea06d","authority_digest":"3d74ea258860b47b6ec50e11f8da4bac439cd6821ff1131363d2662f7c981d16"}]';
DECLARE @activationFeature nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'@capability:request-capability-from-objective-v3 @root-scenario:request-capability-from-objective-v3'
 +NCHAR(10)
 +N'Feature: Request capability from objective v3'
 +NCHAR(10)
 +N'  As an estate owner'
 +NCHAR(10)
 +N'  I want Pursue the original objective through deterministic estate control: System One selects a revision-bound admissible action and retained evidence; generative inference supplies only bounded argument or reply variation. Retain dispatch intent before effects, observe and retain each result, recover completed work on resume, and close only with independent fulfillment evidence.'
 +NCHAR(10)
 +N'  So that objective-pursuit.v1 with retained turns, actual result, verified fulfillment or an explicit retained continuation for unfinished work. No model-supplied tool identity or completion hint grants control authority.'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3 @input:request-capability-from-objective-v3-request @input-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @event:request-capability-from-objective-v3-requested @event-authority:request-capability-from-objective-v3.v1 @outcome:request-capability-from-objective-v3-outcome @outcome-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @root-scenario:request-capability-from-objective-v3'
 +NCHAR(10)
 +N'  @case:request-capability-from-objective-v3-control-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3'
 +NCHAR(10)
 +N'    Given a person''s objective, before any model turn'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When TypeSafe System One (ask-system-one) judges whether the objective only asks to fly the current flight plan of one named agent, with the objective carried through as context'
 +NCHAR(10)
 +N'    Then the carrier with route ROUTED and the fly-flight-plan call when the judgment is confident and the objective names an agent, else route LOOP with the original objective for the model turns'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.intent-decide | $.status | LOOP |'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-turn @input:request-capability-from-objective-v3-turn-request @input-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @event:request-capability-from-objective-v3-turn-requested @event-authority:request-capability-from-objective-v3-turn.v1 @outcome:request-capability-from-objective-v3-turn-outcome @outcome-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @case:request-capability-from-objective-v3-turn-control-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3 turn'
 +NCHAR(10)
 +N'    Given a person''s objective, or the carrier of the previous turn'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When System One selects a typed action and evidence, bounded variation supplies its arguments, the dispatch intent is durably retained, and the exact admitted action executes with observed result retention'
 +NCHAR(10)
 +N'    Then CONTINUE from retained evidence, or STOP with independently verified fulfillment or a retained continuation; no completed effect is blindly repeated'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.route | $.status | CONTINUE |'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-finish @input:request-capability-from-objective-v3-finish-request @input-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @event:request-capability-from-objective-v3-finish-requested @event-authority:request-capability-from-objective-v3-finish.v1 @outcome:request-capability-from-objective-v3-finish-outcome @outcome-contract:objective-pursuit.v1'
 +NCHAR(10)
 +N'  @outcome-terminal'
 +NCHAR(10)
 +N'  @case:request-capability-from-objective-v3-finish-control-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3 finish'
 +NCHAR(10)
 +N'    Given the last turn of the conversation'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When what the model learned is remembered for the person and the conversation is retained'
 +NCHAR(10)
 +N'    Then the reply to the person with the last call and every turn'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.return | $.status | RETURNED |'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-routed @input:request-capability-from-objective-v3-routed-request @input-contract:objective-pursuit-request.v1'
 +NCHAR(10)
 +N'  @event:request-capability-from-objective-v3-routed-requested @event-authority:request-capability-from-objective-v3-routed.v1 @outcome:request-capability-from-objective-v3-routed-outcome @outcome-contract:objective-pursuit.v1'
 +NCHAR(10)
 +N'  @outcome-terminal'
 +NCHAR(10)
 +N'  @case:request-capability-from-objective-v3-routed-control-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3 routed'
 +NCHAR(10)
 +N'    Given the carrier of an objective System One routed to fly-flight-plan'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When the current flight plan of the named agent is flown with no model turn'
 +NCHAR(10)
 +N'    Then the reply to the person with the flight result'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.routed-reply | $.status | RETURNED |'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-deterministic-summary @input:request-capability-from-objective-v3-deterministic-summary-request @input-contract:objective-summary-route.v1 @event:request-capability-from-objective-v3-deterministic-summary-requested @event-authority:request-capability-from-objective-v3-deterministic-summary.v1 @outcome:request-capability-from-objective-v3-deterministic-summary-outcome @outcome-contract:objective-capability-result.v1'
 +NCHAR(10)
 +N'  @outcome-terminal @case:request-capability-from-objective-v3-deterministic-summary-preserved-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3 deterministic summary'
 +NCHAR(10)
 +N'    Given the routed dispatch result of a capability that does not declare generate_summary'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"contractId":"objective-summary-route.v1","result":{}}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When classify the child evidence and build the summary from the child result itself'
 +NCHAR(10)
 +N'    Then return RETURNED, REFUSED, FAILED or unknown evidence with the deterministic summary; no model call'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.finalize-deterministic | $.status | RETURNED |'
 +NCHAR(10)
 +NCHAR(10)
 +N'  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-model-summary @input:request-capability-from-objective-v3-model-summary-request @input-contract:objective-summary-route.v1 @event:request-capability-from-objective-v3-model-summary-requested @event-authority:request-capability-from-objective-v3-model-summary.v1 @outcome:request-capability-from-objective-v3-model-summary-outcome @outcome-contract:objective-capability-result.v1'
 +NCHAR(10)
 +N'  @outcome-terminal @case:request-capability-from-objective-v3-model-summary-preserved-contract'
 +NCHAR(10)
 +N'  Scenario: Request capability from objective v3 model summary'
 +NCHAR(10)
 +N'    Given the routed dispatch result of a capability that declares generate_summary'
 +NCHAR(10)
 +N'      """json'
 +NCHAR(10)
 +N'      {"contractId":"objective-summary-route.v1","result":{}}'
 +NCHAR(10)
 +N'      """'
 +NCHAR(10)
 +N'    When prepare the summary context, let the model summarize the retained child evidence and classify the result'
 +NCHAR(10)
 +N'    Then return RETURNED, REFUSED, FAILED or unknown evidence with the model summary; model completion does not establish objective fulfillment'
 +NCHAR(10)
 +N'      | operation | path | equals |'
 +NCHAR(10)
 +N'      | request-capability-from-objective-v3.return-result | $.status | RETURNED |'
 +NCHAR(10);
DECLARE @activationFeatureHex varchar(64)='425f9e24ea8d7cdf1d99315c53b0de0d3e35f54342352e633748a089ee70ef7d';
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

DECLARE @activationFeatureBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@activationFeature COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @activationFeatureHash binary(32)=HASHBYTES('SHA2_256',@activationFeatureBytes);
IF @activationFeatureHash<>0x425f9e24ea8d7cdf1d99315c53b0de0d3e35f54342352e633748a089ee70ef7d THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationFeatureHash AND content_bytes<>@activationFeatureBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationFeatureHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@activationFeatureHash,@activationFeatureBytes,DATALENGTH(@activationFeatureBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationFeatureHash AND content_bytes=@activationFeatureBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @activationBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@activation COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @activationHash binary(32)=HASHBYTES('SHA2_256',@activationBytes);

IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationHash AND content_bytes<>@activationBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@activationHash,@activationBytes,DATALENGTH(@activationBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@activationHash AND content_bytes=@activationBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @checkpointId nvarchar(400)=@candidate+N'.activation';
DECLARE @checkpoint nvarchar(max)=(SELECT N'objective-loop-candidate-altitude.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'activation' altitude,N'sha256:'+LOWER(CONVERT(varchar(64),@activationHash,2)) payloadDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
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

SELECT N'ACTIVATION_COMPOSITION_RETAINED' status,N'sha256:'+@assembledDigest document_digest,N'06b-bind-activation.sql' next_script;
