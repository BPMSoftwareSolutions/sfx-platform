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

-- F02.1: all retained DSL source registrations for the named capabilities.
-- Source registrations/revisions are not distinct accepted authoring units.
SELECT
    'F02.1' AS query_id,
    source.capability_id,
    source.capability_dsl_source_pk,
    source.source_kind,
    source.authoring_ref,
    source.recorded_date,
    source.byte_length,
    'sha256:' + LOWER(CONVERT(varchar(64), source.content_digest, 2)) AS content_digest,
    CASE WHEN HASHBYTES('SHA2_256', content.content_bytes) = source.content_digest THEN 'MATCH'
         ELSE 'MISSING_OR_MISMATCH' END AS byte_check,
    CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
        COLLATE Latin1_General_100_BIN2_UTF8) AS dsl_source
FROM model.capability_dsl_source AS source
JOIN @targets AS target ON target.capability_id = source.capability_id COLLATE Latin1_General_100_BIN2
LEFT JOIN source.content_object AS content ON content.content_digest = source.content_digest
ORDER BY source.capability_id, source.recorded_date, source.capability_dsl_source_pk;

-- F02.2: exact capability-linked authoring ledger, without a date filter.
-- Object-only engineering changes are inspected separately through referenced object names.
SELECT
    'F02.2' AS query_id,
    change.engineering_change_pk,
    change.change_id,
    change.capability_id,
    change.change_kind,
    change.mode,
    change.disposition,
    change.changed_at,
    change.recorded_at,
    change.object_name,
    change.note,
    change.flight_id,
    change.step_id,
    change.evidence_kind,
    change.evidence_ref,
    'sha256:' + LOWER(CONVERT(varchar(64), change.source_digest, 2)) AS source_digest,
    'sha256:' + LOWER(CONVERT(varchar(64), change.before_digest, 2)) AS before_digest,
    'sha256:' + LOWER(CONVERT(varchar(64), change.after_digest, 2)) AS after_digest
FROM model.engineering_change AS change
JOIN @targets AS target ON target.capability_id = change.capability_id COLLATE Latin1_General_100_BIN2
ORDER BY change.capability_id, change.changed_at, change.engineering_change_pk;

-- F02.3: retained draft attempts whose body identifies one of the 13 capabilities.
-- Hash-bound artifacts may be duplicated by registration; preserve identity for deduplication.
SELECT
    'F02.3' AS query_id,
    artifact.artifact_id,
    artifact.owner_principal_id,
    artifact.produced_at,
    'sha256:' + LOWER(CONVERT(varchar(64), artifact.content_digest, 2)) AS content_digest,
    JSON_VALUE(body.value, '$.capabilityId') AS capability_id,
    JSON_VALUE(body.value, '$.draftId') AS draft_id,
    JSON_VALUE(body.value, '$.ready') AS ready,
    JSON_VALUE(body.value, '$.modelProvider') AS model_provider,
    JSON_VALUE(body.value, '$.startedAt') AS started_at,
    JSON_VALUE(body.value, '$.recordedAt') AS recorded_at,
    JSON_QUERY(body.value, '$.diagnostics') AS diagnostics
FROM model.artifact AS artifact
JOIN source.content_object AS content ON content.content_digest = artifact.content_digest
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
    COLLATE Latin1_General_100_BIN2_UTF8) AS value) AS body
JOIN @targets AS target
    ON target.capability_id = JSON_VALUE(body.value, '$.capabilityId') COLLATE Latin1_General_100_BIN2
WHERE artifact.artifact_kind = N'capability-draft' AND ISJSON(body.value) = 1
ORDER BY artifact.produced_at, artifact.artifact_id;
