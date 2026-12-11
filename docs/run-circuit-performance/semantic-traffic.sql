-- Match only known declaration kinds and column names. Never return SQL text or values.
WITH kinds AS (
 SELECT object_kind,COUNT_BIG(*) AS definitions,SUM(CONVERT(bigint,DATALENGTH(definition_json))) AS json_bytes
 FROM analysis.v_selected_semantic_definition GROUP BY object_kind
), statement_body AS (
 SELECT TOP (1) SUBSTRING(t.text,s.statement_start_offset/2+1,
  (CASE s.statement_end_offset WHEN -1 THEN DATALENGTH(t.text) ELSE s.statement_end_offset END-s.statement_start_offset)/2+1) AS fragment,
  s.execution_count,s.total_rows
 FROM sys.dm_exec_query_stats s CROSS APPLY sys.dm_exec_sql_text(s.sql_handle) t
 WHERE s.query_hash=0x19FA953BA8AF12C5 ORDER BY s.last_execution_time DESC
)
SELECT k.object_kind,k.definitions,k.json_bytes,
 CASE WHEN CHARINDEX(QUOTENAME(k.object_kind,CHAR(39)) COLLATE DATABASE_DEFAULT,b.fragment COLLATE DATABASE_DEFAULT)>0 THEN 1 ELSE 0 END AS named_kind,
 CASE WHEN CHARINDEX('definition_json',b.fragment)>0 THEN 1 ELSE 0 END AS mentions_json,
 CASE WHEN CHARINDEX('definition_json',LEFT(LOWER(b.fragment),CHARINDEX('from',LOWER(b.fragment))))>0 THEN 1 ELSE 0 END AS selects_json,
 b.execution_count,b.total_rows
FROM kinds k CROSS JOIN statement_body b ORDER BY k.definitions DESC
