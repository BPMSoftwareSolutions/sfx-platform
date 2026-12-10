-- Identity database, through execute-estate-sql in the API catalogue.
-- Select the retained run and its run.exited timestamp together.
DECLARE @run varchar(128) = '1ff23d6a-8c80-7abf-a16a-e3cfb409da11',
        @exited datetimeoffset(7) = '2026-12-09T13:29:45.101Z';

SELECT t.first_cursor, t.last_cursor, t.record_count, t.received_at, i.indexed_at, c.completed_at,
       DATEDIFF_BIG(millisecond, @exited, t.received_at) AS exit_to_receipt_ms,
       DATEDIFF_BIG(millisecond, t.received_at, i.indexed_at) AS receipt_to_index_ms,
       DATEDIFF_BIG(millisecond, @exited, c.completed_at) AS exit_to_completion_ms
FROM evidence.run_trace_chunk AS t
LEFT JOIN evidence.run_call_chain_chunk AS i
  ON i.run_id = t.run_id COLLATE Latin1_General_100_BIN2
 AND i.first_cursor = t.first_cursor AND i.source_digest = t.content_digest
LEFT JOIN evidence.run_completion AS c ON c.run_id = t.run_id
WHERE t.run_id = @run
ORDER BY t.first_cursor
