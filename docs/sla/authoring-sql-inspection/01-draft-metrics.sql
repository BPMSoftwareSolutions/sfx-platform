/*
    Q01 — Retained draft metrics
    Database: sidefx
    Baseline: AUT-SLI-2026-11-08-01

    Run this entire script. It reads persistent data and uses temporary tables only.
    The cohort is pinned to 40 exact draft digests; do not substitute latest revisions.

    Results
      Q01.1   Source integrity             40 verified draft bodies
      Q01.2   Attempt summary              40 attempts, 16 ready, 24 not ready
      Q01.3   Median and percentiles       Median midpoint; nearest-rank p90/p95
      Q01.4   Capability summary           18 capability groups
      Q01.5   Diagnostic counts            Distinct attempts per code; codes overlap
      Q01.6   Individual timings          40 attempts, ordered by start time
      Q01.7   Complete statistics          All, ready/notReady, and each capability
      Q01.8   Diagnostics by capability   Distinct capability/code pairs
      Q01.9   Cohort coverage              Date range, names, and ready fraction
      Q01.10  Original draft documents     Full UTF-8 bodies for field inspection

    Durations are seconds at 100 ns precision. A ready draft is not feature acceptance.
*/

SET NOCOUNT ON;

IF DB_NAME() <> N'sidefx'
BEGIN
    THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;
END;

DROP TABLE IF EXISTS #timed, #draft, #source, #cohort;

-- 1. Pin the historical inputs. This BEGIN/END block can be folded in the editor.
CREATE TABLE #cohort
(
    draft_id      nvarchar(64)  COLLATE Latin1_General_100_BIN2 PRIMARY KEY,
    digest        binary(32),
    capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2
);

BEGIN
    INSERT INTO #cohort (draft_id, digest, capability_id)
    VALUES
    (
        N'56924a73-2b85-4476-b33a-589b910460c6',
        0x0a239a3ed6e714a8c38ea6ef49a47b36f647aec701aa2dcb7c17d8c9e98a24c2,
        N'count-owned-artifacts-by-kind'
    ),
    (
        N'af6f313b-d43f-4f6a-8770-12b53e45bf8d',
        0xab80209a728442c6934b3d8b98d6def0f1b806c60529f77ed907408dc8fbb843,
        N'draft-object-revision-from-spec'
    ),
    (
        N'8ef01851-1485-480e-b6f3-3426139e9afa',
        0x638ee244c0ba3b7d753475a3699bf8fcc6cc977a25946ede2de2fe5dfa07b825,
        N'draft-object-revision-from-spec'
    ),
    (
        N'1d4ade19-030d-4a53-970a-8beea21aa1dc',
        0x91db2eefc33b395529b6849b9f0467b4655818789c8852e664fe35b55e6fa4ce,
        N'draft-object-revision-from-spec'
    ),
    (
        N'ad94c3f3-2290-49d6-b7c8-fe979cc989a5',
        0xd3531151b673a7087318d0facf4836eb4c19c10fb8b0ef37d708eeb9aa5e2227,
        N'read-run-model-attempts'
    ),
    (
        N'bee2df13-659b-495a-996c-111c0374d2a9',
        0x712f5b3000ca404b00036a6c3fccacdc27a5fd6ac0c58eaf60f4536f7038e24a,
        N'read-run-model-attempts'
    ),
    (
        N'b06a0f9b-37dc-4a84-a370-00531f4fda18',
        0xc9c4372e8af42d4727da4db65fe8425d5c264b1492a77d8d6264196c1a04dea8,
        N'csharp-missing-positive-integer'
    ),
    (
        N'e0f4f41e-0cab-45ac-8f76-5ce0c5b56d68',
        0xf9f36f2ec19a9a04637287258a08b46196fece49ef42d2201d295441abadda4b,
        N'csharp-missing-positive-integer'
    ),
    (
        N'96c84b1e-050a-493a-8590-b75f65d53482',
        0x891f4fd52be2d3fbb9af1e79d28bb46b69d969e0c4f97c4185d5140cd945c3fa,
        N'csharp-widest-vertical-path'
    ),
    (
        N'7d836557-7ec6-4de5-ac22-779178765ef0',
        0x692122e3cdba268d6e90c3c48daec96f759ab1b8cb3ec3bce82e2d34047390f9,
        N'csharp-widest-vertical-path'
    ),
    (
        N'd39be3e0-7357-4917-98ea-935f225cdf28',
        0x858e58493533cc32501d5358007c0967a229d5821d8c0665630ab84325a33346,
        N'csharp-maximum-adjacent-gap'
    ),
    (
        N'1af68e98-1a9c-446d-ad83-709ea03d6dc4',
        0x5f3c5abcc5c74f0962a2faab35438fe887b66a35c8fd23f17bac5eb1ab9a32ca,
        N'render-scenario-topology-page'
    ),
    (
        N'ad2a0549-8787-4c5b-9d34-d110151e4836',
        0x81f538448d9a66b302597834ed735ac8dedc714d2b42c9768327ef7fcf6abb5f,
        N'render-scenario-topology-page'
    ),
    (
        N'e63a118e-5492-4963-ba88-21821d7d5eb3',
        0x65778854f90cd1d8f4a5c506eeb9ba5eb5d23adca4786c37e5c025738ea6b689,
        N'capability-registry-publish'
    ),
    (
        N'd8a3b0b6-b16d-4e13-99cf-2f6cc22fae54',
        0x85061eeae6adad1e1932c125786cc9907a29e5c21ac510defaa75711f564ad57,
        N'finalize-owned-artifact-parts'
    ),
    (
        N'8dfda492-96d7-4c18-878e-858c87658075',
        0xfb174613c0310c290f885d6a59b5a44ed758112e11e2eed917eef2649130ff94,
        N'select-retained-evidence-with-system-one'
    ),
    (
        N'b5a94896-2024-4cf1-9461-10682a79c026',
        0xaf55950f1d241b9c6e0abbafbe9ba0c6c5b58028b255a7d9d8dbf4efa5314f6c,
        N'read-retained-evidence-passages'
    ),
    (
        N'78907919-9bc9-4f2a-9e09-fc0f3d356796',
        0xb9a7976dd13a7057b52c040fa268c4fa2677d9eca23f2193b974a750d47170ed,
        N'read-retained-evidence-passages'
    ),
    (
        N'cba8a922-4847-4a57-9aaf-b34be3e18133',
        0xfbd85a5fd7056a610e778f9e36c1853257b367f4e927653e54488b267569f01e,
        N'read-retained-evidence-passages'
    ),
    (
        N'bf6efd16-a895-42f2-8a2a-3061bd949e19',
        0xa0a2c9603a919fba0dc03e2e00b42b9b548095f2e4dbc692c414a8b3c5338265,
        N'read-retained-evidence-passages'
    ),
    (
        N'9aca71db-f3b8-407b-8f84-7a53ecf9ef00',
        0x430738b5ddb17884e859044dc970668443db24f6950087bbe86dca65f836d07b,
        N'read-retained-evidence-passages'
    ),
    (
        N'67fd65cd-0e2f-4a19-bf51-2b00758e8729',
        0x05b0f3eb4aff83105d52f68b28615203ffdda26fbb0f2659ab53baf20a34bbb2,
        N'read-retained-evidence-passages'
    ),
    (
        N'cff1d3bb-12ba-4501-ae48-b47c546db235',
        0x837459bd9281adc75d5d9be1cb4f38477c877286a3a47fc42a6246be7891ae4c,
        N'read-retained-evidence-passages'
    ),
    (
        N'7716ab09-8c45-4db8-acb0-8f800ef47a64',
        0xd330f6bd14c8ae998b1aeccf5fd725b0abb5a619b27fc22921882923af9b2307,
        N'resolve-fulfillment-workflow-route'
    ),
    (
        N'ed78bb69-aabf-4951-965e-2eb5ee73202c',
        0xd50ffde4c79a3e05d9a5e623e42b4a49c837c3bf4ff87b04ffa32eeace75ff19,
        N'resolve-fulfillment-workflow-route'
    ),
    (
        N'f85c8b18-4810-46bc-8dc4-3c55b4516ccc',
        0xcd21fab771760ca75975051a0b5494f6e3ed628e9032ce5f3ad4ff5c59226976,
        N'deliver-generated-html-to-private-content'
    ),
    (
        N'b0dc7a98-0eca-44b3-a480-57adeec6ec1d',
        0x49a16420da14d3fbfcfbfabaf3bd2bc4ee210b254dd5e246800fc132305dc46c,
        N'deliver-generated-html-to-private-content'
    ),
    (
        N'd1804a19-e110-4937-9a01-faf11d5f7269',
        0x6f3d3925aa7a38c540bac45bea0a83470a4eaf6b3ad7d7ed32cedbfee0432c22,
        N'verify-hosted-execution-receipt'
    ),
    (
        N'e711e93f-1722-476f-98f8-aba9f5d8a5cb',
        0x884e8fc8900fdca2578aac703c54bec0ffc02a15a41d9e08daca3deb5f74c2bb,
        N'verify-hosted-execution-receipt'
    ),
    (
        N'f8c67fc1-b59d-4781-b451-db2c3e42a9e2',
        0x0da66dab14a186c60af0631b606e690ca9b8198a10c7619c7d9299165b310878,
        N'publication-lifecycle'
    ),
    (
        N'3abb2b7b-aaf7-4392-aef4-0a93a05b2a25',
        0x92b8dd9b34bacf78e6c394b921215fe9efb7583883f3b187a058342562e9fba7,
        N'publication-lifecycle'
    ),
    (
        N'16a3a2c8-f49d-4b2c-b011-343baa38b58f',
        0xadc8acaf5a233143ac2ce45fd8ced6e5c857adfa8935e780825bdf85a2846bb5,
        N'verify-publication-delivery'
    ),
    (
        N'514f32c9-a7a4-4719-8148-c15a333e3111',
        0x45f92fb057c40f37b34327f50c2df423796e8258f9f051c5fe2efd052d909b19,
        N'publication-lifecycle'
    ),
    (
        N'a730daf2-3f3f-4408-b1ce-ac7c3925a78d',
        0x2042955b3c568ebc54a7bd2ebc5bd55348eda59d7eab66e443b078f496c1b555,
        N'content-delivery-boundary'
    ),
    (
        N'38b557b7-366b-4edf-8dc9-9c147394ff6f',
        0x7fcc42cc1b2e72f15344c9b74872079c4906d215a927d4589e6b2ad85a8471ac,
        N'publication-lifecycle'
    ),
    (
        N'c0ded915-9c3e-470f-9249-6794dd2b2dcf',
        0xf43933004d02c0122de9fd0dafa2cd8236398bd90a631090c4db54923abc32b7,
        N'publication-lifecycle'
    ),
    (
        N'4b79803c-4dfb-44a6-9581-b61968ad1d5c',
        0x82869ef5d8938ce5e197a5a09293cb534e47138796fee9c8a87078530bddf388,
        N'advance-canonical-engineering-workflow'
    ),
    (
        N'7762d480-0374-4698-9c05-20e4a4ece7a8',
        0x1e7c0e4e438226ddfbbc8493dddbabd6dd778148418d48e2c088a714ecdb6c55,
        N'advance-canonical-engineering-workflow'
    ),
    (
        N'd55a5617-e661-40ec-a861-fbaee185e82b',
        0x62c92794bbbe06162fa9f9ecc4513001a28b7215df17b1d2cae1c0e687a2ea23,
        N'advance-canonical-engineering-workflow'
    ),
    (
        N'e58d6f1b-07d5-49ca-b797-ff0c2cc8a6fb',
        0x10487bee82dedb6262e56f8f77606a723c5fe25b8e6b191a18b702b104fa1ab9,
        N'advance-canonical-engineering-workflow'
    );
END;

-- 2. Recover and verify the exact source bytes before calculating any metrics.
SELECT
    cohort.draft_id,
    cohort.digest,
    cohort.capability_id,
    content.content_object_pk,
    CASE
        WHEN HASHBYTES('SHA2_256', content.content_bytes) = cohort.digest THEN 1
        ELSE 0
    END AS digest_matches,
    CONVERT(
        nvarchar(max),
        CONVERT(varchar(max), content.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8
    ) AS body
INTO #source
FROM #cohort AS cohort
LEFT JOIN source.content_object AS content
    ON content.content_digest = cohort.digest;

-- Q01.1 — Source integrity. Expected: 40 rows, each with digest_matches = 1.
SELECT
    'Q01.1' AS query_id,
    draft_id,
    capability_id,
    content_object_pk,
    digest_matches
FROM #source
ORDER BY capability_id, draft_id;

IF (SELECT COUNT(*) FROM #source) <> 40
   OR EXISTS
   (
       SELECT 1
       FROM #source
       WHERE content_object_pk IS NULL
          OR digest_matches <> 1
          OR ISJSON(body) <> 1
   )
BEGIN
    THROW 51000, 'INSPECTION_SOURCE_COVERAGE_OR_DIGEST_FAILURE', 1;
END;

-- 3. Extract identity and timestamps; reject mismatched or incomplete observations.
SELECT
    retained.draft_id,
    retained.digest,
    retained.capability_id,
    retained.body,
    JSON_VALUE(retained.body, '$.draftId') AS actual_draft_id,
    JSON_VALUE(retained.body, '$.capabilityId') AS actual_capability_id,
    JSON_VALUE(retained.body, '$.ready') AS ready,
    JSON_VALUE(retained.body, '$.modelProvider') AS model_provider,
    TRY_CONVERT(datetimeoffset(7), JSON_VALUE(retained.body, '$.startedAt')) AS started_at,
    TRY_CONVERT(datetimeoffset(7), JSON_VALUE(retained.body, '$.recordedAt')) AS recorded_at
INTO #draft
FROM #source AS retained;

IF EXISTS
(
    SELECT 1
    FROM #draft
    WHERE actual_draft_id COLLATE Latin1_General_100_BIN2 <> draft_id
       OR actual_capability_id COLLATE Latin1_General_100_BIN2 <> capability_id
       OR actual_draft_id IS NULL
       OR actual_capability_id IS NULL
       OR started_at IS NULL
       OR recorded_at IS NULL
       OR recorded_at < started_at
)
BEGIN
    THROW 51000, 'INSPECTION_IDENTITY_OR_TIMESTAMP_FAILURE', 1;
END;

SELECT
    draft_id,
    digest,
    capability_id,
    body,
    ready,
    model_provider,
    started_at,
    recorded_at,
    CONVERT(
        decimal(28, 10),
        DATEDIFF_BIG(NANOSECOND, started_at, recorded_at) / 1000000000.0
    ) AS seconds
INTO #timed
FROM #draft;

-- Q01.2 — Attempt summary.
-- Expected: 40 attempts; 16 ready; 24 not ready; mean 61.7438462175 seconds.
-- Minimum: 23.2790173 seconds. Maximum: 265.7760007 seconds.
SELECT
    'Q01.2' AS query_id,
    COUNT(*) AS attempts,
    SUM(CASE WHEN ready = 'true' THEN 1 ELSE 0 END) AS ready_count,
    SUM(CASE WHEN ready = 'false' THEN 1 ELSE 0 END) AS not_ready_count,
    AVG(seconds) AS mean_seconds,
    MIN(seconds) AS minimum_seconds,
    MAX(seconds) AS maximum_seconds
FROM #timed;

-- Q01.3 — Median and nearest-rank percentiles, in seconds.
-- Expected: median 37.4453452; p90 120.3617638; p95 226.9134348.
SELECT DISTINCT
    'Q01.3' AS query_id,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY seconds) OVER () AS median_seconds,
    PERCENTILE_DISC(0.9) WITHIN GROUP (ORDER BY seconds) OVER () AS nearest_rank_p90_seconds,
    PERCENTILE_DISC(0.95) WITHIN GROUP (ORDER BY seconds) OVER () AS nearest_rank_p95_seconds
FROM #timed;

-- Q01.4 — Capability summary. Expected: 18 groups.
SELECT
    'Q01.4' AS query_id,
    capability_id,
    COUNT(*) AS attempts,
    SUM(CASE WHEN ready = 'true' THEN 1 ELSE 0 END) AS ready_count,
    AVG(seconds) AS mean_seconds
FROM #timed
GROUP BY capability_id
ORDER BY capability_id;

-- Q01.5 — Count each draft at most once per diagnostic code.
-- Expected counts: preflight 13; syntax 6; contract-invalid 4; required-missing 4;
-- procedure-object mismatch 3; statement/procedure mismatch 3; feature drift 1.
SELECT
    'Q01.5' AS query_id,
    diagnostic.code,
    COUNT(*) AS distinct_attempts
FROM
(
    SELECT DISTINCT
        draft.draft_id,
        JSON_VALUE(item.value, '$.code') AS code
    FROM #timed AS draft
    CROSS APPLY OPENJSON(draft.body, '$.diagnostics') AS item
) AS diagnostic
GROUP BY diagnostic.code
ORDER BY diagnostic.code;

-- Q01.6 — Individual timestamps and computed durations. Expected: 40 rows.
SELECT
    'Q01.6' AS query_id,
    draft_id,
    capability_id,
    started_at,
    recorded_at,
    seconds,
    ready,
    model_provider
FROM #timed
ORDER BY started_at;

-- Q01.7 — Every statistic in /drafts/statistics and /drafts/byCapability.
-- Expected: 21 rows = one all-attempt group + two status groups + 18 capabilities.
-- Column names match the report's measurement fields and claim-map selectors.
;WITH groups AS
(
    SELECT N'all' AS group_kind, N'all' AS group_name, seconds, ready
    FROM #timed

    UNION ALL

    SELECT
        N'status',
        CASE ready WHEN 'true' THEN N'ready' ELSE N'notReady' END,
        seconds,
        ready
    FROM #timed

    UNION ALL

    SELECT N'capability', capability_id, seconds, ready
    FROM #timed
),
stats AS
(
    SELECT
        group_kind,
        group_name,
        COUNT(*) OVER (PARTITION BY group_kind, group_name) AS n,
        SUM(CASE WHEN ready = 'true' THEN 1 ELSE 0 END)
            OVER (PARTITION BY group_kind, group_name) AS ready_count,
        AVG(seconds) OVER (PARTITION BY group_kind, group_name) AS meanSeconds,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY seconds)
            OVER (PARTITION BY group_kind, group_name) AS medianSeconds,
        PERCENTILE_DISC(0.9) WITHIN GROUP (ORDER BY seconds)
            OVER (PARTITION BY group_kind, group_name) AS p90Seconds,
        PERCENTILE_DISC(0.95) WITHIN GROUP (ORDER BY seconds)
            OVER (PARTITION BY group_kind, group_name) AS p95Seconds,
        MIN(seconds) OVER (PARTITION BY group_kind, group_name) AS minSeconds,
        MAX(seconds) OVER (PARTITION BY group_kind, group_name) AS maxSeconds,
        SUM(seconds) OVER (PARTITION BY group_kind, group_name) AS sumAttemptSeconds
    FROM groups
)
SELECT DISTINCT
    'Q01.7' AS query_id,
    group_kind,
    group_name,
    n,
    ready_count,
    meanSeconds,
    medianSeconds,
    p90Seconds,
    p95Seconds,
    minSeconds,
    maxSeconds,
    sumAttemptSeconds,
    n - ready_count AS not_ready_count
FROM stats
ORDER BY group_kind, group_name;

-- Q01.8 — Distinct diagnostic codes by capability. Expected: 20 pairs.
SELECT DISTINCT
    'Q01.8' AS query_id,
    draft.capability_id,
    JSON_VALUE(item.value, '$.code') AS diagnostic_code
FROM #timed AS draft
CROSS APPLY OPENJSON(draft.body, '$.diagnostics') AS item
ORDER BY draft.capability_id, diagnostic_code;

-- Q01.9 — Coverage and attempt readiness, not an authoring completion rate.
-- Expected: 40 drafts; 18 names; ready_fraction = 0.4.
-- Start: 2026-10-22T17:28:37.9636612Z. Last retention: 2026-11-07T21:06:45.3676254Z.
SELECT
    'Q01.9' AS query_id,
    COUNT(*) AS drafts,
    COUNT(DISTINCT capability_id) AS capability_names,
    MIN(started_at) AS first_draft_started_at,
    MAX(recorded_at) AS last_draft_recorded_at,
    SUM(CASE WHEN ready = 'true' THEN 1.0 ELSE 0.0 END) / COUNT(*) AS ready_fraction
FROM #timed;

-- Q01.10 — Original JSON for inspecting any field, including full SQL and diagnostics.
-- Export full cells or increase SSMS display limits to avoid truncating these bodies.
SELECT
    'Q01.10' AS query_id,
    draft_id,
    capability_id,
    'sha256:' + LOWER(CONVERT(varchar(64), digest, 2)) AS digest,
    body
FROM #timed;

-- Cleanup affects only this session's temporary tables.
DROP TABLE #timed, #draft, #source, #cohort;
