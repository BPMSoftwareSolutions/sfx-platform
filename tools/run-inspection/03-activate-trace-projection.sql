-- Execute in sidefx after 02. Complete the existing declaration's operation binding.
-- Retains the scenario, operations, original trace writer and all prior evidence.
SET NOCOUNT ON;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @document nvarchar(max),@port nvarchar(max);
SELECT @document=CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
FROM analysis.v_selected_semantic_definition d JOIN source.content_object co
 ON co.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(d.definition_json,'$.semantics.document_digest'),2)
WHERE d.estate_model_pk=@estate AND d.object_kind=N'CAPABILITY_DOCUMENT'
 AND d.namespace_id=N'sidefx:capability-documents' AND d.declared_id=N'append-api-run-trace';
SELECT @port=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
WHERE estate_model_pk=@estate AND object_kind=N'PORT'
 AND namespace_id=N'sidefx:capability:append-api-run-trace' AND declared_id=N'append-api-run-trace-append-prepare';
DECLARE @path nvarchar(400);
SELECT @path=N'$.scenarios['+s.[key]+N'].portBindings['+p.[key]+N']'
FROM OPENJSON(@document,'$.scenarios') s CROSS APPLY OPENJSON(s.value,'$.portBindings') p
WHERE JSON_VALUE(p.value,'$.portId')=N'append-api-run-trace-append-prepare';
SET @document=JSON_MODIFY(@document,@path,JSON_QUERY(@port));
-- The deployed provider authority realizes v2. The kernel image's v1 encoder
-- is pinned and does not read a revised estate dependency program.
SELECT @path=N'$.scenarios['+s.[key]+N'].portBindings['+p.[key]+N'].platformCapabilityId'
FROM OPENJSON(@document,'$.scenarios') s CROSS APPLY OPENJSON(s.value,'$.portBindings') p
WHERE JSON_VALUE(p.value,'$.portId')=N'append-api-run-trace-encode';
SET @document=JSON_MODIFY(@document,@path,N'sfx-api-run-trace-encode-port.v2');
DECLARE @outcome nvarchar(max)=JSON_VALUE(@document,'$.meaning.outcome');
IF CHARINDEX(N'run-ID-only inspection',@outcome)=0
 SET @document=JSON_MODIFY(@document,'$.meaning.outcome',@outcome+N'; the identity database indexes nested capability calls from those same events for run-ID-only inspection');
-- The existing writer reconciles canonical meaning, interface and operation rows.
-- API installation uses the admitted capability-authoring change with this document;
-- direct SQL installation returns the writer's native result sets.
EXEC model.declare_capability_document @document=@document;
SELECT (SELECT N'TRACE_CALL_CHAIN_OPERATION_BOUND' status FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
