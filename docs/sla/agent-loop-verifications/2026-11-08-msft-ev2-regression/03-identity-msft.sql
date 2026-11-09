SET NOCOUNT ON;
SELECT (SELECT TOP(60) r.run_id runId,r.capability_id capabilityId,r.admitted_at admittedAt,c.completed_at completedAt,c.trace_complete traceComplete,
JSON_QUERY(c.run_json) run,JSON_VALUE(d.j,'$.conversationId') conversationId,
JSON_VALUE(d.j,'$.objective') objective,JSON_VALUE(d.j,'$.pursuitDisposition') pursuitDisposition,
JSON_VALUE(d.j,'$.reply') reply,JSON_QUERY(d.j,'$.turns') turns
FROM evidence.run r LEFT JOIN evidence.run_completion c ON c.run_id=r.run_id
CROSS APPLY (SELECT CASE WHEN ISJSON(c.output_json)=1 THEN c.output_json ELSE N'{}' END) d(j)
WHERE r.capability_id=N'request-capability-from-objective-v3' AND r.admitted_at >= '2026-10-08'
AND JSON_VALUE(d.j,'$.objective') LIKE N'%MSFT%'
ORDER BY r.admitted_at DESC FOR JSON PATH) value;
