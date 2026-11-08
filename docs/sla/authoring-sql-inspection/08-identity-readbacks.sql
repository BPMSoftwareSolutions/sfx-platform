-- Q08: sfx-identity. Original stored results, not reruns of today's readers.
SET NOCOUNT ON;
IF DB_NAME()<>N'sfx-identity' THROW 51000,'INSPECTION_REQUIRES_IDENTITY',1;
DROP TABLE IF EXISTS #readback;
DECLARE @runs TABLE(run_id varchar(200) COLLATE DATABASE_DEFAULT PRIMARY KEY);
INSERT @runs VALUES
('012a002d-0889-49f4-e8fc-d6de8d124cc7'),
('01bfae80-9874-d56f-0259-4a8363ed8656'),
('058c6dfc-adee-d7b2-b7de-a54067a6427f'),
('0be7088f-eeff-7ffe-7d47-1d6104a472fd'),
('0d7ed0f9-d163-010c-a68d-35c67babba3d'),
('0e21336e-ff3f-f20a-d02d-aa981af41a8c'),
('1119410f-ded7-2de1-ae9c-6bb1f339e8dd'),
('14dd8057-f55b-a51b-5651-28978dd58ad2'),
('15d87ef2-f62f-0f5b-e0d2-185c75d3d287'),
('18ac8594-d915-bd33-39d5-7f60902c7843'),
('18ddbf6e-b42a-8d1a-e844-487f4d18a638'),
('1d5cc925-17fe-9933-c55f-cf6aafc555d2'),
('1e03b79b-3ecd-e72b-91dc-4f77b77266f9'),
('1e882a4e-1743-87f0-9387-932b687aa798'),
('1f6d84bb-2e05-c9a6-eb16-71fe0a80653e'),
('23158a4c-1d3a-f94f-4010-ddfeddda0a64'),
('2abae2f5-6b25-6a69-42d1-55ac08019308'),
('2ad41d14-6050-c15b-1c39-ba0dea587a58'),
('2da699f6-b509-25cf-1b39-1795a9ed7309'),
('3059b827-6e5e-0b38-de8b-a63384a6870e'),
('32cc1309-7f36-4f35-4489-441af19cd841'),
('371e3a67-1cc0-e478-91bc-e21b61204fec'),
('3bab8bbd-4b75-f9dc-1dee-d6e48bed665a'),
('3bf15549-5163-8dad-b252-29e26e709b6b'),
('3d2b4547-eee4-759c-0712-b2afbe46b2a5'),
('4b9629a8-1ea1-aa8a-bf2f-8eacf964a207'),
('4dac5584-aa25-a4c7-e309-c28fa6d72e85'),
('54253c20-0846-6302-6107-960dab931ef9'),
('58ae941d-557a-0d74-9774-d88ea969d3f2'),
('58bde050-cbe4-87f6-1408-396436a08cda'),
('5b46447c-2aa1-18ed-a828-91f4f949c2d2'),
('5f3aa01d-09aa-ffef-e8ea-cc9fcb082fa7'),
('6042ab8a-2451-2c95-372b-b182db7752e7'),
('6074ce02-baf0-f016-f881-408e3c807bc6'),
('63667681-6526-839c-53ae-7d421acfe74e'),
('6691f956-e077-f7a1-82e8-c51c44386194'),
('6dbc19b7-d24d-8da2-ce2e-74a2dfa93253'),
('6f3fef65-47bc-863f-6301-f49a102089a8'),
('6f8c7a54-cc42-1881-049c-2e8aaa035904'),
('6f9c728d-e644-fccb-af24-bfcd129f82e2'),
('6faaecb8-4ffe-5a15-52ed-86fcbb175ddf'),
('762a5af5-9518-a728-aaa5-f25d56188ae1'),
('81f128d3-ddd4-52fe-33da-558ea341a1bf'),
('82146167-e694-891f-9faa-05f1522f5fdc'),
('83e84f3b-1412-f37f-d9df-eadc01f672c1'),
('85f7ce0c-93fd-2eda-c6e5-3a4f033c7b72'),
('88cb0e7a-6dd4-9472-a08c-072b4a3af268'),
('92d19d0e-9842-227d-142b-b90a0e3aa5c3'),
('947545f5-eff9-85a8-cc79-31fe889f11ad'),
('9520c2d9-84bc-ddbf-beb2-4ecaa78092a3'),
('971d26e4-5d10-2ece-4806-d935d554b7bc'),
('9a553e9a-a7a9-2422-5b03-5d10fa4826b4'),
('a5b743b3-3043-3fdd-fbe4-e47a3be0a8c1'),
('aa302c8d-5386-2a91-9bd8-6770eb6cab24'),
('ac4da71a-efa6-6eee-33f4-d58fcd388ffe'),
('b0818bcd-aea3-d687-6b8b-ba3f066bb8b2'),
('b0cee65f-7ab3-e0e9-1971-e9b4e3bad959'),
('b4a2562b-785b-e914-4fa4-2e54a073acd8'),
('b508243f-65ee-3ad7-a5fc-c4c8295765bd'),
('bbb0b747-89ec-aa0b-c897-51b954153ec2'),
('bcb1ab28-7860-46f1-c999-ca7c167775e3'),
('bd40ed7c-d7e1-edb0-2d2a-75b083e59836'),
('c354fb8d-27f1-580f-5257-01a8061006f4'),
('c507544e-8d70-9646-43c4-cebcc0f0ef42'),
('c5c4081f-6d27-11d6-2957-c247a1409648'),
('c670f60c-082a-7b3d-fb64-8b70d942de6e'),
('cc9cbda2-02f6-3378-aa7a-0f62f7ad5dab'),
('ce6ff6d7-de5e-97bc-219b-1e507a94530a'),
('ced1ffd4-8a71-6e5e-c846-70072de88aa2'),
('d351832a-9280-7d8a-5cd4-33ba27adb838'),
('d3868477-133a-c3dc-ed8f-708b120d43ab'),
('d54674a5-53ee-42e9-2d39-d66d5206da37'),
('d76106ef-ef7f-9338-6215-056f26e127f1'),
('d7eb7feb-de7a-266f-9b04-bc2aa59904c7'),
('d8177c67-72fe-ac63-bf0d-9468ef6ac421'),
('d88fd772-71fb-3938-9322-89fa2110492c'),
('dd744d0b-4343-8182-286a-e3e523477e13'),
('e3fec2ef-f40d-4c31-093e-c98f0ebb9c03'),
('f0db9bf8-e24d-770a-e561-e0a356b853e1'),
('fa58f780-69c3-9381-abac-2f0eb4f702a9'),
('fa72b8b4-f73f-a514-950e-69cbff8334e3'),
('faac23bd-c53e-bd2d-4c64-19c95bbffeb0'),
('ff00297b-f65a-8ab4-cb06-d462ea245580');
SELECT e.run_id,r.capability_id,r.admitted_at,c.completed_at,c.trace_complete,c.run_json,c.output_json,
 c.material_digest,c.latest_cursor INTO #readback FROM @runs e LEFT JOIN evidence.run r ON r.run_id=e.run_id LEFT JOIN evidence.run_completion c ON c.run_id=e.run_id;
SELECT 'Q08.1' query_id,run_id,capability_id,admitted_at,completed_at,trace_complete,latest_cursor,
 CASE WHEN output_json IS NULL THEN 'OUTPUT_NOT_RETAINED' WHEN ISJSON(output_json)=1 THEN 'AVAILABLE' ELSE 'NON_JSON_OUTPUT' END availability,
 JSON_VALUE(run_json,'$.state') run_state,JSON_VALUE(output_json,'$.contractId') output_contract,
 'sha256:'+LOWER(CONVERT(varchar(64),material_digest,2)) completion_material_digest
FROM #readback ORDER BY admitted_at,run_id;
-- material_digest covers its completion material contract: it is NOT asserted to hash output_json alone.
SELECT 'Q08.2' query_id,JSON_VALUE(output_json,'$.count') original_ledger_count,
 (SELECT COUNT(*) FROM OPENJSON(output_json,'$.changes')) actual_returned_rows,JSON_QUERY(output_json,'$.byKind') reported_by_kind
FROM #readback WHERE run_id='d54674a5-53ee-42e9-2d39-d66d5206da37';
SELECT 'Q08.3' query_id,JSON_VALUE(j.value,'$.changeKind') change_kind,COUNT(*) recomputed_records
FROM #readback r CROSS APPLY OPENJSON(r.output_json,'$.changes')j WHERE r.run_id='d54674a5-53ee-42e9-2d39-d66d5206da37' GROUP BY JSON_VALUE(j.value,'$.changeKind');
SELECT 'Q08.4' query_id,JSON_VALUE(r.output_json,'$.recordedStepsRead') recorded_steps_read,JSON_VALUE(r.output_json,'$.stepsTested') requested_names,
 JSON_VALUE(j.value,'$.capabilityId') capability_id,JSON_VALUE(j.value,'$.passed') passed,JSON_VALUE(j.value,'$.failed') failed,
 JSON_VALUE(j.value,'$.otherOutcomes') other_outcomes,JSON_VALUE(j.value,'$.flights') distinct_flights,
 JSON_VALUE(j.value,'$.verdict') verdict,JSON_QUERY(j.value,'$.precedent') precedent,JSON_QUERY(j.value,'$.lastFailure') last_failure,
 j.value original_lineage_entry FROM #readback r CROSS APPLY OPENJSON(r.output_json,'$.lineage')j WHERE r.run_id='83e84f3b-1412-f37f-d9df-eadc01f672c1';
SELECT 'Q08.5' query_id,run_id,JSON_QUERY(output_json,'$.interval') interval,JSON_QUERY(output_json,'$.counts') counts,
 JSON_QUERY(output_json,'$.coverage') coverage,JSON_QUERY(output_json,'$.instances') original_instances
FROM #readback WHERE run_id IN('1119410f-ded7-2de1-ae9c-6bb1f339e8dd','bcb1ab28-7860-46f1-c999-ca7c167775e3','971d26e4-5d10-2ece-4806-d935d554b7bc');
SELECT 'Q08.6' query_id,r.run_id,JSON_VALUE(r.output_json,'$.model') model,JSON_VALUE(r.output_json,'$.status') status,
 JSON_VALUE(r.output_json,'$.usage.input_tokens') input_tokens,JSON_VALUE(r.output_json,'$.usage.output_tokens') output_tokens,
 a.[key] question,JSON_VALUE(a.value,'$.choice') choice,JSON_VALUE(a.value,'$.confidence') confidence,JSON_QUERY(a.value,'$.probabilities') probabilities
FROM #readback r OUTER APPLY OPENJSON(r.output_json,'$.answers')a WHERE JSON_VALUE(r.output_json,'$.contractId')='system-one-answers.v1';
SELECT 'Q08.7' query_id,COUNT(*) registry_entries,JSON_VALUE(j.value,'$.namespaceId') namespace_id
FROM #readback r CROSS APPLY OPENJSON(r.output_json)j WHERE r.run_id='fa72b8b4-f73f-a514-950e-69cbff8334e3' GROUP BY JSON_VALUE(j.value,'$.namespaceId');
SELECT 'Q08.8' query_id,JSON_VALUE(output_json,'$.threadRevision') original_thread_revision,
 JSON_VALUE(output_json,'$.coveredThroughSequence') covered_sequence,JSON_VALUE(output_json,'$.conversationState') conversation_state,
 JSON_QUERY(output_json,'$.checkpoint') [checkpoint] FROM #readback WHERE run_id='3bf15549-5163-8dad-b252-29e26e709b6b';
SELECT 'Q08.9' query_id,run_id,JSON_VALUE(output_json,'$.documentDigest') document_digest,JSON_QUERY(output_json,'$.document') document,
 JSON_VALUE(output_json,'$.definitionDigest') definition_digest,JSON_QUERY(output_json,'$.kinds') admitted_kinds
FROM #readback WHERE JSON_VALUE(output_json,'$.document.capabilityId') IS NOT NULL OR run_id='4dac5584-aa25-a4c7-e309-c28fa6d72e85';
-- OPENJSON WITH nvarchar(max) preserves source bodies >JSON_VALUE's 4000-character limit.
SELECT 'Q08.10' query_id,r.run_id,b.object_name,b.expected_digest,
 'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),b.body COLLATE Latin1_General_100_BIN2_UTF8))),2)) recomputed_utf8_digest,b.body
FROM #readback r CROSS APPLY OPENJSON(r.output_json) WITH(object_name nvarchar(400) '$.objectName',expected_digest nvarchar(80) '$.definitionDigest',body nvarchar(max) '$.body')b WHERE b.body IS NOT NULL;
SELECT 'Q08.11' query_id,run_id,JSON_VALUE(output_json,'$.jobId') job_id,JSON_VALUE(output_json,'$.status') status,
 JSON_VALUE(output_json,'$.planned') planned,JSON_VALUE(output_json,'$.retained') retained,JSON_VALUE(output_json,'$.missing') missing,
 JSON_VALUE(output_json,'$.rowsRetained') rows_retained,JSON_QUERY(output_json,'$.batches') batches
FROM #readback WHERE run_id='1f6d84bb-2e05-c9a6-eb16-71fe0a80653e';
SELECT 'Q08.12' query_id,run_id,JSON_VALUE(output_json,'$.flightId') flight_id,JSON_VALUE(output_json,'$.status') status,
 JSON_VALUE(output_json,'$.obligationsClosed') obligations_closed,JSON_VALUE(output_json,'$.obligationCount') obligations,
 JSON_VALUE(output_json,'$.gapCount') gap_count,JSON_VALUE(output_json,'$.reportDigest') report_digest,
 JSON_VALUE(output_json,'$.executionDigest') execution_digest,JSON_QUERY(output_json,'$.retention') retention
FROM #readback WHERE JSON_VALUE(output_json,'$.contractId')='flight-execution-report-md.v1';
-- Exact raw output access for ANY report field: set this to a run ID in claim-map.json.
-- Select individual paths with OPENJSON WITH ... nvarchar(max) for large string members.
DECLARE @selected_run_id varchar(200)='6074ce02-baf0-f016-f881-408e3c807bc6';
SELECT 'Q08.13' query_id,run_id,output_json FROM #readback WHERE run_id=@selected_run_id;
-- All original outputs, including nested results (some OV3 runs return a report inside $.reply).
-- Export as JSON/XML or increase the SSMS display limit before inspecting long fields.
SELECT 'Q08.14' query_id,run_id,capability_id,run_json,output_json FROM #readback ORDER BY run_id;
DROP TABLE #readback;
