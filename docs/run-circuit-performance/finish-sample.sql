-- Retained run.exited timestamps from the published event chunks.
WITH sample(id,exited) AS (
 SELECT id,CONVERT(datetimeoffset(7),at_utc) FROM (VALUES
 ('043b1c26-5dad-fdba-94ac-72f2a972b282','2026-12-10T15:11:56.360Z'),
 ('1f487388-3129-3a63-c766-eea884616e4e','2026-12-10T15:15:17.039Z'),
 ('2006dfa4-24da-d935-0d1f-4deec100120f','2026-12-10T14:01:26.817Z'),
 ('be1b709e-9982-5eb3-04f8-9083503ba8db','2026-12-10T14:00:00.470Z')
 ) v(id,at_utc))
SELECT s.id,COUNT(*) chunks,SUM(t.record_count) records,
 DATEDIFF_BIG(ms,s.exited,MAX(t.received_at)) last_receipt_ms,
 DATEDIFF_BIG(ms,s.exited,MAX(i.indexed_at)) last_index_ms,
 DATEDIFF_BIG(ms,s.exited,MAX(c.completed_at)) completed_ms
FROM sample s JOIN evidence.run_trace_chunk t ON t.run_id COLLATE DATABASE_DEFAULT=s.id
LEFT JOIN evidence.run_call_chain_chunk i ON i.run_id=t.run_id COLLATE Latin1_General_100_BIN2
 AND i.first_cursor=t.first_cursor AND i.source_digest=t.content_digest
LEFT JOIN evidence.run_completion c ON c.run_id=t.run_id
GROUP BY s.id,s.exited ORDER BY s.id
