-- Financial capability authoring inspection, 2026-11-08.
-- Read-only persistent data; table variables/temp tables are session-local.
SET NOCOUNT ON;
IF DB_NAME() <> N'sfx-identity'
    THROW 51000, 'INSPECTION_REQUIRES_IDENTITY', 1;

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

-- F04.1: host-admitted runs and retained outputs, all principals, exact capability identities.
-- These are operational durations, not capability authoring durations.
SELECT
    'F04.1' AS query_id,
    run.run_id,
    run.capability_id,
    run.principal_id,
    run.namespace_id,
    run.admitted_at,
    run.flight_recording_id,
    completion.completed_at,
    completion.trace_complete,
    completion.latest_cursor,
    JSON_VALUE(completion.run_json, '$.state') AS state,
    JSON_VALUE(completion.output_json, '$.contractId') AS result_contract,
    JSON_VALUE(completion.output_json, '$.status') AS result_status,
    'sha256:' + LOWER(CONVERT(varchar(64), completion.material_digest, 2)) AS material_digest,
    completion.run_json,
    completion.output_json
FROM evidence.run AS run
JOIN @targets AS target ON run.capability_id = target.capability_id COLLATE DATABASE_DEFAULT
LEFT JOIN evidence.run_completion AS completion ON completion.run_id = run.run_id
ORDER BY run.capability_id, run.admitted_at, run.run_id;
