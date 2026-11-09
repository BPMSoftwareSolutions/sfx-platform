-- Q05 Every OV3 run admitted since 2026-10-22 (first objective-pursuit.v1 output) with its
-- retained outcome: run state, pursuit disposition, turn count, call outcomes and a compact
-- per-turn record (action, capability, blocked code, status, disposition).
-- Database: identity (sfx-identity). Read-only; RCSI is on, so readers do not block writers.
SET NOCOUNT ON;
SET LOCK_TIMEOUT 5000;
SELECT r.run_id,
       r.admitted_at,
       c.completed_at,
       CONVERT(int, c.trace_complete) AS trace_complete,
       JSON_VALUE(c.run_json, '$.state') AS run_state,
       TRY_CONVERT(int, JSON_VALUE(c.run_json, '$.exitCode')) AS exit_code,
       JSON_VALUE(o.j, '$.contractId') AS output_contract,
       JSON_VALUE(o.j, '$.conversationId') AS conversation_id,
       LEFT(JSON_VALUE(o.j, '$.objective'), 300) AS objective,
       JSON_VALUE(o.j, '$.pursuitDisposition') AS pursuit_disposition,
       JSON_VALUE(o.j, '$.disposition') AS disposition,
       JSON_VALUE(o.j, '$.objectiveFulfillment') AS objective_fulfillment,
       TRY_CONVERT(int, JSON_VALUE(o.j, '$.turnCount')) AS turn_count,
       TRY_CONVERT(int, JSON_VALUE(o.j, '$.callsFailed')) AS calls_failed,
       TRY_CONVERT(int, JSON_VALUE(o.j, '$.callsDeviated')) AS calls_deviated,
       LEN((SELECT x.value FROM OPENJSON(o.j) x WHERE x.[key] = 'reply')) AS reply_chars,
       LEFT((SELECT x.value FROM OPENJSON(o.j) x WHERE x.[key] = 'reply'), 240) AS reply_head,
       (SELECT TRY_CONVERT(int, JSON_VALUE(t.value, '$.turn')) AS turn,
               JSON_VALUE(t.value, '$.action') AS action,
               JSON_VALUE(t.value, '$.capability') AS capability,
               JSON_VALUE(t.value, '$.blocked') AS blocked,
               JSON_VALUE(t.value, '$.status') AS status,
               JSON_VALUE(t.value, '$.disposition') AS disposition
          FROM OPENJSON(o.j, '$.turns') t
          ORDER BY TRY_CONVERT(int, t.[key])
          FOR JSON PATH) AS turns
FROM evidence.run r
LEFT JOIN evidence.run_completion c ON c.run_id = r.run_id
CROSS APPLY (SELECT CASE WHEN ISJSON(c.output_json) = 1 THEN c.output_json ELSE N'{}' END) o(j)
WHERE r.capability_id = N'request-capability-from-objective-v3'
  AND r.admitted_at >= '2026-10-22'
ORDER BY r.admitted_at, r.run_id;
