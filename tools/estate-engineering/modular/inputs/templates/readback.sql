 DECLARE @conformance nvarchar(max),@checkInput nvarchar(max)=(SELECT @cap capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC analysis.check_capability_feature_conformance @input=@checkInput,@estate_model_pk=@estate,@result=@conformance OUTPUT,@emit=0;
 IF ISNULL(JSON_VALUE(@conformance,'$.status'),N'')<>N'CONFORMANT'
 BEGIN SELECT @conformance feature_readback; THROW 51000,N'LOOP_REPAIR_CANONICAL_READBACK_FAILED',1; END;
 SELECT @installed=JSON_VALUE(d.definition_json,'$.semantics.document_digest')
  FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'CAPABILITY_DOCUMENT'
   AND d.namespace_id=N'sidefx:capability-documents' AND d.declared_id=@cap COLLATE Latin1_General_100_BIN2;
 IF @installed<>@expectedDocument THROW 51000,N'LOOP_REPAIR_DECLARATION_READBACK_MISMATCH',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@compiled,'$.document.scenarios') s CROSS APPLY OPENJSON(s.value,'$.portBindings') p
  OUTER APPLY(SELECT d.definition_json FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'PORT'
   AND d.namespace_id=N'sidefx:capability:request-capability-from-objective-v3' AND d.declared_id=JSON_VALUE(p.value,'$.portId') COLLATE Latin1_General_100_BIN2) live
  WHERE live.definition_json IS NULL OR analysis.objective_loop_canonical_json_v1(JSON_QUERY(live.definition_json,'$.semantics'),0)
    COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(p.value,0) COLLATE Latin1_General_100_BIN2)
  THROW 51000,N'LOOP_REPAIR_PORT_READBACK_MISMATCH',1;
