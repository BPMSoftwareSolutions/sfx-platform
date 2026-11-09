/* 00 — Read-only progress and first unfinished altitude
Estate database [sidefx]. Execute this file separately; do not wrap the packet
in an outer transaction. Previously committed altitudes remain intact on failure.
Candidate ov3-typed-loop-20261108.1. No consumer, API host, kernel or identity schema changes.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_REPAIR_REQUIRES_SIDEFX_ESTATE_DATABASE',1;

DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_REPAIR_CURRENT_ESTATE_REQUIRED',1;
DECLARE @cap nvarchar(400)=N'request-capability-from-objective-v3',@candidate nvarchar(200)=N'ov3-typed-loop-20261108.1';
DECLARE @candidateNs nvarchar(400)=N'sidefx:objective-control-candidates';
DECLARE @featureHex varchar(64)='06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6',@dslHex varchar(64)='6e6bbae1b204e51924dd097f13381ac37215d6bf59f63f4e636a11758475b6fb';

DECLARE @progress TABLE(ordinal int,script nvarchar(100),state nvarchar(80),detail nvarchar(400));
INSERT @progress SELECT 1,N'01-retain-feature.sql',CASE WHEN d.definition_json IS NULL THEN N'NOT_STARTED' WHEN co.content_digest IS NULL THEN N'RETAINED_CONTENT_MISSING'
 WHEN ISNULL(JSON_VALUE(x.j,'$.featureDigest'),N'')<>N'sha256:'+@featureHex
 THEN N'REVISION_MISMATCH' ELSE N'COMPLETE' END,JSON_VALUE(d.definition_json,'$.semantics.payloadDigest')
 FROM (VALUES(1)) one(n) OUTER APPLY(SELECT definition_json FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.feature' COLLATE Latin1_General_100_BIN2) d
 OUTER APPLY(SELECT content_digest,content_bytes FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.payloadDigest'),8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest) co
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j) x;
INSERT @progress SELECT 2,N'02-retain-workflow-source.sql',CASE WHEN d.definition_json IS NULL THEN N'NOT_STARTED' WHEN co.content_digest IS NULL THEN N'RETAINED_CONTENT_MISSING'
 WHEN ISNULL(JSON_VALUE(x.j,'$.dslDigest'),N'')<>N'sha256:'+@dslHex
 THEN N'REVISION_MISMATCH' ELSE N'COMPLETE' END,JSON_VALUE(d.definition_json,'$.semantics.payloadDigest')
 FROM (VALUES(1)) one(n) OUTER APPLY(SELECT definition_json FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.source' COLLATE Latin1_General_100_BIN2) d
 OUTER APPLY(SELECT content_digest,content_bytes FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.payloadDigest'),8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest) co
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j) x;
INSERT @progress SELECT 3,N'03-compile-workflow.sql',CASE WHEN d.definition_json IS NULL THEN N'NOT_STARTED' WHEN co.content_digest IS NULL THEN N'RETAINED_CONTENT_MISSING'
 WHEN ISNULL(JSON_VALUE(x.j,'$.status'),N'')<>N'COMPILED' OR ISNULL(JSON_VALUE(x.j,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 THEN N'REVISION_MISMATCH' ELSE N'COMPLETE' END,JSON_VALUE(d.definition_json,'$.semantics.payloadDigest')
 FROM (VALUES(1)) one(n) OUTER APPLY(SELECT definition_json FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.compiled' COLLATE Latin1_General_100_BIN2) d
 OUTER APPLY(SELECT content_digest,content_bytes FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.payloadDigest'),8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest) co
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j) x;
INSERT @progress VALUES(4,N'04a-install-json-identity.sql',CASE WHEN OBJECT_ID(N'analysis.objective_loop_canonical_json_v1') IS NULL THEN N'NOT_STARTED'
 WHEN OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1')) IS NULL THEN N'UNVERIFIED'
 WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1'))))=0x7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536 THEN N'COMPLETE' ELSE N'REVISION_MISMATCH' END,N'analysis.objective_loop_canonical_json_v1');
INSERT @progress VALUES(5,N'04b-install-controller.sql',CASE WHEN OBJECT_ID(N'analysis.objective_agent_step_typed_v1') IS NULL THEN N'NOT_STARTED'
 WHEN OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) IS NULL THEN N'UNVERIFIED'
 WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))))=0x9420b55de4e46bb0846adae50928580a880ce3fff0787c230b571bbf34e53d37 THEN N'COMPLETE' ELSE N'REVISION_MISMATCH' END,N'analysis.objective_agent_step_typed_v1');
INSERT @progress VALUES(6,N'04c-install-indicators.sql',CASE WHEN OBJECT_ID(N'analysis.read_objective_loop_indicators_v1') IS NULL THEN N'NOT_STARTED'
 WHEN OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1')) IS NULL THEN N'UNVERIFIED'
 WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_objective_loop_indicators_v1'))))=0x37a52ee52dbe01104585dace806dfa53b299550f42b1f33a9ae0ff608047451c THEN N'COMPLETE' ELSE N'REVISION_MISMATCH' END,N'analysis.read_objective_loop_indicators_v1');

DECLARE @compiled nvarchar(max),@compiledRef nvarchar(71);
SELECT @compiledRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.compiled' COLLATE Latin1_General_100_BIN2;
SELECT @compiled=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@compiledRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;


DECLARE @expectedDocument varchar(64)=SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64),@installed varchar(64);
SELECT @installed=JSON_VALUE(d.definition_json,'$.semantics.document_digest')
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'CAPABILITY_DOCUMENT'
 AND d.namespace_id=N'sidefx:capability-documents' AND d.declared_id=@cap COLLATE Latin1_General_100_BIN2;
DECLARE @rolesReady bit=CASE WHEN @expectedDocument IS NOT NULL AND
 (SELECT COUNT(*) FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers'
 AND declared_id IN(N'objective-argument-variation',N'objective-reply-variation') AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument
 AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')=2 THEN 1 ELSE 0 END;
INSERT @progress VALUES(7,N'05-bind-models-and-profile.sql',CASE WHEN @rolesReady=1 AND EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument) THEN N'COMPLETE' ELSE N'NOT_READY' END,N'Binding progress; script 07 performs exact readback.');
DECLARE @activationProgress nvarchar(max),@activationProgressRef nvarchar(80),@activationDocumentDigest nvarchar(80);
SELECT @activationProgressRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2
 AND declared_id=@candidate+N'.activation' COLLATE Latin1_General_100_BIN2;
SELECT @activationProgress=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object
 WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@activationProgressRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
SET @activationDocumentDigest=JSON_VALUE(@activationProgress,'$.documentDigest');
INSERT @progress VALUES(8,N'06a-reconcile-activation.sql',CASE WHEN @activationProgressRef IS NULL THEN N'NOT_STARTED'
 WHEN @activationProgress IS NULL OR ISNULL(JSON_VALUE(@activationProgress,'$.status'),N'')<>N'PREPARED'
 OR ISNULL(JSON_VALUE(@activationProgress,'$.baseCompiledDigest'),N'')<>@compiledRef COLLATE Latin1_General_100_BIN2
 THEN N'REVISION_REVIEW_REQUIRED' ELSE N'COMPLETE' END,@activationProgressRef);
DECLARE @activationBound bit=CASE WHEN @activationDocumentDigest IS NOT NULL AND
 (SELECT COUNT(*) FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION'
 AND namespace_id=N'sidefx:model-providers' AND declared_id IN(N'objective-argument-variation',N'objective-reply-variation')
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=@activationDocumentDigest COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash'
 AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')=2
 AND EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
 AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate+N'.activation.1' COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=@activationDocumentDigest COLLATE Latin1_General_100_BIN2) THEN 1 ELSE 0 END;
INSERT @progress VALUES(9,N'06b-bind-activation.sql',CASE WHEN @activationBound=1 THEN N'COMPLETE' ELSE N'NOT_READY' END,@activationDocumentDigest);
IF @activationBound=1 AND EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument)
 UPDATE @progress SET state=N'COMPLETE',detail=N'Base contribution profile retained; current binding advanced by 06b.' WHERE ordinal=7;
INSERT @progress VALUES(10,N'06-activate-workflow.sql',CASE WHEN @activationDocumentDigest IS NOT NULL AND N'sha256:'+@installed=@activationDocumentDigest COLLATE Latin1_General_100_BIN2 THEN N'COMPLETE'
 WHEN @installed='a5c9a6dd5ac9fbf8d14c634cda484663ac9569bb1b7daf610071cdeecb3fbad3' THEN N'NOT_STARTED' ELSE N'REVISION_REVIEW_REQUIRED' END,N'sha256:'+@installed);

SELECT * FROM @progress ORDER BY ordinal;
SELECT COALESCE((SELECT TOP(1) script FROM @progress WHERE state<>N'COMPLETE' ORDER BY ordinal),N'07-readback.sql') next_script,
 N'No new flight or attainment claim. Completed declaration/install altitudes remain committed. Readback is rerunnable; operational evidence remains open.' qualification;
