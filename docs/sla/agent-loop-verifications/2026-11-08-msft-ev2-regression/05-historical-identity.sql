SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT r.run_id runId,r.capability_id capabilityId,r.admitted_at admittedAt,c.completed_at completedAt,c.trace_complete traceComplete,
JSON_QUERY(c.run_json) run,JSON_QUERY(c.output_json) output
FROM evidence.run r LEFT JOIN evidence.run_completion c ON c.run_id=r.run_id
WHERE r.admitted_at >= '2026-11-02T01:05:00' AND r.admitted_at < '2026-11-02T01:06:00'
AND r.capability_id=N'request-capability-from-objective-v3'
ORDER BY r.admitted_at FOR JSON PATH) value;
