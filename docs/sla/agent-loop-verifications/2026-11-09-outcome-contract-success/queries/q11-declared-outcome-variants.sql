-- Q11 Declared success outcomes: for every selected capability document, each scenario's
-- outcome contract, its "then" (expected outcome) text and its outcome variants by
-- classification (success / failure / other / unclassified).
-- Database: estate copy sidefx-v75-working, or live sidefx (read-only).
-- content_verified = 1 when SHA-256(content_bytes) equals the stored content digest.
-- A document that is not JSON, or has no scenarios array, returns one row with NULL scenario.
-- Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
WITH d AS (
  SELECT v.declared_id AS capability_id,
         v.semantic_object_definition_pk AS definition_pk,
         CASE WHEN HASHBYTES('SHA2_256', c.content_bytes) = c.content_digest THEN 1 ELSE 0 END AS content_verified,
         CONVERT(nvarchar(max), CONVERT(varchar(max), c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS doc
  FROM analysis.v_selected_semantic_definition v
  JOIN source.content_object c
    ON c.content_digest = CONVERT(binary(32), JSON_VALUE(v.definition_json, '$.semantics.document_digest'), 2)
  WHERE v.estate_model_pk = @estate
    AND v.object_kind = N'CAPABILITY_DOCUMENT'
    AND v.namespace_id = N'sidefx:capability-documents'
)
SELECT d.capability_id,
       d.definition_pk,
       d.content_verified,
       ISJSON(d.doc) AS doc_is_json,
       JSON_VALUE(sc.value, '$.scenarioId') AS scenario_id,
       CASE WHEN JSON_VALUE(sc.value, '$.root') = 'true' THEN 1 ELSE 0 END AS is_root,
       CASE WHEN JSON_VALUE(sc.value, '$.terminal') = 'true' THEN 1 ELSE 0 END AS is_terminal,
       JSON_VALUE(sc.value, '$.outcomeContract') AS outcome_contract,
       CASE WHEN LEN(ISNULL(JSON_VALUE(sc.value, '$.then'), N'')) > 0 THEN 1 ELSE 0 END AS has_then,
       v.variant_count, v.success_variants, v.failure_variants, v.other_variants, v.unclassified_variants,
       v.success_variant_ids
FROM d
OUTER APPLY OPENJSON(CASE WHEN ISJSON(d.doc) = 1 THEN d.doc END, '$.scenarios') sc
OUTER APPLY (
  SELECT COUNT(*) AS variant_count,
         SUM(CASE WHEN y.classification = N'success' THEN 1 ELSE 0 END) AS success_variants,
         SUM(CASE WHEN y.classification = N'failure' THEN 1 ELSE 0 END) AS failure_variants,
         SUM(CASE WHEN y.classification NOT IN (N'success', N'failure') THEN 1 ELSE 0 END) AS other_variants,
         SUM(CASE WHEN y.classification IS NULL THEN 1 ELSE 0 END) AS unclassified_variants,
         STRING_AGG(CASE WHEN y.classification = N'success' THEN y.variant_id END, N',') AS success_variant_ids
  FROM OPENJSON(sc.value, '$.variants') x
  CROSS APPLY (SELECT CASE WHEN x.type = 5 THEN JSON_VALUE(x.value, '$.classification') END AS classification,
                      CASE WHEN x.type = 5 THEN JSON_VALUE(x.value, '$.variantId') ELSE x.value END AS variant_id) y
) v
ORDER BY d.capability_id, JSON_VALUE(sc.value, '$.scenarioId');
