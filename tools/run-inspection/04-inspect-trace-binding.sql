-- Read-only. Execute in the estate database to compare selected data with executable bindings.
SET NOCOUNT ON;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
SELECT (SELECT @estate estateModelPk,
 JSON_QUERY((SELECT object_kind,namespace_id,declared_id,semantic_object_definition_pk,
  LOWER(CONVERT(varchar(64),definition_digest,2)) definition_digest,JSON_QUERY(definition_json) definition
  FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
  AND ((declared_id=N'append-api-run-trace' AND object_kind IN(N'CAPABILITY',N'CAPABILITY_DOCUMENT'))
   OR (namespace_id=N'sidefx:capability:append-api-run-trace' AND object_kind=N'PORT')
   OR (namespace_id=N'sidefx:dependencies' AND declared_id=N'sfx-api-run-trace' AND object_kind=N'DEPENDENCY'))
  FOR JSON PATH)) selected,
 JSON_QUERY((SELECT op.operation_id,i.port_version_pk,pv.semantic_object_definition_pk,
  LOWER(CONVERT(varchar(64),pv.definition_digest,2)) definition_digest,
  JSON_QUERY(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) definition
  FROM model.operation_port_invocation i JOIN model.execution_operation op ON op.execution_operation_pk=i.execution_operation_pk
  JOIN model.port_version pv ON pv.port_version_pk=i.port_version_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=pv.semantic_object_definition_pk
  JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
  WHERE op.operation_id LIKE N'append-api-run-trace.%' FOR JSON PATH)) operations,
 OBJECT_DEFINITION(OBJECT_ID(N'model.select_definition_generation')) selectionWriter
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
