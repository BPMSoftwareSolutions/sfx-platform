-- Aggregate counters only. Keep statement text and session data out of evidence.
-- Limit candidates before resolving text handles under load.
WITH costly AS (
 SELECT TOP (30) * FROM sys.dm_exec_query_stats
 WHERE last_execution_time>DATEADD(minute,-15,SYSUTCDATETIME())
 ORDER BY total_worker_time DESC
)
SELECT TOP (20) SYSUTCDATETIME() sampled_at,OBJECT_SCHEMA_NAME(t.objectid,DB_ID()) schema_name,
 OBJECT_NAME(t.objectid,DB_ID()) object_name,CONVERT(varchar(18),s.query_hash,1) query_hash,
 s.creation_time,s.last_execution_time,s.execution_count,s.total_worker_time worker_us,
 s.total_elapsed_time elapsed_us,s.total_rows,s.total_logical_reads,s.total_logical_writes
FROM costly s CROSS APPLY sys.dm_exec_sql_text(s.sql_handle) t
WHERE (t.dbid=DB_ID() OR t.dbid IS NULL) AND s.last_execution_time>DATEADD(minute,-15,SYSUTCDATETIME())
ORDER BY s.total_worker_time DESC
GO
SELECT SYSUTCDATETIME() sampled_at,COUNT_BIG(*) connections,SUM(CONVERT(bigint,c.num_reads)) packets_read,
 SUM(CONVERT(bigint,c.num_writes)) packets_written,MIN(c.connect_time) oldest_connection
FROM sys.dm_exec_connections c JOIN sys.dm_exec_sessions s ON s.session_id=c.session_id
WHERE s.database_id=DB_ID() AND s.is_user_process=1
