-- Read-only, live sidefx. For the nine composition capabilities and the clone: selected version, MCP flag, the
-- installed analysis.objective_outcome_contract_v1 'bind' predicate (one root scenario, one outcome contract,
-- resolvable contract id), the declared variants, and the outcome-schema properties that declare a const or enum
-- (the discriminator 'assess' uses). Expected after RUNBOOK steps 1-3: BINDS for all ten; two variants and a
-- status discriminator for the nine; RETURNED only for the clone, like its source.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
WITH ids(capability_id) AS (SELECT v FROM (VALUES (N'compose-capability-feature'),(N'compose-capability-contracts'),(N'compose-capability-mechanic'),
 (N'compose-capability-proof'),(N'compose-capability-candidate'),(N'decompose-capability'),(N'compose-capability-clone'),(N'compose-capability-scaffold'),
 (N'compose-capability-draft'),(N'csharp-widest-vertical-path-composed')) x(v)),
cap AS (
  SELECT i.capability_id, c.is_mcp_tooling, cv.capability_version_pk
  FROM ids i
  LEFT JOIN model.capability c ON c.capability_id = i.capability_id COLLATE Latin1_General_100_BIN2
  LEFT JOIN (model.capability_version cv
             JOIN analysis.v_selected_semantic_definition v ON v.semantic_object_definition_pk = cv.semantic_object_definition_pk AND v.estate_model_pk = @estate)
         ON cv.capability_pk = c.capability_pk
)
SELECT cap.capability_id, cap.capability_version_pk AS selected_version_pk, cap.is_mcp_tooling,
       r.roots, oc.contracts, ct.contract_id,
       CASE WHEN cap.capability_version_pk IS NULL THEN 'NOT_SELECTED'
            WHEN ISNULL(r.roots, 0) <> 1 THEN 'OUTCOME_ROOT_CONTRACT_NOT_UNIQUE'
            WHEN ISNULL(oc.contracts, 0) <> 1 THEN 'OUTCOME_CONTRACT_NOT_UNIQUE'
            WHEN ct.contract_id IS NULL THEN 'OUTCOME_DECLARATION_INCOMPLETE'
            ELSE 'BINDS' END AS bind_today,
       (SELECT variant_id AS v, classification AS c FROM model.outcome_variant WHERE scenario_version_pk = r.scenario_version_pk ORDER BY variant_id FOR JSON PATH) AS variants,
       (SELECT p.[key] AS property, JSON_VALUE(p.value, '$.const') AS [const], JSON_QUERY(p.value, '$.enum') AS [enum]
        FROM OPENJSON(CASE WHEN ISJSON(sc.schema_text) = 1 THEN sc.schema_text END, '$.properties') p
        WHERE JSON_VALUE(p.value, '$.const') IS NOT NULL OR JSON_QUERY(p.value, '$.enum') IS NOT NULL FOR JSON PATH) AS discriminators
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
ORDER BY cap.capability_id;
