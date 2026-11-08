-- Financial capability authoring inspection, 2026-11-08.
-- Read-only persistent data; table variables/temp tables are session-local.
SET NOCOUNT ON;
IF DB_NAME() <> N'sidefx'
    THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;

DECLARE @estate bigint = 34;
-- This is a retained-state inspection, not a temporal reconstruction of selected definitions.
DECLARE @targets TABLE (capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
INSERT INTO @targets (capability_id)
VALUES
    (N'deliver-financial-report'),
    (N'generate-executive-financial-report'),
    (N'score-financial-performance'),
    (N'normalize-financial-position'),
    (N'read-yahoo-financial-statements'),
    (N'fetch-financial-fundamentals'),
    (N'fetch-finance15-module'),
    (N'read-financial-circuit-fanout'),
    (N'simulate-financial-provider-streams'),
    (N'analyze-financial-position-circuit'),
    (N'analyze-financial-position-modules'),
    (N'analyze-financial-position-simulation'),
    (N'analyze-financial-position');

-- F01.1: every requested identity, selected revision, inquiries and canonical counts.
SELECT
    'F01.1' AS query_id,
    target.capability_id,
    capability.capability_pk,
    namespace.namespace_id,
    capability.feature_pk,
    capability.is_mcp_tooling,
    capability.relevant_inquery_1,
    capability.relevant_inquery_2,
    capability.relevant_inquery_3,
    capability.is_technical_debt,
    capability.technical_debt_reason,
    selected.estate_model_pk,
    selected.capability_version_pk,
    selected.semantic_object_definition_pk,
    'sha256:' + LOWER(CONVERT(varchar(64), version.definition_digest, 2)) AS definition_digest,
    -- These are physical projections; inspect F01.2 authority JSON when they are NULL.
    version.actor AS projected_actor,
    version.intent AS projected_intent,
    version.outcome AS projected_outcome,
    version.experience_promise AS projected_experience_promise,
    (SELECT COUNT(*) FROM model.capability_version AS v
     WHERE v.capability_pk = capability.capability_pk) AS retained_capability_versions,
    (SELECT COUNT(*) FROM model.estate_capability_feature AS f
     WHERE f.estate_model_pk = @estate AND f.capability_version_pk = selected.capability_version_pk)
        AS selected_feature_refs,
    (SELECT COUNT(*) FROM model.capability_scenario AS s
     WHERE s.capability_version_pk = selected.capability_version_pk) AS scenarios,
    (SELECT COUNT(*) FROM model.capability_root_scenario AS r
     WHERE r.capability_version_pk = selected.capability_version_pk) AS declared_roots
FROM @targets AS target
LEFT JOIN model.capability AS capability ON capability.capability_id = target.capability_id
LEFT JOIN model.identity_namespace AS namespace ON namespace.namespace_pk = capability.namespace_pk
LEFT JOIN model.estate_capability AS selected
    ON selected.capability_pk = capability.capability_pk AND selected.estate_model_pk = @estate
LEFT JOIN model.capability_version AS version
    ON version.capability_version_pk = selected.capability_version_pk
ORDER BY target.capability_id;

-- F01.2: selected authority and declaration bytes, with independent byte checks.
SELECT
    'F01.2' AS query_id,
    definition.object_kind,
    definition.namespace_id,
    definition.declared_id,
    definition.semantic_object_definition_pk,
    'sha256:' + LOWER(CONVERT(varchar(64), definition.definition_digest, 2)) AS definition_digest,
    definition.definition_json,
    JSON_VALUE(definition.definition_json, '$.semantics.document_digest') AS document_digest,
    CASE WHEN document.content_object_pk IS NULL THEN 'NO_DOCUMENT_BYTES'
         WHEN HASHBYTES('SHA2_256', document.content_bytes) = document.content_digest THEN 'MATCH'
         ELSE 'MISMATCH' END AS document_byte_check,
    CONVERT(nvarchar(max), CONVERT(varchar(max), document.content_bytes)
        COLLATE Latin1_General_100_BIN2_UTF8) AS document_body
FROM analysis.v_selected_semantic_definition AS definition
JOIN @targets AS target ON target.capability_id = definition.declared_id
LEFT JOIN source.content_object AS document
    ON document.content_digest = TRY_CONVERT(binary(32),
        JSON_VALUE(definition.definition_json, '$.semantics.document_digest'), 2)
WHERE definition.estate_model_pk = @estate
  AND definition.object_kind IN ('CAPABILITY', 'CAPABILITY_DOCUMENT', 'CAPABILITY_WORKFLOW')
ORDER BY definition.declared_id, definition.object_kind;

-- F01.3: estate feature bindings, including bindings to older capability revisions.
-- Only is_selected_capability_revision = 1 counts as a selected feature reference.
SELECT
    'F01.3' AS query_id,
    target.capability_id,
    reference.capability_version_pk AS bound_capability_version_pk,
    selected.capability_version_pk AS selected_capability_version_pk,
    CASE WHEN reference.capability_version_pk = selected.capability_version_pk THEN 1
         ELSE 0 END AS is_selected_capability_revision,
    reference.binding_role,
    feature.feature_id,
    feature.feature_pk,
    version.feature_version_pk,
    version.name,
    version.source_profile,
    version.semantic_object_definition_pk,
    'sha256:' + LOWER(CONVERT(varchar(64), version.definition_digest, 2)) AS definition_digest,
    CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
        COLLATE Latin1_General_100_BIN2_UTF8) AS feature_body
FROM @targets AS target
JOIN model.capability AS capability ON capability.capability_id = target.capability_id
JOIN model.estate_capability AS selected
    ON selected.capability_pk = capability.capability_pk AND selected.estate_model_pk = @estate
JOIN model.estate_capability_feature AS reference
    ON reference.capability_pk = capability.capability_pk AND reference.estate_model_pk = @estate
JOIN model.feature_version AS version ON version.feature_version_pk = reference.feature_version_pk
JOIN model.feature AS feature ON feature.feature_pk = version.feature_pk
JOIN model.semantic_object_definition AS definition
    ON definition.semantic_object_definition_pk = version.semantic_object_definition_pk
JOIN source.content_object AS content ON content.content_object_pk = definition.canonical_content_pk
ORDER BY target.capability_id, version.feature_version_pk;

SELECT
    'F01.4' AS query_id,
    target.capability_id,
    scenario.scenario_id,
    reference.scenario_version_pk,
    CASE WHEN root.scenario_pk IS NULL THEN 0 ELSE 1 END AS is_root
FROM @targets AS target
JOIN model.capability AS capability ON capability.capability_id = target.capability_id
JOIN model.estate_capability AS selected
    ON selected.capability_pk = capability.capability_pk AND selected.estate_model_pk = @estate
JOIN model.capability_scenario AS reference
    ON reference.capability_version_pk = selected.capability_version_pk
JOIN model.scenario AS scenario ON scenario.scenario_pk = reference.scenario_pk
LEFT JOIN model.capability_root_scenario AS root
    ON root.capability_version_pk = selected.capability_version_pk AND root.scenario_pk = scenario.scenario_pk
ORDER BY target.capability_id, scenario.scenario_id;

-- F01.5: canonical scenario definitions, including legacy declarations without a document wrapper.
SELECT
    'F01.5' AS query_id,
    target.capability_id,
    scenario.scenario_id,
    reference.scenario_version_pk,
    version.semantic_object_definition_pk,
    'sha256:' + LOWER(CONVERT(varchar(64), version.definition_digest, 2)) AS definition_digest,
    CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
        COLLATE Latin1_General_100_BIN2_UTF8) AS scenario_body
FROM @targets AS target
JOIN model.capability AS capability ON capability.capability_id = target.capability_id
JOIN model.estate_capability AS selected
    ON selected.capability_pk = capability.capability_pk AND selected.estate_model_pk = @estate
JOIN model.capability_scenario AS reference
    ON reference.capability_version_pk = selected.capability_version_pk
JOIN model.scenario AS scenario ON scenario.scenario_pk = reference.scenario_pk
JOIN model.scenario_version AS version ON version.scenario_version_pk = reference.scenario_version_pk
JOIN model.semantic_object_definition AS definition
    ON definition.semantic_object_definition_pk = version.semantic_object_definition_pk
JOIN source.content_object AS content ON content.content_object_pk = definition.canonical_content_pk
ORDER BY target.capability_id, scenario.scenario_id;

-- F01.6: feature promise and embedded scenario revision against the selected capability.
-- A feature existing is not evidence that its meaning or scenario revision is aligned.
SELECT
    'F01.6' AS query_id,
    target.capability_id,
    version.feature_version_pk,
    JSON_VALUE(body.value, '$.semantics.name') AS feature_name,
    JSON_VALUE(body.value, '$.semantics.description') AS feature_description,
    JSON_VALUE(reference.value, '$.scenarioId') AS feature_scenario_id,
    TRY_CONVERT(bigint, JSON_VALUE(reference.value, '$.scenarioVersionPk')) AS feature_scenario_version_pk,
    membership.scenario_version_pk AS selected_scenario_version_pk,
    CASE WHEN TRY_CONVERT(bigint, JSON_VALUE(reference.value, '$.scenarioVersionPk')) = membership.scenario_version_pk
         THEN 'MATCH' ELSE 'DIFFERENT_OR_UNBOUND' END AS revision_check
FROM @targets AS target
JOIN model.capability AS capability ON capability.capability_id = target.capability_id
JOIN model.estate_capability AS selected
    ON selected.capability_pk = capability.capability_pk AND selected.estate_model_pk = @estate
JOIN model.estate_capability_feature AS binding
    ON binding.capability_pk = capability.capability_pk AND binding.estate_model_pk = @estate
JOIN model.feature_version AS version ON version.feature_version_pk = binding.feature_version_pk
JOIN model.semantic_object_definition AS definition
    ON definition.semantic_object_definition_pk = version.semantic_object_definition_pk
JOIN source.content_object AS content ON content.content_object_pk = definition.canonical_content_pk
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
    COLLATE Latin1_General_100_BIN2_UTF8) AS value) AS body
CROSS APPLY OPENJSON(body.value, '$.semantics.scenarios') AS reference
OUTER APPLY
(
    SELECT member.scenario_version_pk
    FROM model.capability_scenario AS member
    JOIN model.scenario AS scenario ON scenario.scenario_pk = member.scenario_pk
    WHERE member.capability_version_pk = selected.capability_version_pk
      AND scenario.scenario_id = JSON_VALUE(reference.value, '$.scenarioId') COLLATE Latin1_General_100_BIN2
) AS membership
ORDER BY target.capability_id, feature_scenario_id;
