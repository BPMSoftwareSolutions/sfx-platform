-- Run in the estate database (sidefx). SELECT-only against persistent data; temp tables only.
-- Exact historical cohort: no newest-revision substitution, no NOLOCK.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DROP TABLE IF EXISTS #timed,#draft,#source,#cohort;
CREATE TABLE #cohort(draft_id nvarchar(64) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,digest binary(32),capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2);
INSERT #cohort VALUES
(N'56924a73-2b85-4476-b33a-589b910460c6',0x0a239a3ed6e714a8c38ea6ef49a47b36f647aec701aa2dcb7c17d8c9e98a24c2,N'count-owned-artifacts-by-kind'),
(N'af6f313b-d43f-4f6a-8770-12b53e45bf8d',0xab80209a728442c6934b3d8b98d6def0f1b806c60529f77ed907408dc8fbb843,N'draft-object-revision-from-spec'),
(N'8ef01851-1485-480e-b6f3-3426139e9afa',0x638ee244c0ba3b7d753475a3699bf8fcc6cc977a25946ede2de2fe5dfa07b825,N'draft-object-revision-from-spec'),
(N'1d4ade19-030d-4a53-970a-8beea21aa1dc',0x91db2eefc33b395529b6849b9f0467b4655818789c8852e664fe35b55e6fa4ce,N'draft-object-revision-from-spec'),
(N'ad94c3f3-2290-49d6-b7c8-fe979cc989a5',0xd3531151b673a7087318d0facf4836eb4c19c10fb8b0ef37d708eeb9aa5e2227,N'read-run-model-attempts'),
(N'bee2df13-659b-495a-996c-111c0374d2a9',0x712f5b3000ca404b00036a6c3fccacdc27a5fd6ac0c58eaf60f4536f7038e24a,N'read-run-model-attempts'),
(N'b06a0f9b-37dc-4a84-a370-00531f4fda18',0xc9c4372e8af42d4727da4db65fe8425d5c264b1492a77d8d6264196c1a04dea8,N'csharp-missing-positive-integer'),
(N'e0f4f41e-0cab-45ac-8f76-5ce0c5b56d68',0xf9f36f2ec19a9a04637287258a08b46196fece49ef42d2201d295441abadda4b,N'csharp-missing-positive-integer'),
(N'96c84b1e-050a-493a-8590-b75f65d53482',0x891f4fd52be2d3fbb9af1e79d28bb46b69d969e0c4f97c4185d5140cd945c3fa,N'csharp-widest-vertical-path'),
(N'7d836557-7ec6-4de5-ac22-779178765ef0',0x692122e3cdba268d6e90c3c48daec96f759ab1b8cb3ec3bce82e2d34047390f9,N'csharp-widest-vertical-path'),
(N'd39be3e0-7357-4917-98ea-935f225cdf28',0x858e58493533cc32501d5358007c0967a229d5821d8c0665630ab84325a33346,N'csharp-maximum-adjacent-gap'),
(N'1af68e98-1a9c-446d-ad83-709ea03d6dc4',0x5f3c5abcc5c74f0962a2faab35438fe887b66a35c8fd23f17bac5eb1ab9a32ca,N'render-scenario-topology-page'),
(N'ad2a0549-8787-4c5b-9d34-d110151e4836',0x81f538448d9a66b302597834ed735ac8dedc714d2b42c9768327ef7fcf6abb5f,N'render-scenario-topology-page'),
(N'e63a118e-5492-4963-ba88-21821d7d5eb3',0x65778854f90cd1d8f4a5c506eeb9ba5eb5d23adca4786c37e5c025738ea6b689,N'capability-registry-publish'),
(N'd8a3b0b6-b16d-4e13-99cf-2f6cc22fae54',0x85061eeae6adad1e1932c125786cc9907a29e5c21ac510defaa75711f564ad57,N'finalize-owned-artifact-parts'),
(N'8dfda492-96d7-4c18-878e-858c87658075',0xfb174613c0310c290f885d6a59b5a44ed758112e11e2eed917eef2649130ff94,N'select-retained-evidence-with-system-one'),
(N'b5a94896-2024-4cf1-9461-10682a79c026',0xaf55950f1d241b9c6e0abbafbe9ba0c6c5b58028b255a7d9d8dbf4efa5314f6c,N'read-retained-evidence-passages'),
(N'78907919-9bc9-4f2a-9e09-fc0f3d356796',0xb9a7976dd13a7057b52c040fa268c4fa2677d9eca23f2193b974a750d47170ed,N'read-retained-evidence-passages'),
(N'cba8a922-4847-4a57-9aaf-b34be3e18133',0xfbd85a5fd7056a610e778f9e36c1853257b367f4e927653e54488b267569f01e,N'read-retained-evidence-passages'),
(N'bf6efd16-a895-42f2-8a2a-3061bd949e19',0xa0a2c9603a919fba0dc03e2e00b42b9b548095f2e4dbc692c414a8b3c5338265,N'read-retained-evidence-passages'),
(N'9aca71db-f3b8-407b-8f84-7a53ecf9ef00',0x430738b5ddb17884e859044dc970668443db24f6950087bbe86dca65f836d07b,N'read-retained-evidence-passages'),
(N'67fd65cd-0e2f-4a19-bf51-2b00758e8729',0x05b0f3eb4aff83105d52f68b28615203ffdda26fbb0f2659ab53baf20a34bbb2,N'read-retained-evidence-passages'),
(N'cff1d3bb-12ba-4501-ae48-b47c546db235',0x837459bd9281adc75d5d9be1cb4f38477c877286a3a47fc42a6246be7891ae4c,N'read-retained-evidence-passages'),
(N'7716ab09-8c45-4db8-acb0-8f800ef47a64',0xd330f6bd14c8ae998b1aeccf5fd725b0abb5a619b27fc22921882923af9b2307,N'resolve-fulfillment-workflow-route'),
(N'ed78bb69-aabf-4951-965e-2eb5ee73202c',0xd50ffde4c79a3e05d9a5e623e42b4a49c837c3bf4ff87b04ffa32eeace75ff19,N'resolve-fulfillment-workflow-route'),
(N'f85c8b18-4810-46bc-8dc4-3c55b4516ccc',0xcd21fab771760ca75975051a0b5494f6e3ed628e9032ce5f3ad4ff5c59226976,N'deliver-generated-html-to-private-content'),
(N'b0dc7a98-0eca-44b3-a480-57adeec6ec1d',0x49a16420da14d3fbfcfbfabaf3bd2bc4ee210b254dd5e246800fc132305dc46c,N'deliver-generated-html-to-private-content'),
(N'd1804a19-e110-4937-9a01-faf11d5f7269',0x6f3d3925aa7a38c540bac45bea0a83470a4eaf6b3ad7d7ed32cedbfee0432c22,N'verify-hosted-execution-receipt'),
(N'e711e93f-1722-476f-98f8-aba9f5d8a5cb',0x884e8fc8900fdca2578aac703c54bec0ffc02a15a41d9e08daca3deb5f74c2bb,N'verify-hosted-execution-receipt'),
(N'f8c67fc1-b59d-4781-b451-db2c3e42a9e2',0x0da66dab14a186c60af0631b606e690ca9b8198a10c7619c7d9299165b310878,N'publication-lifecycle'),
(N'3abb2b7b-aaf7-4392-aef4-0a93a05b2a25',0x92b8dd9b34bacf78e6c394b921215fe9efb7583883f3b187a058342562e9fba7,N'publication-lifecycle'),
(N'16a3a2c8-f49d-4b2c-b011-343baa38b58f',0xadc8acaf5a233143ac2ce45fd8ced6e5c857adfa8935e780825bdf85a2846bb5,N'verify-publication-delivery'),
(N'514f32c9-a7a4-4719-8148-c15a333e3111',0x45f92fb057c40f37b34327f50c2df423796e8258f9f051c5fe2efd052d909b19,N'publication-lifecycle'),
(N'a730daf2-3f3f-4408-b1ce-ac7c3925a78d',0x2042955b3c568ebc54a7bd2ebc5bd55348eda59d7eab66e443b078f496c1b555,N'content-delivery-boundary'),
(N'38b557b7-366b-4edf-8dc9-9c147394ff6f',0x7fcc42cc1b2e72f15344c9b74872079c4906d215a927d4589e6b2ad85a8471ac,N'publication-lifecycle'),
(N'c0ded915-9c3e-470f-9249-6794dd2b2dcf',0xf43933004d02c0122de9fd0dafa2cd8236398bd90a631090c4db54923abc32b7,N'publication-lifecycle'),
(N'4b79803c-4dfb-44a6-9581-b61968ad1d5c',0x82869ef5d8938ce5e197a5a09293cb534e47138796fee9c8a87078530bddf388,N'advance-canonical-engineering-workflow'),
(N'7762d480-0374-4698-9c05-20e4a4ece7a8',0x1e7c0e4e438226ddfbbc8493dddbabd6dd778148418d48e2c088a714ecdb6c55,N'advance-canonical-engineering-workflow'),
(N'd55a5617-e661-40ec-a861-fbaee185e82b',0x62c92794bbbe06162fa9f9ecc4513001a28b7215df17b1d2cae1c0e687a2ea23,N'advance-canonical-engineering-workflow'),
(N'e58d6f1b-07d5-49ca-b797-ff0c2cc8a6fb',0x10487bee82dedb6262e56f8f77606a723c5fe25b8e6b191a18b702b104fa1ab9,N'advance-canonical-engineering-workflow');
SELECT e.*, c.content_object_pk,
 CASE WHEN HASHBYTES('SHA2_256',c.content_bytes)=e.digest THEN 1 ELSE 0 END digest_matches,
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body
INTO #source FROM #cohort e LEFT JOIN source.content_object c ON c.content_digest=e.digest;
SELECT 'Q01.1' query_id,draft_id,capability_id,content_object_pk,digest_matches FROM #source ORDER BY capability_id,draft_id;
IF (SELECT COUNT(*) FROM #source)<>40 OR EXISTS(SELECT 1 FROM #source WHERE content_object_pk IS NULL OR digest_matches<>1 OR ISJSON(body)<>1)
 THROW 51000,'INSPECTION_SOURCE_COVERAGE_OR_DIGEST_FAILURE',1;
SELECT s.*, JSON_VALUE(body,'$.draftId') actual_draft_id,JSON_VALUE(body,'$.capabilityId') actual_capability_id,
 JSON_VALUE(body,'$.ready') ready,JSON_VALUE(body,'$.modelProvider') model_provider,
 TRY_CONVERT(datetimeoffset(7),JSON_VALUE(body,'$.startedAt')) started_at,
 TRY_CONVERT(datetimeoffset(7),JSON_VALUE(body,'$.recordedAt')) recorded_at
INTO #draft FROM #source s;
IF EXISTS(SELECT 1 FROM #draft WHERE actual_draft_id COLLATE Latin1_General_100_BIN2<>draft_id OR actual_capability_id COLLATE Latin1_General_100_BIN2<>capability_id OR actual_draft_id IS NULL OR actual_capability_id IS NULL OR started_at IS NULL OR recorded_at IS NULL OR recorded_at<started_at)
 THROW 51000,'INSPECTION_IDENTITY_OR_TIMESTAMP_FAILURE',1;
SELECT *,CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,started_at,recorded_at)/1000000000.0) seconds INTO #timed FROM #draft;
SELECT 'Q01.2' query_id,COUNT(*) attempts,SUM(CASE WHEN ready='true' THEN 1 ELSE 0 END) ready_count,SUM(CASE WHEN ready='false' THEN 1 ELSE 0 END) not_ready_count,AVG(seconds) mean_seconds,MIN(seconds) minimum_seconds,MAX(seconds) maximum_seconds FROM #timed;
-- Expected 40,16,24; mean61.7438462175, min23.2790173,max265.7760007.
SELECT DISTINCT 'Q01.3' query_id,PERCENTILE_CONT(0.5) WITHIN GROUP(ORDER BY seconds) OVER() median_seconds,
 PERCENTILE_DISC(0.9) WITHIN GROUP(ORDER BY seconds) OVER() nearest_rank_p90_seconds,
 PERCENTILE_DISC(0.95) WITHIN GROUP(ORDER BY seconds) OVER() nearest_rank_p95_seconds FROM #timed;
-- Expected37.4453452,120.3617638,226.9134348.
SELECT 'Q01.4' query_id,capability_id,COUNT(*) attempts,SUM(CASE WHEN ready='true' THEN 1 ELSE 0 END) ready_count,AVG(seconds) mean_seconds FROM #timed GROUP BY capability_id ORDER BY capability_id;
SELECT 'Q01.5' query_id,code,COUNT(*) distinct_attempts FROM (SELECT DISTINCT t.draft_id,JSON_VALUE(j.value,'$.code') code FROM #timed t CROSS APPLY OPENJSON(t.body,'$.diagnostics') j) d GROUP BY code ORDER BY code;
SELECT 'Q01.6' query_id,draft_id,capability_id,started_at,recorded_at,seconds,ready,model_provider FROM #timed ORDER BY started_at;

-- Complete statistics for all/status/capability partitions. Percentiles use nearest rank.
;WITH groups AS (
 SELECT N'all' group_kind,N'all' group_name,seconds,ready FROM #timed
 UNION ALL SELECT N'status',CASE ready WHEN 'true' THEN N'ready' ELSE N'notReady' END,seconds,ready FROM #timed
 UNION ALL SELECT N'capability',capability_id,seconds,ready FROM #timed
), stats AS (
 SELECT group_kind,group_name,COUNT(*) OVER(PARTITION BY group_kind,group_name) n,
 SUM(CASE WHEN ready='true' THEN 1 ELSE 0 END) OVER(PARTITION BY group_kind,group_name) ready_count,
 AVG(seconds) OVER(PARTITION BY group_kind,group_name) meanSeconds,
 PERCENTILE_CONT(0.5) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY group_kind,group_name) medianSeconds,
 PERCENTILE_DISC(0.9) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY group_kind,group_name) p90Seconds,
 PERCENTILE_DISC(0.95) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY group_kind,group_name) p95Seconds,
 MIN(seconds) OVER(PARTITION BY group_kind,group_name) minSeconds,
 MAX(seconds) OVER(PARTITION BY group_kind,group_name) maxSeconds,
 SUM(seconds) OVER(PARTITION BY group_kind,group_name) sumAttemptSeconds FROM groups
)
SELECT DISTINCT 'Q01.7' query_id,*,n-ready_count not_ready_count FROM stats ORDER BY group_kind,group_name;
SELECT DISTINCT 'Q01.8' query_id,t.capability_id,JSON_VALUE(j.value,'$.code') diagnostic_code
FROM #timed t CROSS APPLY OPENJSON(t.body,'$.diagnostics')j ORDER BY t.capability_id,diagnostic_code;
SELECT 'Q01.9' query_id,COUNT(*) drafts,COUNT(DISTINCT capability_id) capability_names,
 MIN(started_at) first_draft_started_at,MAX(recorded_at) last_draft_recorded_at,
 SUM(CASE WHEN ready='true' THEN 1.0 ELSE 0.0 END)/COUNT(*) ready_fraction FROM #timed;
-- Inspect every raw field: metadata, model identity, SQL candidate, refusal diagnostics, source.
SELECT 'Q01.10' query_id,draft_id,capability_id,'sha256:'+LOWER(CONVERT(varchar(64),digest,2)) digest,body FROM #timed;

DROP TABLE #timed,#draft,#source,#cohort;
