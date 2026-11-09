-- Database: sfx-identity. Read-only. Optional reproduction input for prepare-trace.mjs.
-- Returns one JSON cell. Save its complete value as UTF-8 JSON, without CSV quoting.
-- content is base64 Brotli, NOT gzip. SQL DECOMPRESS does not decode it.
-- The ready-to-run 03 script already includes the needed decoded projections.
SET NOCOUNT ON;
DECLARE @run varchar(128)='036ff7e4-b3f0-0745-6d72-3e992b40c243';
SELECT (SELECT run_id,first_cursor,last_cursor,record_count,
 LOWER(CONVERT(varchar(64),content_digest,2)) AS content_digest,content
 FROM evidence.run_trace_chunk WHERE run_id=@run
 ORDER BY first_cursor FOR JSON PATH) AS value;
