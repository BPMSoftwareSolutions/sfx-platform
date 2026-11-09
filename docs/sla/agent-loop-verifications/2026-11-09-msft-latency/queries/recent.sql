-- Read-only. Data source: sfx-identity-database
SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT TOP(12) r.run_id,r.admitted_at,c.completed_at,CONVERT(int,c.trace_complete) trace_complete,
JSON_VALUE(c.run_json,'$.state') run_state,JSON_VALUE(c.output_json,'$.conversationId') conversation_id,
JSON_VALUE(c.output_json,'$.objective') objective,JSON_VALUE(c.output_json,'$.pursuitDisposition') pursuit_disposition,
JSON_VALUE(c.output_json,'$.turnCount') turn_count,JSON_VALUE(c.output_json,'$.reply') reply,
JSON_QUERY(c.output_json,'$.turns') turns
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id
WHERE r.capability_id=N'request-capability-from-objective-v3' AND r.admitted_at>='2026-11-09T12:00:00'
AND ISJSON(c.output_json)=1 AND JSON_VALUE(c.output_json,'$.objective') LIKE N'%MSFT%'
ORDER BY r.admitted_at DESC FOR JSON PATH) value;
