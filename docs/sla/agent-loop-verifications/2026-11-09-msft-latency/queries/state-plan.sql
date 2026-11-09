-- Read-only. Data source: sfx-estate-database
SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_state_assert_v1')) definition_text,
(SELECT TOP(1) CONVERT(nvarchar(max),p.query_plan) FROM sys.dm_exec_procedure_stats s CROSS APPLY sys.dm_exec_query_plan(s.plan_handle) p
WHERE s.database_id=DB_ID() AND s.object_id=OBJECT_ID(N'analysis.objective_loop_state_assert_v1') ORDER BY s.last_execution_time DESC) cached_plan_xml,
JSON_QUERY((SELECT i.name,i.is_unique,i.type_desc,ic.key_ordinal,c.name column_name FROM sys.indexes i
JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
WHERE i.object_id=OBJECT_ID(N'source.content_object') ORDER BY i.index_id,ic.key_ordinal FOR JSON PATH)) content_indexes
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
