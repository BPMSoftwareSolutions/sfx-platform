-- Isolated fixture qualification. No external providers or production claims.
SET NOCOUNT ON;
IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'ISOLATED_OBJECTIVE_FIXTURE_REQUIRED',1;
DECLARE @objective nvarchar(max)=N'Create an HTML report from my PDF. Keep it private. Preserve all financial figures.',
 @candidate nvarchar(max)=N'{"intendedOutcome":{"statement":"A private HTML financial report derived from the supplied PDF","sourceQuote":"Create an HTML report from my PDF."},"obligations":[{"id":"report","outcome":"Deliver the HTML report","sourceQuote":"Create an HTML report from my PDF.","acceptance":[{"id":"html","predicate":"The HTML report can be opened by the requesting owner","sourceQuote":"Create an HTML report from my PDF."}]}],"constraints":[{"id":"privacy","statement":"Private visibility","sourceQuote":"Keep it private."},{"id":"figures","statement":"Preserve financial figures","sourceQuote":"Preserve all financial figures."}],"unknowns":[{"id":"pdf_ref","question":"Resolve the retained PDF reference","obligationId":"report"}]}',
 @why nvarchar(200),@bad nvarchar(max),@caught bit;
EXEC analysis.objective_contract_validate_v1 @candidate=@candidate,@objective=@objective,@reason=@why OUTPUT;
IF @why IS NOT NULL THROW 51000,N'VALID_CONTRACT_REJECTED',1;
PRINT N'PASS grounded semantic candidate with explicit unknowns';
SET @bad=JSON_MODIFY(@candidate,'$.authority',N'owner');
EXEC analysis.objective_contract_validate_v1 @candidate=@bad,@objective=@objective,@reason=@why OUTPUT;
IF @why IS NULL THROW 51000,N'GENERATED_AUTHORITY_ACCEPTED',1;
SET @bad=JSON_MODIFY(@candidate,'$.constraints[0].sourceQuote',N'Publish everything publicly.');
EXEC analysis.objective_contract_validate_v1 @candidate=@bad,@objective=@objective,@reason=@why OUTPUT;
IF @why<>N'OBJECTIVE_UNGROUNDED_QUOTE' THROW 51000,N'FABRICATED_PROVENANCE_ACCEPTED',1;
SET @bad=JSON_MODIFY(@candidate,'$.unknowns[0].obligationId',N'another');
EXEC analysis.objective_contract_validate_v1 @candidate=@bad,@objective=@objective,@reason=@why OUTPUT;
IF @why<>N'OBJECTIVE_UNKNOWN_OBLIGATION' THROW 51000,N'UNKNOWN_IDENTITY_ACCEPTED',1;
SET @bad=STUFF(@candidate,2,0,N'"constraints":[],');
EXEC analysis.objective_contract_validate_v1 @candidate=@bad,@objective=@objective,@reason=@why OUTPUT;
IF @why IS NULL THROW 51000,N'DUPLICATE_MEANING_ACCEPTED',1;
PRINT N'PASS authority injection, invented quote, wrong identity and duplicate-key rejection';
DECLARE @a nvarchar(max)=N'{"requestId":"fixture","contractRevision":"sha256:fixture","fixed":{"principalId":"owner","meaning":"sha256:fixture"},"remaining":["obligation","action","arguments"]}',@b nvarchar(max),@c nvarchar(max);
SET @b=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@a,'$.fixed.obligation',N'report'),'$.fixed.action',N'C1V1'),'$.remaining',JSON_QUERY(N'["arguments"]'));
SET @c=JSON_MODIFY(JSON_MODIFY(@b,'$.fixed.arguments',N'sha256:args'),'$.remaining',JSON_QUERY(N'[]'));
EXEC analysis.objective_handoff_assert_v1 @prior=@a,@next=@b;
EXEC analysis.objective_handoff_assert_v1 @prior=@b,@next=@c;
PRINT N'PASS progressive narrowing 3 -> 1 -> 0 unresolved decision fields';
DECLARE @cases TABLE(id int,bad nvarchar(max),expected nvarchar(200));
INSERT @cases VALUES
 (1,JSON_MODIFY(@b,'$.fixed.meaning',N'rewritten'),N'OBJECTIVE_HANDOFF_INVARIANT_CHANGED'),
 (2,JSON_MODIFY(@b,'$.remaining',JSON_QUERY(N'["arguments","authority"]')),N'OBJECTIVE_HANDOFF_VARIABILITY_EXPANDED'),
 (3,JSON_MODIFY(@b,'$.contractRevision',N'other'),N'OBJECTIVE_HANDOFF_REVISION_DRIFT'),
 (4,JSON_MODIFY(@b,'$.fixed.obligation',NULL),N'OBJECTIVE_HANDOFF_UNRESOLVED_DECISION_DROPPED'),
 (5,JSON_MODIFY(@b,'$.fixed.authority',N'new grant'),N'OBJECTIVE_HANDOFF_UNDECLARED_INVARIANT'),
 (6,JSON_MODIFY(@b,'$.remaining',JSON_QUERY(N'{"field":"arguments"}')),N'OBJECTIVE_HANDOFF_SCHEMA_INVALID');
DECLARE @id int,@expected nvarchar(200);
WHILE EXISTS(SELECT 1 FROM @cases)
BEGIN
 SELECT TOP(1) @id=id,@bad=bad,@expected=expected FROM @cases ORDER BY id; SET @caught=0;
 BEGIN TRY EXEC analysis.objective_handoff_assert_v1 @prior=@a,@next=@bad; END TRY
 BEGIN CATCH IF ERROR_MESSAGE()<>@expected THROW; SET @caught=1; END CATCH;
 IF @caught=0 THROW 51000,N'UNSAFE_HANDOFF_ACCEPTED',1;
 DELETE @cases WHERE id=@id;
END;
PRINT N'PASS immutable meaning, no expanded authority, exact revision and no dropped decisions';
DECLARE @conv nvarchar(64)=N'fixture-structured-objective',@key nvarchar(120),@original nvarchar(max),@ctl nvarchar(max),@prior nvarchar(max),@request nvarchar(max),@handled bit,@input nvarchar(max);
SET @original=(SELECT @objective objective,N'owner' principalId,@conv conversationId,JSON_QUERY(N'[{"digest":"sha256:pdf","name":"report.pdf"}]') attachments FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
SET @key=N'oag_'+@conv+N'_obj'; EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@objective;
SET @key=N'oag_'+@conv+N'_original'; EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@original;
SET @key=N'oag_'+@conv+N'_principal'; EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=N'owner';
SET @ctl=(SELECT @conv originalRequestId,1 turnId,N'fixture-state' stateDigest,JSON_QUERY(N'{"principalId":"owner","objective":"raw","originalRequest":{"objective":"raw"}}') state FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@handled=@handled OUTPUT;
IF @handled<>1 OR JSON_VALUE(@ctl,'$.objectiveState.stage')<>N'ENTRY' OR JSON_QUERY(@ctl,'$.actions')<>N'[]' THROW 51000,N'ENTRY_DID_NOT_CLOSE_BUSINESS_ACTIONS',1;
SET @input=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,JSON_QUERY(N'{"next":{"choice":"INTERPRET_OBJECTIVE","confidence":0.95}}') answers,JSON_QUERY((SELECT @conv conversationId,1 turn,N'fixture-state' stateDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@ctl OUTPUT,@input=@input,@request=@request OUTPUT,@handled=@handled OUTPUT;
IF JSON_VALUE(@request,'$.requestId')<>N'objective-entry-variation' THROW 51000,N'ENTRY_ROLE_WRONG',1;
EXEC analysis.objective_contract_entry_v1 @phase=N'plan',@control=@ctl OUTPUT,@input=@candidate,@handled=@handled OUTPUT;
IF JSON_VALUE(@ctl,'$.objectiveState.stage')<>N'REVIEW' OR JSON_QUERY(@ctl,'$.objectiveState.contract') IS NOT NULL THROW 51000,N'CANDIDATE_SELF_ADMITTED',1;
PRINT N'PASS entry proposal is retained for review, never self-admitted';
-- Reconstruct next invocation entirely from retained control, not ephemeral stage state.
SET @prior=@ctl;
SET @ctl=(SELECT @conv originalRequestId,2 turnId,N'fixture-review' stateDigest,JSON_QUERY(N'{"principalId":"owner"}') state FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF JSON_VALUE(@ctl,'$.objectiveState.stage')<>N'REVIEW' THROW 51000,N'ENTRY_RESUME_LOST_CANDIDATE',1;
SET @input=JSON_MODIFY(JSON_MODIFY(@input,'$.result.answers.next.choice',N'ADMIT_OBJECTIVE'),'$.result.context.turn',2);
EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@ctl OUTPUT,@input=@input,@request=@request OUTPUT,@handled=@handled OUTPUT;
IF JSON_VALUE(@request,'$.requestId')<>N'objective-control-transition' THROW 51000,N'REVIEW_CALLED_GENERATIVE_MODEL',1;
EXEC analysis.objective_contract_entry_v1 @phase=N'plan',@control=@ctl OUTPUT,@input=N'{}',@handled=@handled OUTPUT;
IF JSON_VALUE(@ctl,'$.objectiveState.stage')<>N'ACTIVE' OR JSON_VALUE(@ctl,'$.objectiveState.contract.body.meaning.constraints[0].id')<>N'privacy' THROW 51000,N'CONTRACT_ADMISSION_LOST_MEANING',1;
SET @prior=@ctl;
SET @ctl=(SELECT @conv originalRequestId,3 turnId,N'fixture-active' stateDigest,JSON_QUERY(N'{"principalId":"owner","objective":"raw","originalRequest":{"objective":"raw"}}') state FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF @handled<>0 OR JSON_VALUE(@ctl,'$.state.objective') IS NOT NULL OR JSON_QUERY(@ctl,'$.state.originalRequest') IS NOT NULL OR JSON_QUERY(@ctl,'$.state.structuredObjective') IS NULL THROW 51000,N'RAW_OBJECTIVE_LEAKED_DOWNSTREAM',1;
PRINT N'PASS accepted contract resumes with exact meaning; raw objective removed downstream';
SET @bad=JSON_MODIFY(@prior,'$.objectiveState.contract.body.meaning.constraints[0].statement',N'Publish publicly');SET @caught=0;
BEGIN TRY EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@bad,@handled=@handled OUTPUT; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_RETAINED_CONTRACT_IDENTITY_MISMATCH' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'RETAINED_CONTRACT_TAMPER_ACCEPTED',1;
PRINT N'PASS tampered retained meaning rejected';
-- Exercise the actual amended controller's selection/variation phases.
SET @ctl=JSON_MODIFY(@ctl,'$.stateDigest',N'fixture-active');
SET @ctl=JSON_MODIFY(@ctl,'$.actions',JSON_QUERY(N'[{"candidate":{"actionRef":"C1V1","capabilityId":"fixture-read","capabilityVersionPk":1,"inputSchema":{"type":"object","additionalProperties":false,"required":["reference"],"properties":{"reference":{"type":"string"}}}}}]'));
SET @ctl=JSON_MODIFY(@ctl,'$.admissibleChoices',JSON_QUERY(N'{"C1V1":"Read the retained report reference"}'));
SET @key=N'oag_'+@conv+N'_ctl'; EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@ctl;
SET @input=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,N'jev-fixture' model,
 JSON_QUERY(N'{"next":{"choice":"C1V1","confidence":0.99},"evidence":{"choice":"STRUCTURED_OBJECTIVE","confidence":1},"obligation":{"choice":"report","confidence":0.99}}') answers,
 JSON_QUERY((SELECT @conv conversationId,3 turn,N'fixture-active' stateDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @out TABLE(value nvarchar(max));
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-select';
SET @request=(SELECT value FROM @out);
IF JSON_VALUE(@request,'$.requestId')<>N'objective-argument-variation'
 OR JSON_VALUE(@request,'$.input.state.selectedObligation.id')<>N'report'
 OR JSON_VALUE(@request,'$.input.state.constraints[0].id')<>N'privacy'
 OR JSON_VALUE(@request,'$.input.state.objective') IS NOT NULL
 OR JSON_QUERY(@request,'$.input.state.originalRequest') IS NOT NULL
 OR JSON_VALUE(@request,'$.input.selectedCapability.actionRef')<>N'C1V1'
 THROW 51000,N'ACTUAL_CONTROLLER_VARIATION_NOT_NARROWED',1;
DECLARE @selected nvarchar(max)=analysis.objective_loop_state_get_v1(@key);
IF JSON_QUERY(@selected,'$.handoffs[1].remaining')<>N'["arguments"]' THROW 51000,N'ACTUAL_SELECTION_SCOPE_NOT_RETAINED',1;
DELETE @out;
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@request,@estate_model_pk=34,@step=N'turn-variation';
IF NOT EXISTS(SELECT 1 FROM @out WHERE JSON_VALUE(value,'$.executionTarget')=N'ask-model') THROW 51000,N'BOUNDED_VARIATION_NOT_ROUTED',1;
PRINT N'PASS actual controller passes one obligation and fixed constraints to bounded variation';
SET @bad=JSON_MODIFY(@input,'$.result.context.stateDigest',N'stale');SET @caught=0;
BEGIN TRY EXEC analysis.objective_agent_step_typed_v1 @input=@bad,@estate_model_pk=34,@step=N'turn-select'; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'LOOP_SELECTION_STATE_MISMATCH' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'STALE_SELECTOR_ACCEPTED',1;
SET @bad=JSON_MODIFY(@input,'$.result.answers.obligation.choice',N'undeclared'); DELETE @out;
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@bad,@estate_model_pk=34,@step=N'turn-select';
IF NOT EXISTS(SELECT 1 FROM @out WHERE JSON_VALUE(value,'$.requestId')=N'objective-control-transition') THROW 51000,N'UNDECLARED_OBLIGATION_GENERATED_ARGUMENTS',1;
SET @bad=JSON_MODIFY(@input,'$.result.answers.next.confidence',0.14); DELETE @out;
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@bad,@estate_model_pk=34,@step=N'turn-select';
SET @request=(SELECT value FROM @out); DELETE @out;
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@request,@estate_model_pk=34,@step=N'turn-variation';
IF EXISTS(SELECT 1 FROM @out WHERE JSON_VALUE(value,'$.executionTarget')=N'ask-model') THROW 51000,N'CONFIDENCE_POLICY_BYPASSED',1;
PRINT N'PASS actual controller rejects stale context and undeclared obligations; preserves confidence gate';
GO
-- Fixture double for the pre-existing declared artifact writer, never a delivered module.
CREATE OR ALTER PROCEDURE analysis.fixture_retain_objective_test @envelope nvarchar(max)
AS
BEGIN
 SET NOCOUNT ON;
 IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'ISOLATED_FIXTURE_ONLY',1;
 DECLARE @kind nvarchar(400)=JSON_VALUE(@envelope,'$.dispatchRequest.payload.artifactKind'),@text nvarchar(max);
 SELECT @text=value FROM OPENJSON(@envelope,'$.dispatchRequest.payload') WHERE [key]=N'text';
 DECLARE @bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@text COLLATE Latin1_General_100_BIN2_UTF8)),@hash binary(32);
 SET @hash=HASHBYTES('SHA2_256',@bytes);
 IF @kind IS NULL OR @hash IS NULL THROW 51000,N'FIXTURE_RETENTION_INPUT_INVALID',1;
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@hash) INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@hash,@bytes,DATALENGTH(@bytes));
 IF NOT EXISTS(SELECT 1 FROM model.content_artifact WHERE artifact_kind=@kind AND content_digest=@hash) INSERT model.content_artifact(artifact_kind,content_digest,registered_date) VALUES(@kind,@hash,SYSUTCDATETIME());
END;
GO
DECLARE @conv nvarchar(64)=LOWER(CONVERT(nvarchar(64),NEWID())),@input nvarchar(max),@request nvarchar(max),@ctx nvarchar(max),@selection nvarchar(max),@variation nvarchar(max),@result nvarchar(max),@dispatch nvarchar(max),@stage int=1;
DECLARE @out TABLE(value nvarchar(max));
DECLARE @meaning nvarchar(max)=N'{"intendedOutcome":{"statement":"Inspect the declared procedure","sourceQuote":"Inspect analysis.fixture_read without changing it."},"obligations":[{"id":"inspect","outcome":"Read the procedure definition","sourceQuote":"Inspect analysis.fixture_read","acceptance":[{"id":"definition","predicate":"The procedure definition has been read","sourceQuote":"Inspect analysis.fixture_read"}]}],"constraints":[{"id":"read_only","statement":"Do not change the procedure","sourceQuote":"without changing it"}],"unknowns":[]}';
SET @input=(SELECT @conv conversationId,N'owner' principalId,N'Inspect analysis.fixture_read without changing it.' objective,JSON_QUERY(N'["inspect-procedure-fixture"]') visibleCapabilities FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @original nvarchar(max)=@input;
WHILE @stage<=3
BEGIN
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-compose'; SET @request=(SELECT value FROM @out);
 SET @ctx=JSON_QUERY(@request,'$.dispatchRequest.context');
 IF @stage=3 AND (JSON_VALUE(@request,'$.dispatchRequest.state.objective') IS NOT NULL OR JSON_QUERY(@request,'$.dispatchRequest.state.structuredObjective') IS NULL) THROW 51000,N'FULL_COMPOSE_NOT_STRUCTURED',1;
 DECLARE @choice nvarchar(100)=CASE @stage WHEN 1 THEN N'INTERPRET_OBJECTIVE' WHEN 2 THEN N'ADMIT_OBJECTIVE' ELSE N'C1V10' END;
 SET @selection=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,N'jev-fixture' model,JSON_QUERY(@ctx) context,
  JSON_QUERY((SELECT JSON_QUERY((SELECT @choice choice,0.99 confidence FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) next,JSON_QUERY(N'{"choice":"inspect","confidence":0.99}') obligation,JSON_QUERY(N'{"choice":"STRUCTURED_OBJECTIVE","confidence":1}') evidence FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) answers FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select'; SET @variation=(SELECT value FROM @out);
 IF @stage IN(1,3)
  SET @result=(SELECT N'MODEL_RESPONSE_OBTAINED' disposition,JSON_QUERY((SELECT JSON_QUERY(CASE WHEN @stage=1 THEN @meaning ELSE N'{"status":"READY","arguments":{"procedureName":"analysis.fixture_read"},"reason":"Exact procedure named in the accepted request"}' END) structuredValue FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) response,
   JSON_QUERY((SELECT JSON_QUERY(N'["objective-context:'+STRING_ESCAPE(@ctx,'json')+N'"]') requestLineage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) receipt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 ELSE SET @result=N'{"result":{}}';
 -- The real plan uses INSERT EXEC to read operator bindings, so call it directly,
 -- as the native SQL port does. Read its exact planned intent from the real state writer.
 EXEC analysis.objective_agent_step_typed_v1 @input=@result,@estate_model_pk=34,@step=N'turn-plan';
 DECLARE @intent nvarchar(max)=analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_intent');
 SET @result=(SELECT JSON_QUERY((SELECT JSON_QUERY((SELECT N'objective-dispatch:'+@conv+N'#'+JSON_VALUE(@intent,'$.turn') artifactKind,@intent [text] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) dispatchRequest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC analysis.fixture_retain_objective_test @envelope=@result;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'turn-issue'; SET @dispatch=(SELECT value FROM @out);
 IF @stage=3 AND JSON_VALUE(@dispatch,'$.executionTarget')<>N'inspect-procedure-fixture' THROW 51000,N'FULL_PLAN_DID_NOT_ISSUE_SELECTED_ACTION',1;
 IF @stage<3 AND JSON_VALUE(@dispatch,'$.executionTarget')<>N'read-dsl-authoring-fingerprint' THROW 51000,N'ENTRY_ISSUED_BUSINESS_ACTION',1;
 SET @result=(SELECT JSON_VALUE(@dispatch,'$.executionTarget') executionTarget,N'terminated' disposition,JSON_QUERY(N'{"contractId":"fixture-only.v1","status":"READ"}') result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@result,@estate_model_pk=34,@step=N'turn-observe'; SET @result=(SELECT value FROM @out);
 EXEC analysis.fixture_retain_objective_test @envelope=@result;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'turn-route'; SET @input=(SELECT value FROM @out);
 SET @stage+=1;
END;
DECLARE @retained nvarchar(max),@revision nvarchar(71);
SELECT @retained=CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest WHERE artifact_kind=N'objective-pursuit:'+@conv+N'#3';
SET @revision=JSON_VALUE(@retained,'$.control.objectiveState.contract.revisionDigest');
IF JSON_QUERY(@retained,'$.control.handoffs[2].remaining')<>N'[]' OR @revision IS NULL THROW 51000,N'FULL_DISPATCH_SCOPE_NOT_RETAINED',1;
PRINT N'PASS complete three-turn SQL path: proposal, review, constrained selection, retained intent, dispatch and observation';
DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@original,@estate_model_pk=34,@step=N'turn-compose'; SET @request=(SELECT value FROM @out);
IF JSON_VALUE(@request,'$.dispatchRequest.state.structuredObjective.revisionDigest')<>@revision OR JSON_VALUE(@request,'$.dispatchRequest.context.turn')<>N'4' THROW 51000,N'FULL_RESUME_RESET_PRIOR_PROGRESS',1;
PRINT N'PASS fresh invocation recovers accepted revision and continues after completed turns';
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=@conv;
