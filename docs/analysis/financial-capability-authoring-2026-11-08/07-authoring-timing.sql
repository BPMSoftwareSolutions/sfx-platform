-- F07: first-retained-original-DSL to declaration-flight join.
-- Stage timing only: earliest retained DSL is not necessarily capability birth or original intent.
SET NOCOUNT ON;
IF DB_NAME() <> N'sidefx' THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;
DROP TABLE IF EXISTS #joined, #flights;
DECLARE @original TABLE
(
    capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,
    source_digest varchar(71) COLLATE Latin1_General_100_BIN2
);
INSERT INTO @original (capability_id, source_digest)
VALUES
    (N'analyze-financial-position',
     'sha256:6588cd3a510b9fee36d40f1a1e8a451484dd2a6d238fd2b655bd761814e32b85'),
    (N'deliver-financial-report',
     'sha256:5cc6209f0a213630cf285b33eeb345723ec6d380e83dc461f56403b02cd9f4cc'),
    (N'fetch-finance15-module',
     'sha256:308f0d01d8d8d0e8fe1c9cffb90c9b9184e35003c352ec81c0331a2c9318873f'),
    (N'fetch-financial-fundamentals',
     'sha256:fe86cf3aa329691b14be094f735ee149f70ca80d321ed74baa473e66d08fb3ac'),
    (N'generate-executive-financial-report',
     'sha256:5021971f5c1ae16e03241536aa4e0fed197b5b8fb7802fb95c54ee4cb42e3df7'),
    (N'normalize-financial-position',
     'sha256:fcec20bb59b2500c168585eaca2973a653466d11b8db4d0501030636a5245dd5'),
    (N'read-financial-circuit-fanout',
     'sha256:5e01120c0318a6eb9b91e4e6585c22ad5785c16495e6f96510e84d5bff608e38'),
    (N'read-yahoo-financial-statements',
     'sha256:72a5949d192fbb7dbfd4796239c1fd3b7fb47d3f029d182bb7664569bc981aa1'),
    (N'score-financial-performance',
     'sha256:594e4d1d4e9c500673ccb39ec60d29724a2d899d41e53448585f3df538247f9a');

-- The compiled receipt must name BOTH the exact capability and its original source digest.
-- No name substring, date proximity or step label is sufficient for this join.
SELECT DISTINCT
    original.capability_id,
    original.source_digest,
    artifact.content_artifact_pk,
    'sha256:' + LOWER(CONVERT(varchar(64), artifact.content_digest, 2)) AS execution_digest,
    JSON_VALUE(body.value, '$.flightId') AS flight_id,
    JSON_VALUE(body.value, '$.promiseId') AS promise_id,
    JSON_VALUE(body.value, '$.status') AS flight_status,
    JSON_VALUE(step.value, '$.stepId') AS declaration_step,
    JSON_VALUE(step.value, '$.status') AS step_status,
    TRY_CONVERT(datetime2(7), JSON_VALUE(body.value, '$.startedAt')) AS started_at,
    TRY_CONVERT(datetime2(7), JSON_VALUE(body.value, '$.endedAt')) AS ended_at
INTO #joined
FROM model.content_artifact AS artifact
JOIN source.content_object AS content ON content.content_digest = artifact.content_digest
CROSS APPLY (SELECT CONVERT(nvarchar(max), CONVERT(varchar(max), content.content_bytes)
    COLLATE Latin1_General_100_BIN2_UTF8) AS value) AS body
CROSS APPLY OPENJSON(body.value, '$.steps') AS step
CROSS APPLY OPENJSON(step.value, '$.result.result[0]') AS receipt
JOIN @original AS original
    ON original.capability_id = JSON_VALUE(receipt.value, '$.capability_id') COLLATE Latin1_General_100_BIN2
   AND original.source_digest = JSON_VALUE(receipt.value, '$.source_digest') COLLATE Latin1_General_100_BIN2
WHERE artifact.artifact_kind LIKE N'flight-execution:%'
  AND JSON_VALUE(receipt.value, '$.result_set') = N'capability_from_dsl'
  AND JSON_VALUE(receipt.value, '$.status') = N'COMPILED';

SELECT
    'F07.1' AS query_id,
    original.capability_id,
    original.source_digest,
    joined.content_artifact_pk,
    joined.execution_digest,
    joined.flight_id,
    joined.promise_id,
    joined.flight_status,
    joined.declaration_step,
    joined.step_status,
    joined.started_at,
    joined.ended_at,
    CASE WHEN joined.flight_id IS NULL THEN 'NO_EXACT_EXECUTION_JOIN' ELSE 'JOINED' END AS coverage
FROM @original AS original
LEFT JOIN #joined AS joined ON joined.capability_id = original.capability_id
ORDER BY original.capability_id, joined.flight_id;

-- One flight can author two capabilities: count the flight once, never once per declaration.
SELECT DISTINCT
    flight_id, execution_digest, promise_id, flight_status, started_at, ended_at,
    CONVERT(decimal(28, 10), DATEDIFF_BIG(NANOSECOND, started_at, ended_at) / 1000000000.0) AS seconds
INTO #flights
FROM #joined;

IF EXISTS (SELECT 1 FROM #flights WHERE seconds IS NULL OR seconds < 0)
    THROW 51000, 'FLIGHT_TIMESTAMPS_INVALID', 1;
IF EXISTS (SELECT flight_id FROM #flights GROUP BY flight_id HAVING COUNT(*) > 1)
    THROW 51000, 'MULTIPLE_EXECUTION_REVISIONS_RECONCILE_BEFORE_AGGREGATING', 1;

SELECT
    'F07.2' AS query_id,
    flight_id, execution_digest, promise_id, flight_status, started_at, ended_at, seconds
FROM #flights
ORDER BY started_at, flight_id;

SELECT DISTINCT
    'F07.3' AS query_id,
    COUNT(*) OVER () AS flights,
    AVG(seconds) OVER () AS mean_seconds,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY seconds) OVER () AS median_seconds,
    PERCENTILE_DISC(0.9) WITHIN GROUP (ORDER BY seconds) OVER () AS p90_seconds,
    PERCENTILE_DISC(0.95) WITHIN GROUP (ORDER BY seconds) OVER () AS p95_seconds,
    MIN(seconds) OVER () AS min_seconds,
    MAX(seconds) OVER () AS max_seconds
FROM #flights;
DROP TABLE #joined, #flights;
