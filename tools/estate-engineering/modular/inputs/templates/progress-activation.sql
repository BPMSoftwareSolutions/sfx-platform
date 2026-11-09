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
