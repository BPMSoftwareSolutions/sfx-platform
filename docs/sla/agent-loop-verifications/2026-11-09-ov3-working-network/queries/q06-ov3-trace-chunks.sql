-- Q06 Native run traces for the same OV3 runs as Q05.
-- Database: identity (sfx-identity). Read-only.
-- content is a Brotli-compressed JSON array of run events (verified by content_digest =
-- SHA-256(content)). analyze/decode-traces.mjs decodes it offline; the raw export is
-- not committed (about 174 MB compressed); this query regenerates it.
SET NOCOUNT ON;
SET LOCK_TIMEOUT 5000;
SELECT t.run_id,
       t.first_cursor,
       t.last_cursor,
       t.record_count,
       LOWER(CONVERT(varchar(64), t.content_digest, 2)) AS content_digest,
       CASE WHEN HASHBYTES('SHA2_256', t.content) = t.content_digest THEN 1 ELSE 0 END AS content_verified,
       t.content
FROM evidence.run_trace_chunk t
JOIN evidence.run r ON r.run_id = t.run_id
WHERE r.capability_id = N'request-capability-from-objective-v3'
  AND r.admitted_at >= '2026-10-22'
ORDER BY t.run_id, t.first_cursor;
