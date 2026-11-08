-- Q09: sfx-identity. Current checkpoint versus original READ output, recording and trace coverage.
SET NOCOUNT ON;
IF DB_NAME()<>N'sfx-identity' THROW 51000,'INSPECTION_REQUIRES_IDENTITY',1;
DECLARE @conversation uniqueidentifier='c49db847-14d0-4170-b681-c989c678d704';
SELECT 'Q09.1' query_id,conversation_id,principal_id,state,revision,objective,source_refs_json,completion_json,created_at,updated_at
FROM conversation.conversation WHERE conversation_id=@conversation;
SELECT 'Q09.2' query_id,thread_id,conversation_id,revision,covered_through_sequence,state,checkpoint_json,
 CASE WHEN revision=9 AND covered_through_sequence=2 THEN 'MATCH_ORIGINAL_REVISION' ELSE 'CURRENT_REVISION_DIFFERS_READ_ORIGINAL_Q08' END comparison
FROM conversation.thread WHERE conversation_id=@conversation;
DECLARE @flights TABLE(flight_id uniqueidentifier PRIMARY KEY);
INSERT @flights VALUES('ca549af1-3ef6-4af4-8b2e-7b5cd9b3f3c5'),('38231a6c-d74b-40a8-b8f6-b80408e5f6c2'),('8ac51e63-5e3b-4fd6-8d02-08af1a552919'),('9fd2358d-4aaa-42cd-8e37-76c7fcf7b855'),('f7231edd-445d-4549-a978-cf9249a7f6fc'),('b956330c-25f2-480f-ae2b-6fe8fa3296b4'),('ded3071f-78d4-4cdf-85ce-2b0b110ad8e4');
SELECT 'Q09.3' query_id,e.flight_id,CASE WHEN f.flight_recording_id IS NULL THEN 'NO_RECORDING_NOW' ELSE 'RECORDED' END presence,
 f.principal_id,f.agent_id,f.plan_revision,'sha256:'+LOWER(CONVERT(varchar(64),f.plan_digest,2)) plan_digest,
 f.started_at,f.completed_at,f.objective_snapshot,f.steps_snapshot,
 (SELECT COUNT(*) FROM evidence.run r WHERE r.flight_recording_id=e.flight_id) attached_runs
FROM @flights e LEFT JOIN evidence.flight_recording f ON f.flight_recording_id=e.flight_id;
-- Recording interval is NOT execution interval. Exact execution durations are Q03 in sidefx.
SELECT 'Q09.4' query_id,r.run_id,r.capability_id,r.admitted_at,c.completed_at,c.trace_complete,c.latest_cursor,
 (SELECT COUNT(*) FROM evidence.run_trace_chunk t WHERE t.run_id=r.run_id) retained_trace_chunks
FROM evidence.run r LEFT JOIN evidence.run_completion c ON c.run_id=r.run_id
WHERE r.flight_recording_id IN(SELECT flight_id FROM @flights);
-- Different retention systems: the newer SLI conversation uses objective-pursuit artifacts in
-- sidefx, not necessarily conversation.conversation rows. Q10 checks that retention explicitly.
