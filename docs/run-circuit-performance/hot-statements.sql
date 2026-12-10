-- Identify the statement within a reviewed function by offset. Never export query text,
-- parameter values, execution plans or session identities from the shared estate.
WITH costly AS (
 SELECT TOP (30) * FROM sys.dm_exec_query_stats
 WHERE last_execution_time>DATEADD(minute,-15,SYSUTCDATETIME())
 ORDER BY total_worker_time DESC
)
SELECT CONVERT(varchar(18),s.query_hash,1) query_hash,OBJECT_NAME(t.objectid,DB_ID()) object_name,
 s.statement_start_offset,s.statement_end_offset,s.execution_count,s.total_worker_time,s.total_logical_reads,
 s.total_rows,s.creation_time,s.last_execution_time,
 CASE WHEN t.objectid IS NULL THEN NULL ELSE
  1+LEN(LEFT(t.text,s.statement_start_offset/2))-LEN(REPLACE(LEFT(t.text,s.statement_start_offset/2),CHAR(10),'')) END line_number
FROM costly s CROSS APPLY sys.dm_exec_sql_text(s.sql_handle) t
WHERE t.dbid=DB_ID() OR t.dbid IS NULL ORDER BY s.total_worker_time DESC
GO
SELECT TOP (12) OBJECT_NAME(d.object_id) table_name,d.equality_columns,d.inequality_columns,d.included_columns,
 s.user_seeks,s.avg_total_user_cost,s.avg_user_impact,s.last_user_seek
FROM sys.dm_db_missing_index_details d JOIN sys.dm_db_missing_index_groups g ON d.index_handle=g.index_handle
JOIN sys.dm_db_missing_index_group_stats s ON s.group_handle=g.index_group_handle
WHERE d.database_id=DB_ID()
ORDER BY s.user_seeks*s.avg_total_user_cost*s.avg_user_impact DESC
