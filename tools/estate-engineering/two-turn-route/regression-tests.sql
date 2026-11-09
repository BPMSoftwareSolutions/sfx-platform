-- Isolated SQL behavior tests. Model, provider and writer responses below are fixture doubles.
IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'FIXTURE_ONLY',1;
DECLARE @cases TABLE(id int,cap nvarchar(200),objective nvarchar(max),args nvarchar(max),result nvarchar(max));
INSERT @cases VALUES
 (1,N'inspect-procedure-fixture',N'Inspect analysis.fixture_read without changing it.',N'{"procedureName":"analysis.fixture_read"}',N'{"contractId":"fixture-definition.v1","status":"READ","procedureName":"analysis.fixture_read","definition":"SELECT 1;","changed":false}'),
 (2,N'resolve-equity-market-price-evidence-v2',N'What''s MSFT price today?',N'{"contractId":"live-equity-price-request.v1","payload":{"symbol":"MSFT","region":"US"}}',N'{"contractId":"equity-market-price-evidence.v1","disposition":"resolved","payload":{"symbol":"MSFT","region":"US","currency":"USD","observedPrice":123.45,"observedMarketTime":1794182400,"marketState":"CLOSED","exchange":"NMS","sourceAttribution":"FIXTURE ONLY"}}');
DECLARE @id int=1,@cap nvarchar(200),@objective nvarchar(max),@args nvarchar(max),@business nvarchar(max);
WHILE @id<=2
BEGIN
 SELECT @cap=cap,@objective=objective,@args=args,@business=result FROM @cases WHERE id=@id;
 DECLARE @conv nvarchar(64)=LOWER(CONVERT(nvarchar(64),NEWID())),@input nvarchar(max),@original nvarchar(max),@request nvarchar(max),@ctx nvarchar(max),@selection nvarchar(max),@variation nvarchar(max),@result nvarchar(max),@dispatch nvarchar(max),@stage int=1,@ctl nvarchar(max),@key nvarchar(120),@bad nvarchar(max),@caught bit;
 DECLARE @out TABLE(value nvarchar(max));
 SET @input=(SELECT @conv conversationId,N'owner' principalId,@objective objective,JSON_QUERY(N'["'+@cap+N'"]') visibleCapabilities FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SET @original=@input;
 WHILE @stage<=2
 BEGIN
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-compose'; SET @request=(SELECT value FROM @out);
  SET @ctx=JSON_QUERY(@request,'$.dispatchRequest.context'); SET @key=N'oag_'+@conv+N'_ctl'; SET @ctl=analysis.objective_loop_state_get_v1(@key);
  IF JSON_VALUE(@request,'$.executionTarget')<>N'ask-system-one' THROW 51000,N'SYSTEM_ONE_NOT_FRONT_DOOR',1;
  IF @stage=1 AND JSON_VALUE(@request,'$.dispatchRequest.state.objective')<>@objective THROW 51000,N'OBJECTIVE_NOT_INTACT',1;
  IF @stage=2 AND (JSON_VALUE(@request,'$.dispatchRequest.context.turn')<>N'2' OR JSON_VALUE(@request,'$.dispatchRequest.state.result.contractId') IS NULL) THROW 51000,N'RESUME_NOT_REVIEWING_COMPLETED_RESULT',1;
  DECLARE @choice nvarchar(100)=CASE @stage WHEN 1 THEN JSON_VALUE(@ctl,'$.actions[0].candidate.actionRef') ELSE N'REVIEW_RESULT' END;
  SET @selection=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,N'jev-fixture' model,JSON_QUERY(@ctx) context,
   JSON_QUERY((SELECT JSON_QUERY((SELECT @choice choice,0.99 confidence FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) next,JSON_QUERY(N'{"choice":"ATOMIC","confidence":0.99}') coverage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) answers FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  SET @bad=JSON_MODIFY(@selection,'$.result.context.stateDigest',N'stale');SET @caught=0;
  BEGIN TRY EXEC analysis.objective_agent_step_typed_v1 @input=@bad,@estate_model_pk=34,@step=N'turn-select'; END TRY
  BEGIN CATCH IF ERROR_MESSAGE()<>N'LOOP_SELECTION_STATE_MISMATCH' THROW;SET @caught=1;END CATCH;
  IF @caught=0 THROW 51000,N'STALE_SELECTOR_ACCEPTED',1;
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select'; SET @variation=(SELECT value FROM @out);
  IF @stage=1 AND (JSON_VALUE(@variation,'$.requestId')<>N'objective-argument-variation' OR JSON_VALUE(@variation,'$.input.selectedCapability.capabilityId')<>@cap OR JSON_VALUE(@variation,'$.input.state.selectedObligation.outcome')<>@objective) THROW 51000,N'ARGUMENT_VARIATION_NOT_BOUNDED',1;
  IF @stage=2 AND (JSON_VALUE(@variation,'$.requestId')<>N'objective-reply-variation' OR JSON_QUERY(@variation,'$.input.selectedEvidence[0].result') IS NULL) THROW 51000,N'REPLY_NOT_GROUNDED_IN_RESULT',1;
  SET @ctl=analysis.objective_loop_state_get_v1(@key);
  IF JSON_QUERY(@ctl,'$.handoffs[1].remaining')<>N'["arguments"]' THROW 51000,N'SELECTION_DID_NOT_NARROW',1;
  DECLARE @proposal nvarchar(max)=CASE @stage WHEN 1 THEN (SELECT N'READY' status,JSON_QUERY(@args) arguments,N'Exact request values' reason FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) ELSE N'{"reply":"Fixture grounded answer"}' END;
  SET @result=(SELECT N'MODEL_RESPONSE_OBTAINED' disposition,JSON_QUERY((SELECT JSON_QUERY(@proposal) structuredValue FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) response,
   JSON_QUERY((SELECT JSON_QUERY(N'["objective-context:'+STRING_ESCAPE(@ctx,'json')+N'"]') requestLineage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) receipt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.objective_agent_step_typed_v1 @input=@result,@estate_model_pk=34,@step=N'turn-plan';
  DECLARE @intent nvarchar(max)=analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_intent');
  IF JSON_VALUE(@intent,'$.objective')<>@objective OR JSON_QUERY(@intent,'$.pending.control.handoffs[2].remaining')<>N'[]' THROW 51000,N'DISPATCH_IDENTITY_OR_NARROWING_LOST',1;
  SET @result=(SELECT JSON_QUERY((SELECT JSON_QUERY((SELECT N'objective-dispatch:'+@conv+N'#'+JSON_VALUE(@intent,'$.turn') artifactKind,@intent [text] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) dispatchRequest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.fixture_retain_objective_test @envelope=@result;
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'turn-issue'; SET @dispatch=(SELECT value FROM @out);
  IF @stage=1 AND JSON_VALUE(@dispatch,'$.executionTarget')<>@cap THROW 51000,N'SELECTED_TOOL_CHANGED_OR_BLOCKED',1;
  IF @stage=2 AND JSON_VALUE(@dispatch,'$.executionTarget')<>N'read-dsl-authoring-fingerprint' THROW 51000,N'REPLY_REDISPATCHED_BUSINESS_ACTION',1;
  SET @result=(SELECT JSON_VALUE(@dispatch,'$.executionTarget') executionTarget,N'terminated' disposition,JSON_QUERY(CASE @stage WHEN 1 THEN @business ELSE N'{}' END) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@result,@estate_model_pk=34,@step=N'turn-observe';SET @result=(SELECT value FROM @out);
  EXEC analysis.fixture_retain_objective_test @envelope=@result;
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'turn-route';SET @input=(SELECT value FROM @out);
  IF @stage=1 AND JSON_VALUE(@input,'$.route')<>N'CONTINUE' THROW 51000,N'CALL_SELF_ACCEPTED',1;
  IF @stage=2 AND JSON_VALUE(@input,'$.route')<>N'STOP' THROW 51000,N'REVIEW_DID_NOT_CLOSE',1;
  IF @stage=1 SET @input=@original; -- Fresh invocation must recover turn one without repeating its effect.
  SET @stage+=1;
 END;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{}',@estate_model_pk=34,@step=N'finish-record';SET @result=(SELECT value FROM @out);
 EXEC analysis.fixture_retain_objective_test @envelope=@result;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'finish-return';SET @result=(SELECT value FROM @out);
 IF JSON_VALUE(@result,'$.pursuitDisposition')<>N'ANSWERED' OR JSON_VALUE(@result,'$.turnCount')<>N'2' THROW 51000,N'TWO_TURN_RESULT_NOT_RETURNED',1;
 PRINT N'PASS two-turn actual SQL controller, preserved objective, selected schema, bounded model role, retained result, independent typed review and fresh-invocation recovery: '+@cap;
 SET @id+=1;
END;
GO
-- Failure and fallback probes against the actual amended phases.
DECLARE @conv nvarchar(64)=LOWER(CONVERT(nvarchar(64),NEWID())),@input nvarchar(max),@request nvarchar(max),@ctx nvarchar(max),@ctl nvarchar(max),@selection nvarchar(max),@key nvarchar(120),@handled bit,@prior nvarchar(max),@bad nvarchar(max);
DECLARE @out TABLE(value nvarchar(max));
SET @input=(SELECT @conv conversationId,N'owner' principalId,N'Inspect analysis.fixture_read and retain a design for a new workflow.' objective,JSON_QUERY(N'["inspect-procedure-fixture"]') visibleCapabilities FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-compose';SET @request=(SELECT value FROM @out);SET @ctx=JSON_QUERY(@request,'$.dispatchRequest.context');SET @key=N'oag_'+@conv+N'_ctl';SET @ctl=analysis.objective_loop_state_get_v1(@key);
SET @selection=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'CONTEXT_EXCEEDED' status,JSON_QUERY(@ctx) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select';
SET @bad=analysis.objective_loop_state_get_v1(@key);
IF JSON_VALUE(@bad,'$.recoveryReason')<>N'CONTEXT_EXCEEDED' OR JSON_VALUE(@bad,'$.selectedAction')<>N'RETAIN_CONTINUATION' THROW 51000,N'PRIMARY_PROVIDER_FAILURE_MASKED',1;
PRINT N'PASS provider budget rejection retains primary reason and deterministic continuation';
EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@ctl;
SET @selection=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,JSON_QUERY(@ctx) context,JSON_QUERY(N'{"next":{"choice":"GENERAL_WORKFLOW","confidence":0.99},"coverage":{"choice":"COMPOSITE","confidence":0.99}}') answers FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select';
IF NOT EXISTS(SELECT 1 FROM @out WHERE JSON_VALUE(value,'$.requestId')=N'objective-entry-variation') THROW 51000,N'COMPOSITE_ADDED_PROBE_ONLY_TURN',1;
PRINT N'PASS composite selection starts existing structured interpretation in the same turn';
SET @prior=N'{"objectiveState":{"stage":"REVIEW","candidate":{"retained":"completed-work"}}}';SET @bad=@ctl;
EXEC analysis.objective_tool_selection_v1 @phase=N'compose',@estate_model_pk=34,@control=@bad OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF @handled<>0 OR @bad<>@ctl THROW 51000,N'PRIOR_INTERPRETATION_REWRITTEN',1;
SET @prior=N'{"objectiveState":{"stage":"ACTIVE","contract":{"body":{"meaning":{"already":"accepted"}}}}}';
EXEC analysis.objective_tool_selection_v1 @phase=N'compose',@estate_model_pk=34,@control=@bad OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF @handled<>0 OR @bad<>@ctl THROW 51000,N'PRIOR_ACCEPTED_CONTRACT_REWRITTEN',1;
PRINT N'PASS existing multi-obligation meaning and unfinished interpretation are preserved';
SET @prior=N'{"objectiveState":{"stage":"ENTRY","attempt":0}}';SET @bad=@ctl;
EXEC analysis.objective_tool_selection_v1 @phase=N'compose',@estate_model_pk=34,@control=@bad OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF @handled<>1 OR JSON_VALUE(@bad,'$.toolSelection.mode')<>N'PROBE' THROW 51000,N'UNSTARTED_ORIGINAL_REQUEST_CANNOT_RESUME_SELECTION',1;
PRINT N'PASS previously rejected initial entry resumes selection without discarding a completed interpretation';
DECLARE @review nvarchar(max)=JSON_MODIFY(JSON_MODIFY(@ctl,'$.toolSelection',JSON_QUERY(N'{"mode":"REVIEW","validationFailure":"TOOL_RESULT_REQUIRES_NARROWER_EVIDENCE"}')),'$.objectiveState',JSON_QUERY(N'{"stage":"ACTIVE","contract":{"revisionDigest":"fixture","body":{"principalId":"owner"}}}'));
SET @selection=JSON_MODIFY(@selection,'$.result.answers.next.choice',N'REVIEW_RESULT');
EXEC analysis.objective_tool_selection_v1 @phase=N'select',@estate_model_pk=34,@control=@review OUTPUT,@input=@selection,@handled=@handled OUTPUT;
IF @handled<>1 OR JSON_QUERY(@review,'$.toolVerification') IS NOT NULL OR JSON_VALUE(@review,'$.selectedAction')<>N'RETAIN_CONTINUATION' THROW 51000,N'TRUNCATED_RESULT_ACCEPTED',1;
SET @review=JSON_MODIFY(JSON_MODIFY(@review,'$.toolSelection.validationFailure',NULL),'$.toolSelection.result',JSON_QUERY(N'{"contentDigest":"sha256:fixture-artifact"}'));
EXEC analysis.objective_tool_selection_v1 @phase=N'select',@estate_model_pk=34,@control=@review OUTPUT,@input=@selection,@handled=@handled OUTPUT;
IF JSON_QUERY(@review,'$.toolVerification') IS NOT NULL THROW 51000,N'ARTIFACT_VERIFIER_BYPASSED',1;
PRINT N'PASS incomplete evidence cannot close an objective; artifact results keep the independent delivery verifier';
