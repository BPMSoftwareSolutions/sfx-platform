-- Database: sfx-identity. Read-only. Exact request pictured by the owner.
SET NOCOUNT ON;
DECLARE @run varchar(128)='036ff7e4-b3f0-0745-6d72-3e992b40c243';
SELECT r.run_id,r.capability_id AS enclosing_capability,r.principal_id,r.admitted_at,
 c.completed_at,c.trace_complete,c.latest_cursor,
 CONVERT(decimal(18,6),DATEDIFF_BIG(microsecond,r.admitted_at,c.completed_at)/1000000.0) AS admission_to_retained_completion_seconds,
 JSON_VALUE(c.run_json,'$.state') AS run_state,
 JSON_VALUE(c.output_json,'$.conversationId') AS conversation_id,
 JSON_VALUE(c.output_json,'$.objective') AS objective,
 JSON_VALUE(c.output_json,'$.pursuitDisposition') AS pursuit_disposition,
 TRY_CONVERT(int,JSON_VALUE(c.output_json,'$.turnCount')) AS objective_turn_count,
 JSON_QUERY(c.output_json,'$.turns') AS business_turns,
 (SELECT x.value FROM OPENJSON(c.output_json) x WHERE x.[key]=N'reply') AS delivered_reply
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id
WHERE r.run_id=@run;
