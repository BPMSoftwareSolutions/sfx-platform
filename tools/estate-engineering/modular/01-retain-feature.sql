/* 01 — Canonical feature candidate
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

DECLARE @feature nvarchar(max)=CONVERT(nvarchar(max),N'')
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
 +NCHAR(10);

DECLARE @featureBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@feature COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @featureHash binary(32)=HASHBYTES('SHA2_256',@featureBytes);
IF @featureHash<>0x06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6 THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureHash AND content_bytes<>@featureBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@featureHash,@featureBytes,DATALENGTH(@featureBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureHash AND content_bytes=@featureBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @featureCandidate nvarchar(max)=(SELECT N'objective-loop-feature-candidate.v1' contractId,@candidate candidateId,@cap capabilityId,N'sha256:'+@featureHex featureDigest,
 N'Pursue the original request with deterministic estate control, typed System One selection and bounded generative variation.' promise,
 N'Candidate retained; existing selected production feature remains unchanged until activation.' selectionState FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);

DECLARE @featureCandidateBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@featureCandidate COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @featureCandidateHash binary(32)=HASHBYTES('SHA2_256',@featureCandidateBytes);

IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureCandidateHash AND content_bytes<>@featureCandidateBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureCandidateHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@featureCandidateHash,@featureCandidateBytes,DATALENGTH(@featureCandidateBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@featureCandidateHash AND content_bytes=@featureCandidateBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @checkpointId nvarchar(400)=@candidate+N'.feature';
DECLARE @checkpoint nvarchar(max)=(SELECT N'objective-loop-candidate-altitude.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'feature' altitude,N'sha256:'+LOWER(CONVERT(varchar(64),@featureCandidateHash,2)) payloadDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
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

SELECT N'FEATURE_CANDIDATE_RETAINED' status,@checkpointId candidate_reference,N'sha256:'+@featureHex feature_digest,N'02-retain-workflow-source.sql' next_script;
