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

-- F03.1: retained step registrations that directly invoke a named capability.
-- Each registration is shown; separate retries/revisions before calculating rates.
DROP TABLE IF EXISTS #steps;
SELECT
    artifact.content_artifact_pk,
    artifact.artifact_kind,
    artifact.registered_date,
    artifact.content_digest,
    body.value AS body
INTO #steps
FROM model.content_artifact AS artifact
JOIN source.content_object AS content ON content.content_digest = artifact.content_digest
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
    COLLATE Latin1_General_100_BIN2_UTF8) AS value) AS body
WHERE artifact.artifact_kind LIKE N'flight-step:%' AND ISJSON(body.value) = 1;

SELECT
    'F03.1' AS query_id,
    step.content_artifact_pk,
    step.artifact_kind,
    step.registered_date,
    'sha256:' + LOWER(CONVERT(varchar(64), step.content_digest, 2)) AS content_digest,
    JSON_VALUE(step.body, '$.capabilityId') AS capability_id,
    JSON_VALUE(step.body, '$.stepId') AS step_id,
    JSON_VALUE(step.body, '$.status') AS status,
    JSON_QUERY(step.body, '$.expect') AS expectation,
    JSON_VALUE(step.body, '$.actual') AS actual,
    step.body
FROM #steps AS step
JOIN @targets AS target ON target.capability_id = JSON_VALUE(step.body, '$.capabilityId')
ORDER BY step.registered_date, step.content_artifact_pk;

-- F03.2: authoring/verification steps that reference a target in input/result text.
-- This is discovery, not an exact dependency join. Inspect paths before attributing a row.
SELECT
    'F03.2' AS query_id,
    target.capability_id AS mentioned_capability,
    step.content_artifact_pk,
    step.artifact_kind,
    step.registered_date,
    'sha256:' + LOWER(CONVERT(varchar(64), step.content_digest, 2)) AS content_digest,
    JSON_VALUE(step.body, '$.capabilityId') AS invoked_capability,
    JSON_VALUE(step.body, '$.stepId') AS step_id,
    JSON_VALUE(step.body, '$.status') AS status,
    JSON_QUERY(step.body, '$.expect') AS expectation,
    JSON_VALUE(step.body, '$.actual') AS actual,
    step.body
FROM #steps AS step
JOIN @targets AS target ON CHARINDEX(target.capability_id, step.body COLLATE Latin1_General_100_BIN2) > 0
WHERE JSON_VALUE(step.body, '$.capabilityId') NOT IN (SELECT capability_id FROM @targets)
ORDER BY target.capability_id, step.registered_date, step.content_artifact_pk;

-- F03.3: estate execution projection. An admission without a return is not proof of no result.
SELECT
    'F03.3' AS query_id,
    fact.execution_fact_pk,
    source.source_id,
    fact.run_id,
    fact.root_execution_id,
    fact.parent_root_execution_id,
    fact.kind,
    fact.capability_id,
    fact.occurred_at,
    fact.recorded_at,
    fact.available_at,
    fact.evidence_ref
FROM model.execution_fact AS fact
JOIN model.execution_source AS source ON source.execution_source_pk = fact.source_pk
JOIN @targets AS target ON target.capability_id = fact.capability_id
ORDER BY fact.capability_id, fact.available_at, fact.execution_fact_pk;

-- F03.4: exact declaration receipts; this is the attributable subset, not F03.2.
SELECT DISTINCT
    'F03.4' AS query_id,
    target.capability_id,
    step.content_artifact_pk,
    step.artifact_kind,
    step.registered_date,
    'sha256:' + LOWER(CONVERT(varchar(64), step.content_digest, 2)) AS content_digest,
    JSON_VALUE(step.body, '$.flightId') AS flight_id,
    JSON_VALUE(step.body, '$.capabilityId') AS invoked_capability,
    JSON_VALUE(step.body, '$.stepId') AS step_id,
    JSON_VALUE(step.body, '$.status') AS step_status,
    JSON_QUERY(step.body, '$.expect') AS expectation,
    JSON_VALUE(step.body, '$.actual') AS actual,
    JSON_VALUE(receipt.value, '$.status') AS declaration_status,
    JSON_VALUE(receipt.value, '$.source_digest') AS source_digest,
    JSON_VALUE(receipt.value, '$.document_digest') AS document_digest
FROM #steps AS step
CROSS APPLY OPENJSON(step.body, '$.result.result[0]') AS receipt
JOIN @targets AS target
    ON target.capability_id = JSON_VALUE(receipt.value, '$.capability_id') COLLATE Latin1_General_100_BIN2
WHERE JSON_VALUE(receipt.value, '$.result_set') = N'capability_from_dsl'
ORDER BY target.capability_id, step.registered_date, step.content_artifact_pk;
DROP TABLE #steps;
