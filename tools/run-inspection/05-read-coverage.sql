-- Read-only qualification in sfx-identity. Set this to the migration's retained
-- cutoff for a stable cohort, or leave it at the current time for a live snapshot.
SET NOCOUNT ON;
DECLARE @cutoff datetimeoffset(7)=SYSUTCDATETIME();
SELECT @cutoff source_cutoff,COUNT_BIG(*) source_chunks,
 SUM(CONVERT(bigint,CASE WHEN i.run_id IS NOT NULL
   AND i.last_cursor=t.last_cursor AND i.record_count=t.record_count THEN 1 ELSE 0 END)) indexed_chunks,
 SUM(CONVERT(bigint,CASE WHEN i.run_id IS NULL
   OR i.last_cursor<>t.last_cursor OR i.record_count<>t.record_count THEN 1 ELSE 0 END)) missing_or_incomplete_chunks
FROM evidence.run_trace_chunk t LEFT JOIN evidence.run_call_chain_chunk i
 ON i.run_id=t.run_id COLLATE Latin1_General_100_BIN2
 AND i.first_cursor=t.first_cursor AND i.source_digest=t.content_digest
WHERE t.received_at<=@cutoff;
