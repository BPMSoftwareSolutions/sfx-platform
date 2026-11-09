-- Q13 Replay of the outcome-contract packet's success rules over retained results.
-- Rules: analysis.objective_outcome_contract_v1 'bind' and 'assess' phases in
-- tools/estate-engineering/outcome-contract/inputs/outcome.sql (snapshot 2026-11-09 08:36,
-- UTF-8 SHA-256 recorded in the README). The procedure is not installed; this query restates
-- its rules set-based and does not call it.
-- Population: every retained objective-pursuit turn record (content digest verified) whose action
-- is CALL and that was not blocked. Each is judged against the CURRENT selected version of its
-- capability, as the packet would judge a new call to that capability today.
-- Database: live sidefx or an estate copy. Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
WITH cap AS (
  SELECT c.capability_id, cv.capability_version_pk
  FROM analysis.v_selected_semantic_definition v
  JOIN model.capability_version cv ON cv.semantic_object_definition_pk = v.semantic_object_definition_pk
  JOIN model.capability c ON c.capability_pk = cv.capability_pk
  WHERE v.estate_model_pk = @estate
),
b AS (
  SELECT cap.capability_id, r.roots, oc.contracts, ct.contract_id, ct.schema_digest, vr.variants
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
  OUTER APPLY (SELECT (SELECT variant_id AS variantId, classification FROM model.outcome_variant
                       WHERE scenario_version_pk = r.scenario_version_pk ORDER BY variant_id FOR JSON PATH) AS variants) vr
),
t AS (
  SELECT a.artifact_kind, a.content_artifact_pk, x.j
  FROM model.content_artifact a
  JOIN source.content_object c ON c.content_digest = a.content_digest
  CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
  WHERE a.artifact_kind LIKE N'objective-pursuit:%#%'
    AND HASHBYTES('SHA2_256', c.content_bytes) = c.content_digest
    AND ISJSON(x.j) = 1 AND JSON_VALUE(x.j, '$.action') = N'CALL' AND JSON_VALUE(x.j, '$.blocked') IS NULL
),
j AS (
  SELECT t.artifact_kind, t.content_artifact_pk,
         JSON_VALUE(t.j, '$.capability') AS capability,
         JSON_VALUE(t.j, '$.disposition') AS disposition,
         JSON_QUERY(t.j, '$.result') AS result,
         b.capability_id AS selected_capability, b.roots, b.contracts, b.contract_id, b.variants,
         sc.schema_text
  FROM t
  LEFT JOIN b ON b.capability_id = JSON_VALUE(t.j, '$.capability') COLLATE Latin1_General_100_BIN2
  OUTER APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), so.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS schema_text
               FROM source.content_object so
               WHERE so.content_digest = b.schema_digest AND HASHBYTES('SHA2_256', so.content_bytes) = so.content_digest) sc
)
SELECT j.artifact_kind, j.content_artifact_pk, j.capability, j.disposition,
       JSON_VALUE(j.result, '$.contractId') AS result_contract_id,
       j.contract_id AS declared_contract_id,
       CASE WHEN j.variants IS NULL THEN 0 ELSE (SELECT COUNT(*) FROM OPENJSON(j.variants)) END AS declared_variants,
       m.matched, m.matched_variant, m.matched_classification, rq.missing_required,
       CASE WHEN j.selected_capability IS NULL THEN 'CAPABILITY_NOT_SELECTED'
            WHEN j.roots <> 1 THEN 'OUTCOME_ROOT_CONTRACT_NOT_UNIQUE'
            WHEN j.contracts <> 1 THEN 'OUTCOME_CONTRACT_NOT_UNIQUE'
            WHEN j.contract_id IS NULL THEN 'OUTCOME_DECLARATION_INCOMPLETE'
            WHEN ISNULL(j.disposition, N'') <> N'terminated' THEN 'CAPABILITY_INVOCATION_NOT_TERMINATED'
            WHEN j.result IS NULL OR ISNULL(JSON_VALUE(j.result, '$.contractId'), N'') <> j.contract_id COLLATE Latin1_General_100_BIN2 THEN 'OUTCOME_CONTRACT_ID_MISMATCH'
            WHEN j.variants IS NULL THEN 'SUCCESS_SINGLE_OUTCOME'
            WHEN j.schema_text IS NULL OR ISJSON(j.schema_text) <> 1 THEN 'OUTCOME_DISCRIMINATOR_SCHEMA_UNAVAILABLE'
            WHEN rq.missing_required > 0 THEN 'OUTCOME_REQUIRED_FIELD_MISSING'
            WHEN m.matched <> 1 THEN 'OUTCOME_VARIANT_NOT_UNIQUE_OR_UNDECLARED'
            WHEN m.matched_classification = 'success' THEN 'SUCCESS_VARIANT'
            ELSE 'CAPABILITY_OUTCOME_NOT_SUCCESS' END AS packet_judgement
FROM j
OUTER APPLY (SELECT COUNT(*) AS missing_required
             FROM OPENJSON(CASE WHEN ISJSON(j.schema_text) = 1 THEN j.schema_text END, '$.required') req
             WHERE NOT EXISTS (SELECT 1 FROM OPENJSON(j.result) r WHERE r.[key] = req.value COLLATE Latin1_General_100_BIN2)) rq
OUTER APPLY (SELECT COUNT(*) AS matched, MAX(x.variant) AS matched_variant, MAX(x.classification) AS matched_classification
             FROM (SELECT DISTINCT JSON_VALUE(v.value, '$.variantId') AS variant, JSON_VALUE(v.value, '$.classification') AS classification, p.[key] AS field
                   FROM OPENJSON(j.variants) v
                   CROSS APPLY OPENJSON(CASE WHEN ISJSON(j.schema_text) = 1 THEN j.schema_text END, '$.properties') p
                   JOIN OPENJSON(j.result) r ON r.[key] = p.[key] COLLATE Latin1_General_100_BIN2
                    AND r.type = 1 AND r.value = JSON_VALUE(v.value, '$.variantId') COLLATE Latin1_General_100_BIN2
                   WHERE JSON_VALUE(p.value, '$.const') = r.value COLLATE Latin1_General_100_BIN2
                      OR EXISTS (SELECT 1 FROM OPENJSON(p.value, '$.enum') e WHERE e.value = r.value COLLATE Latin1_General_100_BIN2)) x) m
ORDER BY j.content_artifact_pk;
