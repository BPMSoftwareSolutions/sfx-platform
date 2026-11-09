-- Runs only in the isolated fixture; native failures are retained test inputs, not model doubles claimed as native success.
SET NOCOUNT ON;
IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'ISOLATED_FIXTURE_REQUIRED',1;
DECLARE @source nvarchar(max),@prior nvarchar(max),@ctl nvarchar(max),@conv nvarchar(64),@key nvarchar(120),@transition nvarchar(max),@request nvarchar(max),@handled bit,@input nvarchar(max),@caught bit=0;
SELECT @source=objective,@prior=prior_control,@conv=conversation FROM #native_failure;
SET @key=N'oag_'+@conv+N'_obj'; EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@source;
SET @key=N'oag_'+@conv+N'_original'; SET @input=(SELECT @source objective FOR JSON PATH,WITHOUT_ARRAY_WRAPPER); EXEC analysis.objective_loop_state_put_v1 @key=@key,@value=@input;
SET @ctl=(SELECT @conv originalRequestId,36 turnId,N'fixture-current' stateDigest,JSON_QUERY(N'{"principalId":"owner"}') state FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF JSON_VALUE(@ctl,'$.entryTransition.ruleId')<>N'VALIDATION_CORRECTION_REQUIRED'
 OR JSON_VALUE(@ctl,'$.entryTransition.diagnostics[0].path')<>N'$.constraints[10].sourceQuote'
 OR JSON_QUERY(@ctl,'$.objectiveState.candidate')<>JSON_QUERY(@prior,'$.objectiveState.candidate')
 THROW 51000,N'NATIVE_CANDIDATE_NOT_RECOVERED_EXACTLY',1;
SET @input=(SELECT N'terminated' disposition,JSON_QUERY((SELECT N'ANSWERED' status,
 JSON_QUERY(N'{"next":{"choice":"INTERPRET_OBJECTIVE","confidence":0.74}}') answers,
 JSON_QUERY((SELECT @conv conversationId,36 turn,N'fixture-current' stateDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@ctl OUTPUT,@input=@input,@request=@request OUTPUT,@handled=@handled OUTPUT;
IF JSON_VALUE(@request,'$.requestId')<>N'objective-entry-variation' OR JSON_QUERY(@ctl,'$.selectorReceipt') IS NOT NULL
 OR JSON_VALUE(@ctl,'$.transitionReceipt.evidenceKind')<>N'DETERMINISTIC_ESTATE_TRANSITION'
 OR (SELECT value FROM OPENJSON(@request,'$.input.userSource') WHERE [key]=N'text')<>@source
 OR JSON_VALUE(@request,'$.input.evidencePolicy') IS NOT NULL
 OR JSON_VALUE(@request,'$.input.validationFeedback.diagnostics[0].path')<>N'$.constraints[10].sourceQuote'
 OR CHARINDEX(N'Workflow instructions belong to this system message',JSON_VALUE(@request,'$.systemText'))=0
 THROW 51000,N'RETRY_OR_PROVENANCE_COMPARTMENTS_INVALID',1;
PRINT N'PASS native turn-35 candidate retained; exact offending quote diagnosed; .74 is not a retry gate or fabricated selector receipt';
DECLARE @state nvarchar(max)=JSON_QUERY(@prior,'$.objectiveState'),@bad nvarchar(max);
SET @bad=JSON_MODIFY(@state,'$.reason',N'UNRECOGNIZED_FAILURE');
EXEC analysis.objective_entry_transition_v1 @objective=@source,@state=@bad,@transition=@transition OUTPUT;
IF JSON_VALUE(@transition,'$.action')<>N'RETAIN_CONTINUATION' THROW 51000,N'UNKNOWN_FAILURE_BYPASSED',1;
SET @bad=JSON_MODIFY(@state,'$.attempt',3);
EXEC analysis.objective_entry_transition_v1 @objective=@source,@state=@bad,@transition=@transition OUTPUT;
IF JSON_VALUE(@transition,'$.ruleId')<>N'INTERPRETATION_BUDGET_EXHAUSTED' THROW 51000,N'RETRY_BUDGET_RESET',1;
SET @bad=JSON_MODIFY(@state,'$.sourceObjectiveDigest',N'sha256:changed');
BEGIN TRY EXEC analysis.objective_entry_transition_v1 @objective=@source,@state=@bad,@transition=@transition OUTPUT; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_ENTRY_SOURCE_REVISION_CHANGED' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'CHANGED_SOURCE_RETRIED',1;
SET @bad=JSON_MODIFY(@state,'$.candidateDigest',N'sha256:changed');SET @caught=0;
BEGIN TRY EXEC analysis.objective_entry_transition_v1 @objective=@source,@state=@bad,@transition=@transition OUTPUT; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_ENTRY_CANDIDATE_REVISION_CHANGED' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'CHANGED_CANDIDATE_RETRIED',1;
PRINT N'PASS unknown failure, exhausted budget and changed source/candidate cannot acquire a correction dispatch';
GO
DECLARE @conv nvarchar(64)=LOWER(CONVERT(nvarchar(64),NEWID())),@request nvarchar(max),@input nvarchar(max),@ctx nvarchar(max),@ctl nvarchar(max),@candidate nvarchar(max),@caught bit=0;
DECLARE @out TABLE(value nvarchar(max));
SET @input=(SELECT @conv conversationId,N'owner' principalId,N'What''s MSFT price today?' objective,JSON_QUERY(N'["inspect-procedure-fixture"]') visibleCapabilities FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-compose';SET @request=(SELECT value FROM @out);
IF JSON_VALUE(@request,'$.executionTarget')<>N'read-dsl-authoring-fingerprint' THROW 51000,N'INITIAL_INTERPRETATION_STILL_INFERRED',1;
SET @input=N'{"executionTarget":"ask-system-one","disposition":"terminated","result":{"status":"ANSWERED","answers":{"next":{"choice":"INTERPRET_OBJECTIVE","confidence":0.70}}}}';
BEGIN TRY EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-select'; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_FIXED_ENTRY_RETURN_MISMATCH' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'UNEXPECTED_MODEL_RETURN_ACCEPTED',1;
DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=N'{"executionTarget":"read-dsl-authoring-fingerprint","disposition":"terminated","result":{}}',@estate_model_pk=34,@step=N'turn-select';SET @request=(SELECT value FROM @out);
SET @ctx=JSON_QUERY(@request,'$.context');
SET @ctl=analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_ctl');
IF JSON_VALUE(@request,'$.requestId')<>N'objective-entry-variation'
 OR JSON_VALUE(@request,'$.input.userSource.text')<>N'What''s MSFT price today?'
 OR JSON_QUERY(@ctl,'$.selectorReceipt') IS NOT NULL
 OR JSON_VALUE(@ctl,'$.transitionReceipt.decision.ruleId')<>N'INITIAL_INTERPRETATION_REQUIRED'
 THROW 51000,N'MSFT_ENTRY_STILL_GATED',1;
SET @input=(SELECT N'terminated' disposition,JSON_QUERY((SELECT JSON_QUERY(@ctx) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);SET @caught=0;
BEGIN TRY EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-select'; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_FIXED_ENTRY_ALREADY_CONSUMED' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'FIXED_ENTRY_REPLAY_REDISPATCHED',1;
PRINT N'PASS actual MSFT controller entry calls no selector; exact source reaches bounded interpretation; unexpected and duplicate returns rejected';
-- A valid candidate still cannot self-admit or weaken semantic review.
SET @candidate=N'{"intendedOutcome":{"statement":"Report MSFT price with a source and as-of time","sourceQuote":"What''s MSFT price today?"},"obligations":[{"id":"quote","outcome":"Retrieve the requested price","sourceQuote":"MSFT price today","acceptance":[{"id":"price","predicate":"Return the sourced price and its applicable as-of time","sourceQuote":"MSFT price today"}]}],"constraints":[],"unknowns":[]}';
EXEC analysis.objective_contract_entry_v1 @phase=N'plan',@control=@ctl OUTPUT,@input=@candidate;
IF JSON_VALUE(@ctl,'$.objectiveState.stage')<>N'REVIEW' OR JSON_QUERY(@ctl,'$.objectiveState.contract') IS NOT NULL THROW 51000,N'INITIAL_PROPOSAL_SELF_ADMITTED',1;
DECLARE @prior nvarchar(max)=@ctl,@handled bit;
SET @ctl=(SELECT @conv originalRequestId,2 turnId,N'review-state' stateDigest,JSON_QUERY(N'{"principalId":"owner"}') state FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@prior,@handled=@handled OUTPUT;
IF JSON_QUERY(@ctl,'$.entryTransition') IS NOT NULL THROW 51000,N'REVIEW_BECAME_FIXED',1;
SET @input=N'{"disposition":"terminated","result":{"status":"ANSWERED","answers":{"next":{"choice":"ADMIT_OBJECTIVE","confidence":0.70}}}}';
EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@ctl OUTPUT,@input=@input,@request=@request OUTPUT;
IF JSON_VALUE(@ctl,'$.selectedAction')<>N'RETAIN_CONTINUATION' OR JSON_QUERY(@ctl,'$.objectiveState.contract') IS NOT NULL THROW 51000,N'REVIEW_GATE_WEAKENED',1;
PRINT N'PASS corrected proposal requires separate semantic review; review confidence and business guards are unchanged';
GO
