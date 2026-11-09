-- Q09 Shape of every declared contract schema in the estate: whether it is open
-- (additionalProperties not false), how many properties and required fields it declares.
-- The analyzer joins this to the contract ids actually observed at OV3 boundaries in the traces.
-- Database: estate copy sidefx-v75-working. Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
SELECT v.declared_id AS contract_id,
       v.namespace_id,
       DATALENGTH(c.content_bytes) AS schema_bytes,
       CASE WHEN ISJSON(s.t) = 1 THEN 1 ELSE 0 END AS schema_is_json,
       JSON_VALUE(s.t, '$.additionalProperties') AS additional_properties,
       (SELECT COUNT(*) FROM OPENJSON(CASE WHEN ISJSON(s.t) = 1 THEN s.t END, '$.properties')) AS declared_properties,
       (SELECT COUNT(*) FROM OPENJSON(CASE WHEN ISJSON(s.t) = 1 THEN s.t END, '$.required')) AS required_properties
FROM analysis.v_selected_semantic_definition v
LEFT JOIN source.content_object c
  ON c.content_digest = TRY_CONVERT(binary(32), JSON_VALUE(v.definition_json, '$.semantics.schema_digest'), 2)
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) s(t)
WHERE v.estate_model_pk = @estate AND v.object_kind = N'CONTRACT'
ORDER BY v.declared_id, v.namespace_id;
