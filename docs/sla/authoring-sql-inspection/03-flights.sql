-- Q03: sidefx. Pinned execution bytes; no report generator or flight is executed.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DROP TABLE IF EXISTS #flight,#exec,#step,#promise,#obligation;
CREATE TABLE #flight(flight_id nvarchar(64) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,capability_id nvarchar(400),execution_digest binary(32),draft_digest binary(32),expected_seconds decimal(28,10),is_build bit);
INSERT #flight VALUES
(N'ca549af1-3ef6-4af4-8b2e-7b5cd9b3f3c5',N'verify-hosted-execution-receipt',0xfb0b0fdffa748834c5e0afbca3addd086af9a5ec533513df198a8d91abd7168a,0x884e8fc8900fdca2578aac703c54bec0ffc02a15a41d9e08daca3deb5f74c2bb,90.596903,1),
(N'38231a6c-d74b-40a8-b8f6-b80408e5f6c2',N'publication-lifecycle',0x94b88ebe3ac87b58d8436d0f7fbac17d59da2bf67bd738a797af17c161f7311e,0xf43933004d02c0122de9fd0dafa2cd8236398bd90a631090c4db54923abc32b7,92.0573071,1),
(N'8ac51e63-5e3b-4fd6-8d02-08af1a552919',N'verify-publication-delivery',0x916590e4ccd55e53aa0c839c9f9f09012a165e3e9537524ed346ab0394faa0f5,0xadc8acaf5a233143ac2ce45fd8ced6e5c857adfa8935e780825bdf85a2846bb5,80.0379625,1),
(N'9fd2358d-4aaa-42cd-8e37-76c7fcf7b855',N'content-delivery-boundary',0xc4ecb8bdafae54b0dcff5469fd77d29bbeb29de8dab2c9390b5cfb8974584e31,0x2042955b3c568ebc54a7bd2ebc5bd55348eda59d7eab66e443b078f496c1b555,89.3413816,1),
(N'f7231edd-445d-4549-a978-cf9249a7f6fc',N'owned-document-html-discovery-r1',0x8a8e5d018af031be1c36b0f3f90734cf05d1c77dfa0095c390f7a71cdef4b909,NULL,46.0743602,0);
SELECT f.*,CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body,
 CONVERT(nvarchar(max),CONVERT(varchar(max),d.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) draft,
 CASE WHEN HASHBYTES('SHA2_256',c.content_bytes)=f.execution_digest THEN 1 ELSE 0 END digest_matches
INTO #exec FROM #flight f LEFT JOIN source.content_object c ON c.content_digest=f.execution_digest LEFT JOIN source.content_object d ON d.content_digest=f.draft_digest;
SELECT 'Q03.1' query_id,flight_id,digest_matches,JSON_VALUE(body,'$.flightId') actual_flight,JSON_VALUE(body,'$.promiseId') promise_id,JSON_VALUE(body,'$.status') status,
 JSON_VALUE(body,'$.planRevision') plan_revision,JSON_VALUE(body,'$.planDigest') plan_digest,JSON_QUERY(body,'$.clearance') clearance FROM #exec;
IF EXISTS(SELECT 1 FROM #exec WHERE digest_matches<>1 OR ISNULL(ISJSON(body),0)<>1 OR ISNULL(JSON_VALUE(body,'$.flightId'),N'') COLLATE Latin1_General_100_BIN2<>flight_id)
 THROW 51000,'FLIGHT_SOURCE_MISSING_OR_MISMATCH',1;
SELECT e.flight_id,TRY_CONVERT(int,j.[key]) ordinal,JSON_VALUE(j.value,'$.stepId') step_id,JSON_VALUE(j.value,'$.capabilityId') capability_id,
 JSON_VALUE(j.value,'$.status') status,JSON_VALUE(j.value,'$.actual') actual,JSON_QUERY(j.value,'$.expect') expectation,
 CASE WHEN JSON_QUERY(j.value,'$.attempts') IS NULL THEN 1 ELSE (SELECT COUNT(*) FROM OPENJSON(j.value,'$.attempts')) END attempts,
 JSON_QUERY(j.value,'$.obligationIds') obligation_ids,JSON_QUERY(j.value,'$.result') result
INTO #step FROM #exec e CROSS APPLY OPENJSON(e.body,'$.steps') j;
SELECT 'Q03.2' query_id,* FROM #step ORDER BY flight_id,ordinal;
-- Retain the promise registration identity selected as of execution start. Historical output Q08
-- provides the independent original closure/report. Never silently select a later promise.
SELECT e.flight_id,p.content_artifact_pk,p.registered_date,p.content_digest,
 CONVERT(nvarchar(max),CONVERT(varchar(max),p.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body
INTO #promise FROM #exec e OUTER APPLY(SELECT TOP(1) a.content_artifact_pk,a.registered_date,a.content_digest,c.content_bytes
 FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
 WHERE a.artifact_kind=(N'flight-promise:'+JSON_VALUE(e.body,'$.promiseId')) COLLATE Latin1_General_100_BIN2
 AND a.registered_date<=TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.startedAt'))
 ORDER BY a.registered_date DESC,a.content_artifact_pk DESC) p;
SELECT p.flight_id,JSON_VALUE(o.value,'$.obligationId') obligation_id,JSON_VALUE(o.value,'$.statement') statement,
 CASE WHEN EXISTS(SELECT 1 FROM #step s CROSS APPLY OPENJSON(s.obligation_ids) z WHERE s.flight_id=p.flight_id AND z.value=JSON_VALUE(o.value,'$.obligationId') AND s.status='FAILED') THEN 'FAILED'
 WHEN NOT EXISTS(SELECT 1 FROM #step s CROSS APPLY OPENJSON(s.obligation_ids) z WHERE s.flight_id=p.flight_id AND z.value=JSON_VALUE(o.value,'$.obligationId')) THEN 'NO_STEP'
 WHEN EXISTS(SELECT 1 FROM #step s CROSS APPLY OPENJSON(s.obligation_ids) z WHERE s.flight_id=p.flight_id AND z.value=JSON_VALUE(o.value,'$.obligationId') AND s.status<>'PASSED') THEN 'NOT_RUN'
 ELSE 'CLOSED' END status INTO #obligation FROM #promise p CROSS APPLY OPENJSON(p.body,'$.obligations') o;
SELECT 'Q03.3' query_id,* FROM #obligation ORDER BY flight_id,obligation_id;
SELECT 'Q03.4' query_id,e.flight_id,e.capability_id,e.is_build,e.expected_seconds,
 TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.startedAt')) flight_started_at,TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.endedAt')) flight_ended_at,
 DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.endedAt')))/1000000000.0 build_seconds,
 DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(e.draft,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(e.draft,'$.recordedAt')))/1000000000.0 draft_seconds,
 DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(e.draft,'$.recordedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.startedAt')))/1000000000.0 between_stage_seconds,
 DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(e.draft,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(e.body,'$.endedAt')))/1000000000.0 final_draft_to_build_seconds,
 (SELECT COUNT(*) FROM #step s WHERE s.flight_id=e.flight_id AND s.status='PASSED') passed_steps,
 (SELECT COUNT(*) FROM #obligation o WHERE o.flight_id=e.flight_id AND o.status='CLOSED') closed_obligations,
 (SELECT COUNT(*) FROM #obligation o WHERE o.flight_id=e.flight_id) obligations FROM #exec e;
SELECT 'Q03.5' query_id,COUNT(*) build_flights,
 AVG(CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(body,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(body,'$.endedAt')))/1000000000.0)) mean_build_seconds,
 AVG(CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(draft,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(draft,'$.recordedAt')))/1000000000.0)) mean_draft_seconds,
 AVG(CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(draft,'$.recordedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(body,'$.startedAt')))/1000000000.0)) mean_between_stage_seconds,
 AVG(CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,TRY_CONVERT(datetime2(7),JSON_VALUE(draft,'$.startedAt')),TRY_CONVERT(datetime2(7),JSON_VALUE(body,'$.endedAt')))/1000000000.0)) mean_final_draft_to_build_seconds
FROM #exec WHERE is_build=1;
SELECT 'Q03.6' query_id,* FROM #promise; -- Exact promise bytes and selected registration for formal inspection.

;WITH duration AS (
 SELECT v.metric,CONVERT(decimal(28,10),DATEDIFF_BIG(NANOSECOND,v.start_at,v.end_at)/1000000000.0) seconds
 FROM #exec e CROSS APPLY(VALUES
 ('draftAttemptSeconds',JSON_VALUE(e.draft,'$.startedAt'),JSON_VALUE(e.draft,'$.recordedAt')),
 ('preBuildIntervalSeconds',JSON_VALUE(e.draft,'$.recordedAt'),JSON_VALUE(e.body,'$.startedAt')),
 ('buildSeconds',JSON_VALUE(e.body,'$.startedAt'),JSON_VALUE(e.body,'$.endedAt')),
 ('finalDraftStartToBuildEndSeconds',JSON_VALUE(e.draft,'$.startedAt'),JSON_VALUE(e.body,'$.endedAt'))
 ) raw(metric,s,t) CROSS APPLY(SELECT raw.metric,TRY_CONVERT(datetime2(7),raw.s) start_at,TRY_CONVERT(datetime2(7),raw.t) end_at)v WHERE is_build=1
)
SELECT DISTINCT 'Q03.7' query_id,metric,COUNT(*) OVER(PARTITION BY metric) n,
 AVG(seconds) OVER(PARTITION BY metric) meanSeconds,
 PERCENTILE_CONT(0.5) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY metric) medianSeconds,
 PERCENTILE_DISC(0.9) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY metric) p90Seconds,
 PERCENTILE_DISC(0.95) WITHIN GROUP(ORDER BY seconds) OVER(PARTITION BY metric) p95Seconds,
 MIN(seconds) OVER(PARTITION BY metric) minSeconds,MAX(seconds) OVER(PARTITION BY metric) maxSeconds,
 SUM(seconds) OVER(PARTITION BY metric) sumAttemptSeconds FROM duration ORDER BY metric;
SELECT 'Q03.8' query_id,flight_id,body execution_body FROM #exec;

DROP TABLE #obligation,#promise,#step,#exec,#flight;
