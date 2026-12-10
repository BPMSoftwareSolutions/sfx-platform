-- follow-agent-conversations: the caller's conversations' live stream (GET /sfx/v1/conversation-events), as server-sent
-- events, through the declared sql-database-reader on the identity database. Read only.
--
-- Every occurrence the caller's agent commands kept after the stream's cursor, in the order they were kept:
--   turn          a turn of the open conversation (@input.conversationId) as its read draws it, its lines sent as lines
--   line          each of that turn's lines, with the seconds it worked and its run, as the read merges them
--   conversation  each conversation an occurrence changed: its title, as the list names it, and whether it works
--   project       a project the caller created, identified by its retained creation run
-- then `live`, whose ID is the cursor the stream resumes after. An event's ID is <microseconds since 2026-01-01 UTC at
-- which its occurrence was kept>.<run>.<n>. The cursor trails the present by 5 s, so an occurrence whose completion is
-- written after the instant it names is still sent; one sent twice changes nothing (the stream's contract).
-- Without a cursor nothing older than that is replayed: the page has just read the conversation and the list.
--
-- The answer is one JSON value: {status: OK, body} where body is the event stream's text, its retry interval first
-- (2 s while one of the caller's conversation turns works, else 8 s), or {status: INVALID} for an unreadable request.
SET NOCOUNT ON;
DECLARE @principal uniqueidentifier = TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId'));
DECLARE @conversation nvarchar(4000) = NULLIF(JSON_VALUE(@input, '$.conversationId'), N'');
DECLARE @after nvarchar(4000) = NULLIF(JSON_VALUE(@input, '$.after'), N'');
DECLARE @epoch datetime2(7) = '2026-01-01T00:00:00';
DECLARE @lag bigint = 5000000;
DECLARE @now bigint = DATEDIFF_BIG(microsecond, @epoch, SYSUTCDATETIME());
DECLARE @d1 int = CHARINDEX(N'.', COALESCE(@after, N''));
DECLARE @d2 int = CASE WHEN @d1 > 0 THEN CHARINDEX(N'.', @after, @d1 + 1) ELSE 0 END;
DECLARE @at bigint = CASE WHEN @d1 > 1 AND LEFT(@after, @d1 - 1) NOT LIKE N'%[^0-9]%' THEN TRY_CONVERT(bigint, LEFT(@after, @d1 - 1)) END;
DECLARE @ar varchar(128) = CASE WHEN @d2 > @d1 AND @d2 - @d1 - 1 <= 128 THEN SUBSTRING(@after, @d1 + 1, @d2 - @d1 - 1) END;
DECLARE @an int = CASE WHEN @d2 > 0 AND SUBSTRING(@after, @d2 + 1, 12) NOT LIKE N'%[^0-9]%' THEN TRY_CONVERT(int, SUBSTRING(@after, @d2 + 1, 12)) END;
IF @principal IS NULL OR LEN(@conversation) > 80 OR LEN(@after) > 200
   OR (@after IS NOT NULL AND (@at IS NULL OR @ar IS NULL OR @an IS NULL))
BEGIN
    SELECT N'{"status":"INVALID"}' AS value;
    RETURN;
END;
IF @after IS NULL SELECT @at = @now - @lag, @ar = '', @an = 0;
DECLARE @cursor nvarchar(200) = CASE WHEN @at >= @now - @lag THEN CONCAT(@at, N'.', @ar, N'.', @an) ELSE CONCAT(@now - @lag, N'..0') END;

DECLARE @kept TABLE(
    run_id varchar(128) NOT NULL PRIMARY KEY,
    capability_id nvarchar(512) NOT NULL,
    admitted_at datetimeoffset(7) NOT NULL,
    t bigint NOT NULL,
    seconds decimal(19, 3) NOT NULL,
    conversation_id nvarchar(80) NULL,
    output_json nvarchar(max) NOT NULL);
INSERT @kept(run_id, capability_id, admitted_at, t, seconds, conversation_id, output_json)
SELECT r.run_id, r.capability_id, r.admitted_at,
       DATEDIFF_BIG(microsecond, @epoch, CAST(SWITCHOFFSET(c.completed_at, '+00:00') AS datetime2(7))),
       CAST(CASE WHEN c.completed_at > r.admitted_at
                 THEN DATEDIFF_BIG(millisecond, r.admitted_at, c.completed_at) / 1000.0 ELSE 0 END AS decimal(19, 3)),
       o.conversation_id, c.output_json
FROM evidence.run AS r
JOIN evidence.run_completion AS c ON c.run_id = r.run_id
CROSS APPLY OPENJSON(c.output_json) WITH (
    contract_id nvarchar(100) '$.contractId',
    status nvarchar(32) '$.status',
    conversation_id nvarchar(80) '$.conversationId') AS o
WHERE r.principal_id = @principal
  AND r.capability_id IN (N'send-agent-message', N'arrange-agent-conversation', N'withdraw-agent-message',
                          N'stop-agent-turn', N'resume-agent-turn', N'read-code-into-circuit')
  AND o.contract_id = N'agent-occurrence.v1' AND o.status = N'KEPT'
  AND (o.conversation_id IS NOT NULL OR (r.capability_id=N'arrange-agent-conversation'
       AND JSON_VALUE(c.output_json,'$.project.name') IS NOT NULL))
  AND c.completed_at >= TODATETIMEOFFSET(DATEADD(second, CAST(@at / 1000000 AS int) - 1, @epoch), '+00:00');
DELETE @kept WHERE NOT (t > @at OR (t = @at AND run_id >= @ar));

DECLARE @events TABLE(t bigint NOT NULL, r varchar(128) NOT NULL, n int NOT NULL, event nvarchar(20) NOT NULL, data nvarchar(max) NOT NULL);
INSERT @events(t, r, n, event, data)
SELECT k.t, k.run_id, 0, N'project',
       (SELECT k.run_id AS projectId, JSON_VALUE(k.output_json,'$.project.name') AS name,
               JSON_VALUE(k.output_json,'$.project.color') AS color FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
FROM @kept k WHERE k.conversation_id IS NULL;
-- The open conversation's turns, as read-agent-conversation draws each, without their lines.
INSERT @events(t, r, n, event, data)
SELECT k.t, k.run_id, 0, N'turn',
       (SELECT k.conversation_id AS conversationId,
               JSON_QUERY((SELECT m.turn_id AS turnId, m.message_id AS messageId, m.text AS text,
                                  JSON_QUERY(k.output_json, '$.attach') AS attach,
                                  CONVERT(nvarchar(27), CAST(SWITCHOFFSET(k.admitted_at, '+00:00') AS datetime2(7)), 126) + N'Z' AS startedAt,
                                  m.state AS state, k.seconds AS elapsed,
                                  CAST(NULL AS nvarchar(1)) AS status, CAST(NULL AS nvarchar(1)) AS stop,
                                  JSON_QUERY(N'[]') AS steers, JSON_QUERY(N'[]') AS lines
                           FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)) AS turn
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)
FROM @kept AS k
CROSS APPLY OPENJSON(k.output_json) WITH (
    turn_id nvarchar(80) '$.turn.turnId',
    message_id nvarchar(80) '$.messageId',
    text nvarchar(max) '$.text',
    state nvarchar(20) '$.turn.state') AS m
WHERE k.capability_id = N'send-agent-message' AND k.conversation_id = @conversation;
-- Each of those turns' lines, with the seconds the turn worked and its run, as the read merges them.
INSERT @events(t, r, n, event, data)
SELECT k.t, k.run_id, 1 + CAST(l.[key] AS int), N'line',
       (SELECT k.conversation_id AS conversationId, JSON_VALUE(k.output_json, '$.turn.turnId') AS turnId,
               JSON_QUERY(JSON_MODIFY(JSON_MODIFY(l.value, '$.at', k.seconds), '$.run', k.run_id)) AS line
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)
FROM @kept AS k
CROSS APPLY OPENJSON(k.output_json, '$.turn.lines') AS l
WHERE k.capability_id = N'send-agent-message' AND k.conversation_id = @conversation AND l.type = 5;
-- Each conversation an occurrence changed, for the list: its title as list-agent-conversations names it.
DECLARE @named TABLE(
    run_id varchar(128) NOT NULL PRIMARY KEY,
    capability_id nvarchar(512) NOT NULL,
    admitted_at datetimeoffset(7) NOT NULL,
    conversation_id nvarchar(80) NOT NULL,
    output_json nvarchar(max) NOT NULL);
INSERT @named(run_id, capability_id, admitted_at, conversation_id, output_json)
SELECT r.run_id, r.capability_id, r.admitted_at, o.conversation_id, c.output_json
FROM evidence.run AS r
JOIN evidence.run_completion AS c ON c.run_id = r.run_id
CROSS APPLY OPENJSON(c.output_json) WITH (
    contract_id nvarchar(100) '$.contractId',
    status nvarchar(32) '$.status',
    conversation_id nvarchar(80) '$.conversationId') AS o
WHERE r.principal_id = @principal
  AND r.capability_id IN (N'send-agent-message', N'arrange-agent-conversation', N'read-code-into-circuit')
  AND o.contract_id = N'agent-occurrence.v1' AND o.status = N'KEPT'
  AND o.conversation_id IN (SELECT conversation_id FROM @kept);
INSERT @events(t, r, n, event, data)
SELECT k.t, k.run_id, 100000, N'conversation',
       (SELECT k.conversation_id AS conversationId, COALESCE(named.title, opened.title) AS title, CAST(0 AS bit) AS working,
               CASE WHEN placed.moved=1 THEN placed.project ELSE opened.project END AS project
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES)
FROM @kept AS k
OUTER APPLY (SELECT TOP (1) CASE WHEN LEN(x.text) > 80 THEN LEFT(x.text, 79) + N'…' ELSE x.text END AS title,
                    JSON_VALUE(s.output_json,'$.project') AS project
             FROM @named AS s
             CROSS APPLY OPENJSON(s.output_json) WITH (text nvarchar(max) '$.text') AS x
             WHERE s.conversation_id = k.conversation_id AND s.capability_id IN (N'send-agent-message',N'read-code-into-circuit')
             ORDER BY s.admitted_at, s.run_id) AS opened
OUTER APPLY (SELECT TOP (1) 1 AS moved, JSON_VALUE(s.output_json,'$.changes.project') AS project
             FROM @named AS s
             WHERE s.conversation_id=k.conversation_id AND s.capability_id=N'arrange-agent-conversation'
               AND EXISTS (SELECT 1 FROM OPENJSON(s.output_json,'$.changes') WHERE [key]=N'project')
             ORDER BY s.admitted_at DESC,s.run_id DESC) AS placed
OUTER APPLY (SELECT TOP (1) JSON_VALUE(s.output_json, '$.changes.title') AS title
             FROM @named AS s
             WHERE s.conversation_id = k.conversation_id AND s.capability_id = N'arrange-agent-conversation'
               AND EXISTS (SELECT 1 FROM OPENJSON(s.output_json, '$.changes') WHERE [key] = N'title')
             ORDER BY s.admitted_at DESC, s.run_id DESC) AS named
WHERE EXISTS (SELECT 1 FROM @named AS s WHERE s.conversation_id = k.conversation_id
              AND s.capability_id IN (N'send-agent-message',N'read-code-into-circuit'));

-- 2 s while one of the caller's turns works (a message admitted in the last 30 minutes and not yet kept), else 8 s.
DECLARE @retry int = CASE WHEN EXISTS (
    SELECT 1 FROM evidence.run AS r
    WHERE r.principal_id = @principal AND r.capability_id = N'send-agent-message'
      AND r.admitted_at > DATEADD(minute, -30, SYSDATETIMEOFFSET())
      AND NOT EXISTS (SELECT 1 FROM evidence.run_completion AS c WHERE c.run_id = r.run_id)) THEN 2000 ELSE 8000 END;
DECLARE @nl nchar(1) = NCHAR(10);
DECLARE @frames nvarchar(max) = COALESCE((
    SELECT STRING_AGG(CAST(CONCAT(N'id: ', e.t, N'.', e.r, N'.', e.n, @nl, N'event: ', e.event, @nl, N'data: ',
                                  REPLACE(REPLACE(e.data, NCHAR(13), N''), NCHAR(10), N''), @nl, @nl) AS nvarchar(max)), N'')
           WITHIN GROUP (ORDER BY e.t, e.r, e.n)
    FROM @events AS e
    WHERE e.t > @at OR (e.t = @at AND (e.r > @ar OR (e.r = @ar AND e.n > @an)))), N'');
SELECT (SELECT N'OK' AS status,
               CONCAT(CAST(N'retry: ' AS nvarchar(max)), @retry, @nl, @nl, @frames,
                      N'id: ', @cursor, @nl, N'event: live', @nl, N'data: {}', @nl, @nl) AS body
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
