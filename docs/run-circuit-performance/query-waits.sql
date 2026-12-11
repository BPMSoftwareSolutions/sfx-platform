-- Estate, after the drawing pass. Preserve interval boundaries and plan identity.
SELECT actual_state_desc,wait_stats_capture_mode_desc FROM sys.database_query_store_options
GO
SELECT TOP (30) OBJECT_NAME(q.object_id) reader,p.plan_id,w.wait_category_desc,
 MIN(i.start_time) first_interval,MAX(i.end_time) last_interval,SUM(w.total_query_wait_time_ms) wait_ms
FROM sys.query_store_wait_stats w JOIN sys.query_store_plan p ON p.plan_id=w.plan_id
JOIN sys.query_store_query q ON q.query_id=p.query_id
JOIN sys.query_store_runtime_stats_interval i ON i.runtime_stats_interval_id=w.runtime_stats_interval_id
WHERE i.end_time>DATEADD(minute,-30,SYSUTCDATETIME()) AND q.object_id IN
 (OBJECT_ID('analysis.read_capability_details'),OBJECT_ID('analysis.read_capability_details_document'),
 OBJECT_ID('analysis.circuit_detail_sets'),OBJECT_ID('analysis.circuit_scenario'),OBJECT_ID('analysis.read_circuit_projection'))
GROUP BY q.object_id,p.plan_id,w.wait_category_desc ORDER BY wait_ms DESC
GO
SELECT SYSUTCDATETIME() sampled_at,COUNT(*) samples,AVG(avg_cpu_percent) avg_cpu,
 AVG(avg_data_io_percent) avg_io,SUM(CASE WHEN avg_cpu_percent>=95 THEN 1 ELSE 0 END) saturated
FROM sys.dm_db_resource_stats
GO
SELECT TOP (20) LEFT(stamp,12) stamp,COUNT(*) parts,MIN(stored_at) earliest,MAX(stored_at) latest
FROM analysis.circuit_projection_cache GROUP BY stamp ORDER BY latest DESC
