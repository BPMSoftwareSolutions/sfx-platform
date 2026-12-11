-- Run in each database through execute-estate-sql in the API catalogue.
-- Compare snapshots only for a plan whose cached_time has not changed.
SELECT SYSUTCDATETIME() AS sampled_at, DB_NAME() AS database_name,
       OBJECT_SCHEMA_NAME(object_id) AS schema_name, OBJECT_NAME(object_id) AS procedure_name,
       CONVERT(varchar(130), plan_handle, 1) AS plan_id, cached_time, last_execution_time,
       execution_count, total_elapsed_time AS elapsed_us, total_worker_time AS worker_us,
       total_logical_reads, total_physical_reads, total_logical_writes
FROM sys.dm_exec_procedure_stats
WHERE database_id = DB_ID()
  AND object_id IN (OBJECT_ID('analysis.read_capability_details_document'),
                    OBJECT_ID('analysis.read_capability_details'),
                    OBJECT_ID('analysis.read_live_scenario_circuit'),
                    OBJECT_ID('analysis.read_circuit_projection'),
                    OBJECT_ID('analysis.circuit_projection_stamp'),
                    OBJECT_ID('analysis.circuit_projection_part'),
                    OBJECT_ID('analysis.circuit_detail_sets'),
                    OBJECT_ID('analysis.circuit_detail_document'),
                    OBJECT_ID('analysis.circuit_scenario'),
                    OBJECT_ID('identity.resolve_api_session'),
                    OBJECT_ID('evidence.stage_run_output'),
                    OBJECT_ID('evidence.complete_staged_run'))
ORDER BY schema_name, procedure_name, cached_time
