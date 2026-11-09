-- Independent owner inspection in sidefx. Does not admit an objective request.
SET NOCOUNT ON;
DECLARE @e bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@doc nvarchar(max);
SELECT @doc=CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM analysis.v_selected_semantic_definition d JOIN source.content_object c
 ON c.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(d.definition_json,'$.semantics.document_digest'),2)
 WHERE d.estate_model_pk=@e AND d.object_kind=N'CAPABILITY_DOCUMENT' AND d.namespace_id=N'sidefx:capability-documents' AND d.declared_id=N'request-capability-from-objective-v3';
SELECT CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@doc COLLATE Latin1_General_100_BIN2_UTF8)))=0x{{WORKFLOW}}
 THEN N'WORKFLOW_MATCH_NATIVE_LATENCY_PENDING' ELSE N'WORKFLOW_DIFFERS' END status,
 JSON_VALUE(@doc,'$.feature.digest') feature_digest;
SELECT JSON_VALUE(s.value,'$.scenarioId') scenario,TRY_CONVERT(int,o.[key])+1 operation_order,JSON_VALUE(o.value,'$.operationId') operation,
 JSON_VALUE(p.definition_json,'$.semantics.platformCapabilityId') platform_capability,JSON_QUERY(p.definition_json,'$.semantics.configuration') configuration
 FROM OPENJSON(@doc,'$.scenarios') s CROSS APPLY OPENJSON(s.value,'$.operations') o
 LEFT JOIN analysis.v_selected_semantic_definition p ON p.estate_model_pk=@e AND p.object_kind=N'PORT'
 AND p.namespace_id=N'sidefx:capability:request-capability-from-objective-v3'
 AND p.declared_id=JSON_VALUE(o.value,'$.portId') COLLATE Latin1_General_100_BIN2
 WHERE JSON_VALUE(s.value,'$.scenarioId') IN(N'request-capability-from-objective-v3',N'request-capability-from-objective-v3-turn')
 ORDER BY TRY_CONVERT(int,s.[key]),TRY_CONVERT(int,o.[key]);
{{MODULES}}
DECLARE @check nvarchar(max);
EXEC analysis.check_capability_feature_conformance @input=N'{"capabilityId":"request-capability-from-objective-v3"}',@estate_model_pk=@e,@result=@check OUTPUT,@emit=0;
SELECT @check feature_conformance;
