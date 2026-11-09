 DECLARE @roles TABLE(id nvarchar(400) COLLATE Latin1_General_100_BIN2);
 INSERT @roles VALUES(N'objective-argument-variation'),(N'objective-reply-variation');
 DECLARE @role nvarchar(400),@roleSem nvarchar(max),@priorRole nvarchar(max);
 WHILE EXISTS(SELECT 1 FROM @roles)
 BEGIN
  SELECT TOP(1) @role=id FROM @roles ORDER BY id;
  SET @roleSem=(SELECT N'deepseek/deepseek-flash' modelProviderId,@cap workflowId,N'sha256:'+@expectedDocument workflowRevision,
    @role roleId,CAST(0 AS bit) controlAuthority,N'Bounded variation only; System One selects actions and deterministic estate contracts admit effects.' responsibility
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  SET @priorRole=NULL;
  SELECT @priorRole=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
   WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers' AND declared_id=@role COLLATE Latin1_General_100_BIN2;
  IF @priorRole IS NOT NULL AND (ISNULL(JSON_VALUE(@priorRole,'$.modelProviderId'),N'')<>N'deepseek/deepseek-flash'
    OR ISNULL(JSON_VALUE(@priorRole,'$.workflowId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@priorRole,'$.workflowRevision'),N'')<>N'sha256:'+@expectedDocument
    OR ISNULL(JSON_VALUE(@priorRole,'$.roleId'),N'')<>@role COLLATE Latin1_General_100_BIN2
    OR ISNULL(JSON_VALUE(@priorRole,'$.controlAuthority'),N'')<>N'false')
   THROW 51000,N'LOOP_REPAIR_VARIATION_ROLE_REVISION_DIFFERS_PRESERVE_CURRENT_WORK',1;
  IF @priorRole IS NULL EXEC model.declare_semantic_object @object_kind=N'MODEL_SELECTION',@namespace_id=N'sidefx:model-providers',@declared_id=@role,@semantics_json=@roleSem;
  DELETE @roles WHERE id=@role COLLATE Latin1_General_100_BIN2;
 END;
