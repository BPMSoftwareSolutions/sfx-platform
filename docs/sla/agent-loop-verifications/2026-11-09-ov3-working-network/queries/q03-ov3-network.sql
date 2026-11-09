-- Q03 The OV3 network as declared: every selected definition that configures
-- request-capability-from-objective-v3, the resolved capability document, and the
-- estate-wide default model selection.
-- Database: estate copy. Primary: sidefx-v75-working. Contrast: sidefx-v76-broken.
-- content_verified = 1 when SHA-256(content_bytes) equals the stored content digest.
-- Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);

SELECT 'definition' AS row_kind,
       v.object_kind,
       v.namespace_id,
       v.declared_id,
       v.semantic_object_definition_pk AS definition_pk,
       LOWER(CONVERT(varchar(64), v.definition_digest, 2)) AS definition_digest,
       CAST(NULL AS int) AS content_verified,
       v.definition_json AS body
FROM analysis.v_selected_semantic_definition v
WHERE v.estate_model_pk = @estate
  AND (v.namespace_id = N'sidefx:capability:request-capability-from-objective-v3'
       OR (v.declared_id = N'request-capability-from-objective-v3'
           AND v.namespace_id IN (N'sidefx:capabilities', N'sidefx:capability-documents', N'sidefx:features'))
       OR (v.object_kind = N'MODEL_SELECTION' AND v.namespace_id = N'sidefx:model-providers'))

UNION ALL

SELECT 'document' AS row_kind,
       N'CAPABILITY_DOCUMENT_CONTENT',
       N'source.content_object',
       JSON_VALUE(v.definition_json, '$.semantics.document_digest'),
       c.content_object_pk,
       LOWER(CONVERT(varchar(64), c.content_digest, 2)),
       CASE WHEN HASHBYTES('SHA2_256', c.content_bytes) = c.content_digest THEN 1 ELSE 0 END,
       CONVERT(nvarchar(max), CONVERT(varchar(max), c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
FROM analysis.v_selected_semantic_definition v
JOIN source.content_object c
  ON c.content_digest = CONVERT(binary(32), JSON_VALUE(v.definition_json, '$.semantics.document_digest'), 2)
WHERE v.estate_model_pk = @estate
  AND v.object_kind = N'CAPABILITY_DOCUMENT'
  AND v.namespace_id = N'sidefx:capability-documents'
  AND v.declared_id = N'request-capability-from-objective-v3'
ORDER BY row_kind, object_kind, declared_id;
