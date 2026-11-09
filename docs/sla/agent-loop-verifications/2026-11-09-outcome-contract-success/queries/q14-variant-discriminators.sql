-- Q14 For each selected capability with outcome_variant rows: its declared variant ids and
-- classifications, and the outcome schema's properties that carry a const or enum.
-- Explains Q13's OUTCOME_VARIANT_NOT_UNIQUE_OR_UNDECLARED judgements: the packet's assess
-- phase matches a result property value to a variant id only through such a const/enum.
-- Database: live sidefx or an estate copy. Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
WITH cap AS (
  SELECT c.capability_id, cv.capability_version_pk
  FROM analysis.v_selected_semantic_definition v
  JOIN model.capability_version cv ON cv.semantic_object_definition_pk = v.semantic_object_definition_pk
  JOIN model.capability c ON c.capability_pk = cv.capability_pk
  WHERE v.estate_model_pk = @estate
)
SELECT cap.capability_id, r.roots, oc.contracts, ct.contract_id,
       (SELECT variant_id AS variantId, classification FROM model.outcome_variant
        WHERE scenario_version_pk = r.scenario_version_pk ORDER BY variant_id FOR JSON PATH) AS variants,
       (SELECT p.[key] AS property, JSON_VALUE(p.value, '$.const') AS [const], JSON_QUERY(p.value, '$.enum') AS [enum]
        FROM OPENJSON(CASE WHEN ISJSON(sc.schema_text) = 1 THEN sc.schema_text END, '$.properties') p
        WHERE JSON_VALUE(p.value, '$.const') IS NOT NULL OR JSON_QUERY(p.value, '$.enum') IS NOT NULL
        FOR JSON PATH) AS discriminator_candidates,
       CASE WHEN sc.schema_text IS NULL THEN 0 ELSE 1 END AS schema_resolved
FROM cap
OUTER APPLY (SELECT COUNT(*) AS roots, MAX(cs.scenario_version_pk) AS scenario_version_pk
             FROM model.capability_root_scenario rs
             JOIN model.capability_scenario cs ON cs.capability_version_pk = rs.capability_version_pk AND cs.scenario_pk = rs.scenario_pk
             WHERE rs.capability_version_pk = cap.capability_version_pk) r
OUTER APPLY (SELECT COUNT(*) AS contracts, MAX(contract_version_pk) AS contract_version_pk
             FROM model.scenario_outcome_contract WHERE scenario_version_pk = r.scenario_version_pk) oc
OUTER APPLY (SELECT c.contract_id, TRY_CONVERT(binary(32), JSON_VALUE(dj.j, '$.semantics.schema_digest'), 2) AS schema_digest
             FROM model.contract_version cv
             JOIN model.contract c ON c.contract_pk = cv.contract_pk
             JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = cv.semantic_object_definition_pk
             JOIN source.content_object co ON co.content_object_pk = d.canonical_content_pk
             CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) dj(j)
             WHERE cv.contract_version_pk = oc.contract_version_pk AND HASHBYTES('SHA2_256', co.content_bytes) = co.content_digest) ct
OUTER APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), so.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS schema_text
             FROM source.content_object so
             WHERE so.content_digest = ct.schema_digest AND HASHBYTES('SHA2_256', so.content_bytes) = so.content_digest) sc
WHERE EXISTS (SELECT 1 FROM model.outcome_variant o WHERE o.scenario_version_pk = r.scenario_version_pk)
ORDER BY cap.capability_id;
