-- Isolated SQL behavior tests. Model, provider and writer responses below are fixture doubles.
IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'FIXTURE_ONLY',1;
DECLARE @cases TABLE(id int,cap nvarchar(200),objective nvarchar(max),args nvarchar(max),result nvarchar(max));
INSERT @cases VALUES
 (1,N'inspect-procedure-fixture',N'Inspect analysis.fixture_read without changing it.',N'{"procedureName":"analysis.fixture_read"}',N'{"contractId":"fixture-definition.v1","status":"READ","procedureName":"analysis.fixture_read","definition":"SELECT 1;","changed":false}'),
 (2,N'resolve-equity-market-price-evidence-v2',N'What''s MSFT price today?',N'{"contractId":"live-equity-price-request.v1","payload":{"symbol":"MSFT","region":"US"}}',N'{"contractId":"equity-market-price-evidence.v1","disposition":"EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED","payload":{"symbol":"MSFT","region":"US","currency":"USD","observedPrice":123.45,"observedMarketTime":1794182400,"marketState":"CLOSED","exchange":"NMS","sourceAttribution":"FIXTURE ONLY"},"providerTestimony":{"bindingId":"fixture","providerId":"fixture","nativeShape":"fixture"}}');
INSERT @cases VALUES(3,N'inspect-procedure-fixture',N'Return the artifact from the composed workflow.',N'{"procedureName":"analysis.fixture_read"}',N'{"contractId":"fixture-definition.v1","status":"READ","procedureName":"analysis.fixture_read","definition":"SELECT 1;","changed":false,"contentDigest":"sha256:fixture-artifact","url":"https://example.invalid/fixture"}');
DECLARE @id int=1,@cap nvarchar(200),@objective nvarchar(max),@args nvarchar(max),@business nvarchar(max);
WHILE @id<=3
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
  IF @stage=1 AND JSON_VALUE(@request,'$.executionTarget')<>N'ask-system-one' THROW 51000,N'SYSTEM_ONE_NOT_FRONT_DOOR',1;
  IF @stage=1 AND JSON_VALUE(@request,'$.dispatchRequest.state.objective')<>@objective THROW 51000,N'OBJECTIVE_NOT_INTACT',1;
  IF @stage=2 AND (JSON_VALUE(@request,'$.executionTarget')<>N'read-dsl-authoring-fingerprint' OR JSON_VALUE(@ctl,'$.toolSelection.mode')<>N'OUTCOME') THROW 51000,N'RESUME_CALLED_COMPLETION_MODEL',1;
  DECLARE @choice nvarchar(100)=CASE @stage WHEN 1 THEN JSON_VALUE(@ctl,'$.actions[0].candidate.actionRef') ELSE N'REVIEW_RESULT' END;
  SET @selection=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,N'jev-fixture' model,JSON_QUERY(@ctx) context,
   JSON_QUERY((SELECT JSON_QUERY((SELECT @choice choice,0.18 confidence FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) next,JSON_QUERY(N'{"choice":"ATOMIC","confidence":0.18}') coverage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) answers FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  IF @stage=1 BEGIN
  SET @bad=JSON_MODIFY(@selection,'$.result.context.stateDigest',N'stale');SET @caught=0;
  BEGIN TRY EXEC analysis.objective_agent_step_typed_v1 @input=@bad,@estate_model_pk=34,@step=N'turn-select'; END TRY
  BEGIN CATCH IF ERROR_MESSAGE()<>N'LOOP_SELECTION_STATE_MISMATCH' THROW;SET @caught=1;END CATCH;
  IF @caught=0 THROW 51000,N'STALE_SELECTOR_ACCEPTED',1; END;
  IF @stage=2 SET @selection=N'{"executionTarget":"read-dsl-authoring-fingerprint","disposition":"terminated","result":{}}';
  DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select'; SET @variation=(SELECT value FROM @out);
  IF @stage=1 AND (JSON_VALUE(@variation,'$.requestId')<>N'objective-argument-variation' OR JSON_VALUE(@variation,'$.input.selectedCapability.capabilityId')<>@cap OR JSON_VALUE(@variation,'$.input.state.selectedObligation.outcome')<>@objective) THROW 51000,N'ARGUMENT_VARIATION_NOT_BOUNDED',1;
  SET @ctl=analysis.objective_loop_state_get_v1(@key);
  IF JSON_QUERY(@ctl,'$.handoffs[1].remaining')<>N'["arguments"]' THROW 51000,N'SELECTION_DID_NOT_NARROW',1;
  DECLARE @proposal nvarchar(max)=CASE @stage WHEN 1 THEN (SELECT N'READY' status,JSON_QUERY(@args) arguments,N'Exact request values' reason FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) ELSE N'{"reply":"Fixture grounded answer"}' END;
  SET @result=(SELECT N'MODEL_RESPONSE_OBTAINED' disposition,JSON_QUERY((SELECT JSON_QUERY(@proposal) structuredValue FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) response,
   JSON_QUERY((SELECT JSON_QUERY(N'["objective-context:'+STRING_ESCAPE(@ctx,'json')+N'"]') requestLineage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) receipt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  IF @stage=2 BEGIN
   IF JSON_VALUE(@variation,'$.requestId')<>N'objective-control-transition' THROW 51000,N'RESUME_CALLED_REPLY_MODEL',1;
   SET @result=N'{"executionTarget":"read-dsl-authoring-fingerprint","disposition":"terminated","result":{}}';
  END;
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
  IF @stage=1 AND JSON_VALUE(@input,'$.route')<>N'STOP' THROW 51000,N'CONTRACT_SUCCESS_NOT_DELIVERED_IMMEDIATELY',1;
  IF @stage=1 AND JSON_VALUE(analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_verification'),'$.successAuthority')<>N'OUTCOME_CONTRACT' THROW 51000,N'OUTCOME_AUTHORITY_LOST',1;
  IF @stage=2 AND JSON_VALUE(@input,'$.route')<>N'STOP' THROW 51000,N'REVIEW_DID_NOT_CLOSE',1;
  IF @stage=1 SET @input=@original; -- Fresh invocation must recover turn one without repeating its effect.
  SET @stage+=1;
 END;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{}',@estate_model_pk=34,@step=N'finish-record';SET @result=(SELECT value FROM @out);
 EXEC analysis.fixture_retain_objective_test @envelope=@result;
 DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"disposition":"COMMITTED"}',@estate_model_pk=34,@step=N'finish-return';SET @result=(SELECT value FROM @out);
 IF JSON_VALUE(@result,'$.pursuitDisposition')<>N'ANSWERED' OR JSON_VALUE(@result,'$.turnCount')<>N'2' THROW 51000,N'TWO_TURN_RESULT_NOT_RETURNED',1;
 PRINT N'PASS fresh call closes from its outcome; retained outcome resumes without selection, reply inference or redispatch: '+@cap;
 SET @id+=1;
END;
GO
-- Boundary failures remain typed outcomes, without inference.
DECLARE @candidate nvarchar(max)=N'{"capabilityId":"inspect-procedure-fixture","capabilityVersionPk":10}',@binding nvarchar(max),@reason nvarchar(200),@receipt nvarchar(max),
 @result nvarchar(max)=N'{"contractId":"fixture-definition.v1","status":"READ","procedureName":"analysis.fixture_read","definition":"SELECT 1;","changed":false}',@bad nvarchar(max);
EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@candidate,@binding=@binding OUTPUT,@reason=@reason OUTPUT;
IF @reason IS NOT NULL THROW 51000,N'FIXTURE_BIND_FAILED',1;
SET @bad=JSON_MODIFY(@result,'$.status',N'FAILED');
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@bad,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'CAPABILITY_OUTCOME_NOT_SUCCESS' OR JSON_VALUE(@receipt,'$.classification')<>N'failure' THROW 51000,N'FAILURE_ACCEPTED',1;
PRINT N'PASS declared non-success preserved without model voting';
SET @bad=JSON_MODIFY(@result,'$.contractId',N'wrong.v1');
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@bad,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'OUTCOME_CONTRACT_ID_MISMATCH' THROW 51000,N'WRONG_CONTRACT_ACCEPTED',1;
SET @bad=JSON_MODIFY(@result,'$.status',N'SUCCESS');
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@bad,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'OUTCOME_VARIANT_NOT_UNIQUE_OR_UNDECLARED' THROW 51000,N'SUCCESS_NAME_HEURISTIC_ACCEPTED',1;
PRINT N'PASS contract identity and declared variants determine outcome; success-looking words do not';
SET @bad=JSON_MODIFY(@result,'$.definition',NULL);
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@bad,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'OUTCOME_REQUIRED_FIELD_MISSING' THROW 51000,N'MISSING_REQUIRED_FIELD_ACCEPTED',1;
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@result,@disposition=N'failed',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'CAPABILITY_INVOCATION_NOT_TERMINATED' THROW 51000,N'FAILED_INVOCATION_ACCEPTED',1;
SET @bad=JSON_MODIFY(@candidate,'$.capabilityVersionPk',999);
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@bad,@binding=@binding OUTPUT,@result=@result,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF ISNULL(@reason,N'')<>N'OUTCOME_BINDING_MISMATCH' THROW 51000,N'CHANGED_REVISION_ACCEPTED',1;
PRINT N'PASS missing required fields, failed transport and changed revisions do not manufacture success';
-- No-variant contracts are the majority of the real catalogue; they are not gaps.
SET @binding=JSON_MODIFY(@binding,'$.variants',JSON_QUERY(N'[]'));
EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@candidate,@binding=@binding OUTPUT,@result=@result,@disposition=N'terminated',@receipt=@receipt OUTPUT,@reason=@reason OUTPUT;
IF @reason IS NOT NULL OR JSON_VALUE(@receipt,'$.outcomeForm')<>N'SINGLE_OUTCOME' THROW 51000,N'SINGLE_OUTCOME_REJECTED',1;
PRINT N'PASS single-outcome contracts require no invented variant or confidence gate';
GO
