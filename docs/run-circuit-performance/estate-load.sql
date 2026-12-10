-- Estate database, through execute-estate-sql in the API catalogue.
SELECT end_time, avg_cpu_percent, avg_data_io_percent, avg_log_write_percent, avg_memory_usage_percent
FROM sys.dm_db_resource_stats
WHERE end_time >= DATEADD(hour, -1, SYSUTCDATETIME())
ORDER BY end_time
