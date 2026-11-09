-- Isolated qualification only; no model calls, API calls or product activation.
SET NOCOUNT ON;
IF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'ISOLATED_STORAGE_FIXTURE_REQUIRED',1;
DECLARE @large nvarchar(max)=REPLICATE(CONVERT(nvarchar(max),N'large-state-'),200000)+NCHAR(55357)+NCHAR(56835)+N' trailing  ';
DECLARE @bytes bigint=DATALENGTH(@large),@beforeCount bigint,@afterCount bigint,@oldDigest binary(32),@newDigest binary(32);
IF @bytes<=1048576 THROW 51000,N'FIXTURE_MUST_EXCEED_SESSION_LIMIT',1;
DECLARE @limitObserved bit=0;
BEGIN TRY
 EXEC analysis.fixture_original_chunked_writer @key=N'fixture_limit',@value=@large;
END TRY
BEGIN CATCH
 IF ERROR_MESSAGE() NOT LIKE N'%1 MB%' THROW;
 SET @limitObserved=1;
END CATCH;
IF @limitObserved=0 THROW 51000,N'ORIGINAL_SESSION_LIMIT_NOT_REPRODUCED',1;
-- The original writer may leave partial chunks with no count. Clean only the
-- synthetic test's known slots so its deliberately filled context cannot pollute
-- qualification of the new private namespace.
DECLARE @i int=0,@slot sysname;
WHILE @i<600 BEGIN SET @slot=N'fixture_limit#'+CONVERT(nvarchar(20),@i); EXEC sys.sp_set_session_context @key=@slot,@value=NULL; SET @i+=1; END;
EXEC sys.sp_set_session_context @key=N'fixture_limit#n',@value=NULL;
PRINT N'PASS original chunked writer reproduces the native 1 MB limit';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_ctl',@value=@large;
IF analysis.objective_loop_state_get_v1(N'oag_fixture_ctl') IS NULL
 OR DATALENGTH(analysis.objective_loop_state_get_v1(N'oag_fixture_ctl'))<>@bytes
 OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_state_get_v1(N'oag_fixture_ctl')))<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),@large))
 THROW 51000,N'LARGE_STATE_ROUNDTRIP_FAILED',1;
IF DATALENGTH(SESSION_CONTEXT(N'ov3-loop-state-v1'))<>16 THROW 51000,N'UNBOUNDED_SESSION_REFERENCE',1;
DECLARE @session uniqueidentifier=CONVERT(uniqueidentifier,SESSION_CONTEXT(N'ov3-loop-state-v1'));
EXEC analysis.objective_loop_state_assert_v1 @keys=N'["oag_fixture_ctl"]';
PRINT N'PASS multi-megabyte Unicode payload roundtrips with a 16-byte session identity';
SELECT @beforeCount=COUNT_BIG(*) FROM source.content_object;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_ctl',@value=@large;
SELECT @afterCount=COUNT_BIG(*) FROM source.content_object;
IF @beforeCount<>@afterCount THROW 51000,N'IDENTICAL_STATE_DUPLICATED_CONTENT',1;
PRINT N'PASS identical state write reuses the existing content address';
SELECT @oldDigest=content_digest FROM analysis.objective_loop_state_reference_v1 WHERE session_id=@session AND state_key=N'oag_fixture_ctl';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_ctl',@value=N'revised state';
SELECT @newDigest=content_digest FROM analysis.objective_loop_state_reference_v1 WHERE session_id=@session AND state_key=N'oag_fixture_ctl';
IF @oldDigest=@newDigest OR NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@oldDigest)
 THROW 51000,N'PREVIOUS_PAYLOAD_LOST',1;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_ctl',@value=NULL;
IF EXISTS(SELECT 1 FROM analysis.objective_loop_state_reference_v1 WHERE session_id=@session AND state_key=N'oag_fixture_ctl') OR NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@newDigest)
 THROW 51000,N'CLEAR_DELETED_RETAINED_PAYLOAD',1;
PRINT N'PASS replacement and cleanup preserve earlier payloads';
-- Independent SQL sessions must not see one another's reference slots. A second
-- sqlcmd connection separately checks this after this batch in qualification.
DECLARE @missing varbinary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),N'fixture-missing-reference-unique'));
INSERT analysis.objective_loop_state_reference_v1 VALUES(@session,N'oag_fixture_missing',@missing);
DECLARE @caught bit=0;
BEGIN TRY EXEC analysis.objective_loop_state_assert_v1 @keys=N'["oag_fixture_missing"]'; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'LOOP_STATE_REFERENCED_BYTES_MISSING_OR_CORRUPT' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'MISSING_REFERENCE_SILENTLY_ACCEPTED',1;
DELETE analysis.objective_loop_state_reference_v1 WHERE session_id=@session AND state_key=N'oag_fixture_missing';
PRINT N'PASS missing referenced payload fails explicitly';
EXEC sys.sp_set_session_context @key=N'ov3-loop-state-v1',@value=N'not-a-session-id';
SET @caught=0;
BEGIN TRY EXEC analysis.objective_loop_state_assert_v1 @keys=N'["oag_fixture_invalid"]'; END TRY
BEGIN CATCH IF ERROR_MESSAGE()<>N'LOOP_STATE_SESSION_ID_INVALID' THROW; SET @caught=1; END CATCH;
IF @caught=0 THROW 51000,N'INVALID_REFERENCE_SILENTLY_ACCEPTED',1;
EXEC sys.sp_set_session_context @key=N'ov3-loop-state-v1',@value=@session;
PRINT N'PASS invalid session identity type fails explicitly';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_tx',@value=N'committed prior value';
BEGIN TRANSACTION;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_tx',@value=N'uncommitted replacement';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_tx',@value=N'second uncommitted replacement';
IF @@TRANCOUNT<>1 OR analysis.objective_loop_state_get_v1(N'oag_fixture_tx')<>N'second uncommitted replacement'
 THROW 51000,N'CALLER_TRANSACTION_NOT_PRESERVED',1;
ROLLBACK TRANSACTION;
IF analysis.objective_loop_state_get_v1(N'oag_fixture_tx')<>N'committed prior value'
 THROW 51000,N'CALLER_TRANSACTION_DAMAGED_PRIOR_REFERENCE',1;
BEGIN TRANSACTION;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_tx',@value=NULL;
ROLLBACK TRANSACTION;
IF analysis.objective_loop_state_get_v1(N'oag_fixture_tx')<>N'committed prior value'
 THROW 51000,N'CALLER_CLEAR_DAMAGED_PRIOR_REFERENCE',1;
BEGIN TRANSACTION;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_tx',@value=N'committed replacement';
COMMIT TRANSACTION;
IF analysis.objective_loop_state_get_v1(N'oag_fixture_tx')<>N'committed replacement'
 THROW 51000,N'CALLER_COMMIT_LOST_STATE',1;
PRINT N'PASS caller commit and aborted replacements/clear preserve the correct completed state';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_child',@value=@large;
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_parent',@value=N'parent state';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture_child',@value=NULL;
IF analysis.objective_loop_state_get_v1(N'oag_fixture_parent')<>N'parent state'
 THROW 51000,N'CHILD_CLEANUP_DAMAGED_PARENT',1;
PRINT N'PASS child frame cleanup preserves the parent frame';
-- Exercise the repaired controller's actual failed phase, with a large control
-- payload and a small selected schema. The composition helper is a fixture
-- boundary; these checks establish SQL plumbing, not external model behavior.
DECLARE @context nvarchar(max)=N'{"conversationId":"fixture-storage","turn":1,"stateDigest":"sha256:fixture-state"}';
DECLARE @control nvarchar(max)=(SELECT N'objective-loop-control.v1' contractId,N'fixture-storage' originalRequestId,
 1 turnId,1 segmentStart,N'sha256:fixture-state' stateDigest,0 cataloguePage,
 JSON_QUERY(N'{"C1V1":"Read the selected fixture"}') admissibleChoices,
 JSON_QUERY(N'[{"candidate":{"actionRef":"C1V1","capabilityId":"fixture-read","capabilityVersionPk":1,"inputSchema":{"type":"object","properties":{"id":{"type":"string"}}}}}]') actions,
 JSON_QUERY(N'{"principalId":"fixture-principal","objective":"Read a fixture","retainedEvidence":[],"originalRequest":{}}') state,
 @large retainedLargePayload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_stack',@value=N'["fixture-storage"]';
EXEC analysis.objective_loop_state_put_v1 @key=N'oag_fixture-storage_ctl',@value=@control;
DECLARE @input nvarchar(max)=(SELECT N'terminated' disposition,
 JSON_QUERY((SELECT N'ANSWERED' status,N'jev-fixture' model,JSON_QUERY(@context) context,
 JSON_QUERY(N'{"next":{"choice":"C1V1","confidence":0.99},"evidence":{"choice":"NONE","confidence":1}}') answers
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @out TABLE(value nvarchar(max));
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-select';
DECLARE @variation nvarchar(max)=(SELECT value FROM @out);
IF JSON_VALUE(@variation,'$.requestId')<>N'objective-argument-variation'
 OR DATALENGTH(analysis.objective_loop_state_get_v1(N'oag_fixture-storage_ctl'))<=1048576
 THROW 51000,N'REPAIRED_PREPARE_VARIATION_FAILED',1;
IF @variation LIKE N'%large-state-%' THROW 51000,N'BULK_CACHE_LEAKED_TO_VARIATION_INPUT',1;
PRINT N'PASS repaired prepare-variation handles large state without forwarding bulk cache to variation';
DELETE @out;
SET @input=JSON_MODIFY(@input,'$.result.answers.next.confidence',0.14);
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=34,@step=N'turn-select';
SET @variation=(SELECT value FROM @out);
IF JSON_VALUE(@variation,'$.requestId')<>N'objective-control-transition'
 OR JSON_VALUE(analysis.objective_loop_state_get_v1(N'oag_fixture-storage_ctl'),'$.recoveryReason')<>N'SELECTION_CONFIDENCE_UNQUALIFIED'
 THROW 51000,N'LOW_CONFIDENCE_GATE_LOST',1;
DELETE @out;
INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@variation,@estate_model_pk=34,@step=N'turn-variation';
IF EXISTS(SELECT 1 FROM @out WHERE JSON_VALUE(value,'$.executionTarget')=N'ask-model')
 THROW 51000,N'LOW_CONFIDENCE_INCORRECTLY_CALLED_VARIATION_MODEL',1;
PRINT N'PASS low-confidence selection remains deterministic and makes no model dispatch';
SELECT @bytes large_payload_bytes,16 session_identity_bytes,N'FIXTURE_PASSED_NOT_NATIVE_MODEL_PROOF' qualification;
