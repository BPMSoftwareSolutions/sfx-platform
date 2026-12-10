-- Include replacement plans for the frequent mechanic and graph reads.
-- Compare surviving plans by hash and creation time. A replacement supplies only a lower bound.
SELECT SYSUTCDATETIME() AS sampled_at,CONVERT(varchar(18),query_hash,1) AS query_hash,
 creation_time,last_execution_time,execution_count,total_rows,total_worker_time AS worker_us,
 total_elapsed_time AS elapsed_us
FROM sys.dm_exec_query_stats
WHERE query_hash IN (0x19FA953BA8AF12C5,0xD9E68203075C14FF,0xB5A751B401173051)
ORDER BY query_hash,creation_time
