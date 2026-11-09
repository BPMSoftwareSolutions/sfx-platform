-- Read-only. Data source: sfx-estate-database
SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT JSON_QUERY((SELECT TOP(20) OBJECT_SCHEMA_NAME(object_id,database_id)+N'.'+OBJECT_NAME(object_id,database_id) module,
execution_count,total_elapsed_time,total_worker_time,total_logical_reads,last_elapsed_time,last_execution_time
FROM sys.dm_exec_procedure_stats WHERE database_id=DB_ID() AND OBJECT_SCHEMA_NAME(object_id,database_id)=N'analysis' AND OBJECT_NAME(object_id,database_id) LIKE N'objective[_]%'
ORDER BY total_elapsed_time DESC FOR JSON PATH)) procedures,
JSON_QUERY((SELECT TOP(20) OBJECT_SCHEMA_NAME(object_id,database_id)+N'.'+OBJECT_NAME(object_id,database_id) module,
execution_count,total_elapsed_time,total_worker_time,total_logical_reads,last_elapsed_time,last_execution_time
FROM sys.dm_exec_function_stats WHERE database_id=DB_ID() AND OBJECT_SCHEMA_NAME(object_id,database_id)=N'analysis' AND OBJECT_NAME(object_id,database_id) LIKE N'objective[_]%'
ORDER BY total_elapsed_time DESC FOR JSON PATH)) functions
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value;
