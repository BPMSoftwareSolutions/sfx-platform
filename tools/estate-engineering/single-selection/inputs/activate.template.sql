-- Run after 01 in sidefx. One bounded activation: modules and their consuming graph.
-- Installation comparisons below do not run inside objective requests.
SET NOCOUNT ON; SET XACT_ABORT ON;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @current varchar(64),@document nvarchar(max),@feature nvarchar(max),@source nvarchar(max);
SELECT @current=JSON_VALUE(definition_json,'$.semantics.document_digest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'CAPABILITY_DOCUMENT' AND namespace_id=N'sidefx:capability-documents' AND declared_id=N'request-capability-from-objective-v3';
IF @current='{{WORKFLOW}}' BEGIN SELECT N'ALREADY_APPLIED' status,N'03-readback.sql' next_script; RETURN; END;
IF @current IS NULL OR @current<>'{{BASE}}' THROW 51000,N'SINGLE_SELECTION_WORKFLOW_REVISION_DIFFERS',1;
SELECT @document=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=0x{{WORKFLOW}};
SELECT @feature=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=0x{{FEATURE}};
IF @document IS NULL OR @feature IS NULL THROW 51000,N'SINGLE_SELECTION_RUN_01_FIRST',1;
BEGIN TRY
 BEGIN TRANSACTION;
{{MODULES}}
 EXEC model.declare_capability_document @document=@document;
 DECLARE @routing nvarchar(max)=JSON_QUERY(@document,'$.routing'),@graph nvarchar(max)=JSON_QUERY(@document,'$.executionGraph');
 EXEC model.declare_capability_topology @capability_id=N'request-capability-from-objective-v3',@routing=@routing,@execution_graph=@graph;
 EXEC model.carry_capability_transformations @capability_id=N'request-capability-from-objective-v3',@document=@document;
 EXEC model.declare_capability_feature @capability_id=N'request-capability-from-objective-v3',@feature_text=@feature;
 DECLARE @fv bigint=(SELECT TOP(1) fv.feature_version_pk FROM model.feature_version fv
 JOIN model.capability c ON c.capability_pk=fv.capability_pk
 JOIN model.identity_namespace ns ON ns.namespace_pk=c.namespace_pk AND ns.namespace_id=N'sidefx:capabilities'
 JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=fv.semantic_object_definition_pk
 JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
 WHERE c.capability_id=N'request-capability-from-objective-v3'
 AND JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),'$.semantics.content_digest')='{{FEATURE}}'
 ORDER BY fv.feature_version_pk DESC);
 EXEC model.repoint_capability_feature @capability_id=N'request-capability-from-objective-v3',@feature_version_pk=@fv;
 -- Existing role identities, providers and authority remain; their workflow revision moves forward.
 DECLARE @bindings TABLE(n int IDENTITY(1,1),kind nvarchar(64),ns nvarchar(400),id nvarchar(400),body nvarchar(max));
 INSERT @bindings(kind,ns,id,body)
 SELECT object_kind,namespace_id,declared_id,JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND ((object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers' AND declared_id IN(N'objective-entry-variation',N'objective-argument-variation',N'objective-reply-variation'))
 OR (object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=N'ov3-typed-loop-20261108.1.activation.1'));
 DECLARE @n int=1,@kind nvarchar(64),@ns nvarchar(400),@id nvarchar(400),@body nvarchar(max);
 WHILE @n<=(SELECT COUNT(*) FROM @bindings)
 BEGIN
  SELECT @kind=kind,@ns=ns,@id=id,@body=body FROM @bindings WHERE n=@n;
  SET @body=JSON_MODIFY(@body,'$.workflowRevision',N'sha256:{{WORKFLOW}}');
  IF @kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
  BEGIN
   SET @body=JSON_MODIFY(@body,'$.featureDigest',N'sha256:{{FEATURE}}');
   SET @body=JSON_MODIFY(@body,'$.previousRepairId',JSON_VALUE(@body,'$.repairId'));
   SET @body=JSON_MODIFY(@body,'$.repairId',N'{{ID}}');
   SET @body=JSON_MODIFY(@body,'$.selector.entry',N'One turn selector; deterministic catalogue ordering has no inference call.');
   SET @body=JSON_MODIFY(@body,'$.dispatch',N'Direct selected capability invocation; actual result retention preserves source request. No separate dispatch-intent artifact invocation.');
   SET @body=JSON_MODIFY(@body,'$.stateStorage.durability',N'Existing committed frame payloads and actual result records remain retained. New result records carry the original request; historical dispatch-intent records remain readable.');
   SET @body=JSON_MODIFY(@body,'$.structuredObjective.storage',N'Existing state frame and objective-pursuit turn records; no additional pre-dispatch artifact invocation. Historical intent records remain readable.');
{{PROFILE_MODULES}}
  END;
  EXEC model.declare_semantic_object @object_kind=@kind,@namespace_id=@ns,@declared_id=@id,@semantics_json=@body;
  SET @n+=1;
 END;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0x{{WORKFLOW}},N'Remove duplicate System One invocation and pre-dispatch artifact invocation. Preserve completed work.',
 N'request-capability-from-objective-v3',N'CAPABILITY_DOCUMENT',0x{{WORKFLOW}},N'request-capability-from-objective-v3',N'writer',N'{{ID}}',SYSUTCDATETIME());
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'SINGLE_SELECTION_ACTIVATED_NATIVE_LATENCY_PENDING' status,N'03-readback.sql' next_script;
