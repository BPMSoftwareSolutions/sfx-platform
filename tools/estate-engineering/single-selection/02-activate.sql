-- Run after 01 in sidefx. One bounded activation: modules and their consuming graph.
-- Installation comparisons below do not run inside objective requests.
SET NOCOUNT ON; SET XACT_ABORT ON;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @current varchar(64),@document nvarchar(max),@feature nvarchar(max),@source nvarchar(max);
SELECT @current=JSON_VALUE(definition_json,'$.semantics.document_digest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'CAPABILITY_DOCUMENT' AND namespace_id=N'sidefx:capability-documents' AND declared_id=N'request-capability-from-objective-v3';
IF @current='af42c8eb306cf7aad18f2404b5f0ca918242377064e9e56cf402763adfae7b33' BEGIN SELECT N'ALREADY_APPLIED' status,N'03-readback.sql' next_script; RETURN; END;
IF @current IS NULL OR @current<>'b8f3b868067f9e83bee6cdf7642601c0abe30dbf1de85021da681cbe0744f8a9' THROW 51000,N'SINGLE_SELECTION_WORKFLOW_REVISION_DIFFERS',1;
SELECT @document=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=0xaf42c8eb306cf7aad18f2404b5f0ca918242377064e9e56cf402763adfae7b33;
SELECT @feature=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=0x55d1f3b1a9db11e429ecb62b010cb0894640ce13e040dd601e99b544439e1192;
IF @document IS NULL OR @feature IS NULL THROW 51000,N'SINGLE_SELECTION_RUN_01_FIRST',1;
BEGIN TRY
 BEGIN TRANSACTION;
 SET @source=CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) END;
 IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))=0xf6a575328e19e871bb0cc65652a5cdf7462d6a3ecb3f52026315b1f0756a184e SET @source=NULL;
 ELSE
 BEGIN
  IF @source IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))<>0x235a9001644f1bfa8b72a645e0f7b0a3508a6fee39a9bf8f48caec0ccb47ec31 THROW 51000,N'SINGLE_SELECTION_MODULE_REVISION_DIFFERS',1;
  SET @source=NULL;
  SELECT @source=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x3e6785fdfc292aa02f69eee9172272c766872abf2d8e6fce5297705085908b37;
  IF @source IS NULL THROW 51000,N'SINGLE_SELECTION_RUN_01_FIRST',1;
  SET @source=STUFF(@source,1,6,N'ALTER'); EXEC sys.sp_executesql @source;
 END;
 SET @source=CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')) END;
 IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))=0x976c4b221724704f7fef95d77cca96d2ce61259a8302e6932aecccee9a209f1c SET @source=NULL;
 ELSE
 BEGIN
  IF @source IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))<>0xf0c0f9e00d3ae33c2dd2635953015236cc0db61a93e73de9df77840f7f73f766 THROW 51000,N'SINGLE_SELECTION_MODULE_REVISION_DIFFERS',1;
  SET @source=NULL;
  SELECT @source=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x1fc2ff9db05a575a758e6fb342af3a673a5d2e3e22b00d6f3dc3076ea6ee4cfd;
  IF @source IS NULL THROW 51000,N'SINGLE_SELECTION_RUN_01_FIRST',1;
  SET @source=STUFF(@source,1,6,N'ALTER'); EXEC sys.sp_executesql @source;
 END;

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
 AND JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),'$.semantics.content_digest')='55d1f3b1a9db11e429ecb62b010cb0894640ce13e040dd601e99b544439e1192'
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
  SET @body=JSON_MODIFY(@body,'$.workflowRevision',N'sha256:af42c8eb306cf7aad18f2404b5f0ca918242377064e9e56cf402763adfae7b33');
  IF @kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
  BEGIN
   SET @body=JSON_MODIFY(@body,'$.featureDigest',N'sha256:55d1f3b1a9db11e429ecb62b010cb0894640ce13e040dd601e99b544439e1192');
   SET @body=JSON_MODIFY(@body,'$.previousRepairId',JSON_VALUE(@body,'$.repairId'));
   SET @body=JSON_MODIFY(@body,'$.repairId',N'ov3-single-selection-20261109.1');
   SET @body=JSON_MODIFY(@body,'$.selector.entry',N'One turn selector; deterministic catalogue ordering has no inference call.');
   SET @body=JSON_MODIFY(@body,'$.dispatch',N'Direct selected capability invocation; actual result retention preserves source request. No separate dispatch-intent artifact invocation.');
   SET @body=JSON_MODIFY(@body,'$.stateStorage.durability',N'Existing committed frame payloads and actual result records remain retained. New result records carry the original request; historical dispatch-intent records remain readable.');
   SET @body=JSON_MODIFY(@body,'$.structuredObjective.storage',N'Existing state frame and objective-pursuit turn records; no additional pre-dispatch artifact invocation. Historical intent records remain readable.');
   DECLARE @moduleIndex0 nvarchar(12)=(SELECT TOP(1) [key] FROM OPENJSON(@body,'$.modules') WHERE JSON_VALUE(value,'$.name')=N'analysis.objective_agent_step_typed_v1');
   IF @moduleIndex0 IS NOT NULL
   BEGIN
    DECLARE @modulePath0 nvarchar(100)=N'$.modules['+@moduleIndex0+N'].sourceDigestUtf8';
    SET @body=JSON_MODIFY(@body,@modulePath0,N'sha256:3e6785fdfc292aa02f69eee9172272c766872abf2d8e6fce5297705085908b37');
    SET @modulePath0=N'$.modules['+@moduleIndex0+N'].definitionDigestUtf16le';
    SET @body=JSON_MODIFY(@body,@modulePath0,N'sha256:f6a575328e19e871bb0cc65652a5cdf7462d6a3ecb3f52026315b1f0756a184e');
   END;
   DECLARE @moduleIndex1 nvarchar(12)=(SELECT TOP(1) [key] FROM OPENJSON(@body,'$.modules') WHERE JSON_VALUE(value,'$.name')=N'analysis.objective_tool_selection_v1');
   IF @moduleIndex1 IS NOT NULL
   BEGIN
    DECLARE @modulePath1 nvarchar(100)=N'$.modules['+@moduleIndex1+N'].sourceDigestUtf8';
    SET @body=JSON_MODIFY(@body,@modulePath1,N'sha256:1fc2ff9db05a575a758e6fb342af3a673a5d2e3e22b00d6f3dc3076ea6ee4cfd');
    SET @modulePath1=N'$.modules['+@moduleIndex1+N'].definitionDigestUtf16le';
    SET @body=JSON_MODIFY(@body,@modulePath1,N'sha256:976c4b221724704f7fef95d77cca96d2ce61259a8302e6932aecccee9a209f1c');
   END;
  END;
  EXEC model.declare_semantic_object @object_kind=@kind,@namespace_id=@ns,@declared_id=@id,@semantics_json=@body;
  SET @n+=1;
 END;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0xaf42c8eb306cf7aad18f2404b5f0ca918242377064e9e56cf402763adfae7b33,N'Remove duplicate System One invocation and pre-dispatch artifact invocation. Preserve completed work.',
 N'request-capability-from-objective-v3',N'CAPABILITY_DOCUMENT',0xaf42c8eb306cf7aad18f2404b5f0ca918242377064e9e56cf402763adfae7b33,N'request-capability-from-objective-v3',N'writer',N'ov3-single-selection-20261109.1',SYSUTCDATETIME());
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'SINGLE_SELECTION_ACTIVATED_NATIVE_LATENCY_PENDING' status,N'03-readback.sql' next_script;
