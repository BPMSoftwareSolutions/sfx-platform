-- Estate. Return only object names found in high-cost statements, with aggregate counters.
-- A name match is a lead. It does not prove which rows went over the wire.
WITH costly AS (
 SELECT TOP (40) query_hash,sql_handle,statement_start_offset,statement_end_offset,
  execution_count,total_rows,total_worker_time
 FROM sys.dm_exec_query_stats WHERE last_execution_time>DATEADD(minute,-15,SYSUTCDATETIME())
 ORDER BY total_worker_time DESC
), fragments AS (
 SELECT c.*,LOWER(REPLACE(REPLACE(SUBSTRING(t.text,1+c.statement_start_offset/2,
  (CASE c.statement_end_offset WHEN -1 THEN DATALENGTH(t.text) ELSE c.statement_end_offset END
  -c.statement_start_offset)/2+1),'[',''),']','')) AS fragment
 FROM costly c CROSS APPLY sys.dm_exec_sql_text(c.sql_handle) t
 WHERE t.objectid IS NULL AND (t.dbid IS NULL OR t.dbid=DB_ID())
)
SELECT DISTINCT CONVERT(varchar(18),f.query_hash,1) AS query_hash,f.execution_count,f.total_rows,
 s.name AS schema_name,o.name AS object_name
FROM fragments f
CROSS APPLY STRING_SPLIT(TRANSLATE(f.fragment,CHAR(9)+CHAR(10)+CHAR(13)+'(),;=',SPACE(8)),' ') part
JOIN sys.objects o ON o.name COLLATE DATABASE_DEFAULT=PARSENAME(part.value,1) COLLATE DATABASE_DEFAULT
JOIN sys.schemas s ON s.schema_id=o.schema_id AND s.name COLLATE DATABASE_DEFAULT=PARSENAME(part.value,2) COLLATE DATABASE_DEFAULT
WHERE o.type IN ('U','V','FN','IF','TF','P')
ORDER BY query_hash,object_name
