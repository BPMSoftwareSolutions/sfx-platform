DECLARE @input nvarchar(max)=(SELECT estate_model_pk AS model,'request-capability-from-objective-v3' AS capabilityId,
 JSON_QUERY('["request-capability-from-objective-v3/scenario/request-capability-from-objective-v3-finish","request-capability-from-objective-v3/scenario/request-capability-from-objective-v3-turn"]') AS addresses
 FROM source.current_model WHERE singleton_id=1 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
DECLARE @answers TABLE(n int IDENTITY,value nvarchar(max))
INSERT @answers EXEC analysis.read_circuit_projection @input,'drawing'
INSERT @answers EXEC analysis.read_circuit_projection @input,'details'
INSERT @answers EXEC analysis.read_circuit_projection @input,'drawing'
SELECT n,JSON_VALUE(value,'$.status') AS status,JSON_VALUE(value,'$.stamp') AS stamp,
 LEN(value) AS characters,JSON_VALUE(value,'$.details.readAt') AS details_at,
 (SELECT COUNT(*) FROM OPENJSON(value,'$.scenarios')) AS scenarios
FROM @answers ORDER BY n
