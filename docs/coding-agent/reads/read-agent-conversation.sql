SET NOCOUNT ON;
DECLARE @principal uniqueidentifier = TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId'));
DECLARE @conversation nvarchar(4000) = JSON_VALUE(@input, '$.conversationId');
IF @principal IS NULL OR @conversation IS NULL OR LEN(@conversation) > 80
BEGIN
    SELECT (SELECT @conversation AS conversationId, CAST(NULL AS nvarchar(200)) AS title,
                   JSON_QUERY(N'[]') AS occurrences
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
    RETURN;
END;
DECLARE @kept TABLE(
    n int NOT NULL PRIMARY KEY,
    run_id varchar(128) NOT NULL,
    capability_id nvarchar(512) NOT NULL,
    admitted_at datetimeoffset(7) NOT NULL,
    completed_at datetimeoffset(7) NOT NULL,
    output_json nvarchar(max) NOT NULL);
INSERT @kept(n, run_id, capability_id, admitted_at, completed_at, output_json)
SELECT ROW_NUMBER() OVER (ORDER BY r.admitted_at, r.run_id),
       r.run_id, r.capability_id, r.admitted_at, c.completed_at, c.output_json
FROM evidence.run AS r
JOIN evidence.run_completion AS c ON c.run_id = r.run_id
WHERE r.principal_id = @principal
  AND r.capability_id IN (N'send-agent-message', N'read-code-into-circuit', N'arrange-agent-conversation',
                          N'withdraw-agent-message', N'stop-agent-turn', N'resume-agent-turn')
  AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT'
  AND JSON_VALUE(c.output_json, '$.conversationId') = @conversation;
IF NOT EXISTS (SELECT 1 FROM @kept WHERE capability_id IN (N'send-agent-message', N'read-code-into-circuit'))
    DELETE @kept;
SELECT (
    SELECT @conversation AS conversationId,
           COALESCE(
               (SELECT TOP (1) JSON_VALUE(k.output_json, '$.changes.title')
                FROM @kept AS k
                WHERE k.capability_id = N'arrange-agent-conversation'
                  AND EXISTS (SELECT 1 FROM OPENJSON(k.output_json, '$.changes') WHERE [key] = N'title')
                ORDER BY k.n DESC),
               (SELECT TOP (1) CASE WHEN LEN(t.text) > 80 THEN LEFT(t.text, 79) + N'…' ELSE t.text END
                FROM @kept AS k
                CROSS APPLY OPENJSON(k.output_json) WITH (text nvarchar(max) '$.text') AS t
                WHERE k.capability_id IN (N'send-agent-message', N'read-code-into-circuit')
                ORDER BY k.n)) AS title,
           JSON_QUERY(COALESCE((
               SELECT k.run_id AS runId, k.capability_id AS capabilityId,
                      CONVERT(nvarchar(27), CAST(SWITCHOFFSET(k.admitted_at, '+00:00') AS datetime2(7)), 126) + N'Z' AS admittedAt,
                      CONVERT(nvarchar(27), CAST(SWITCHOFFSET(k.completed_at, '+00:00') AS datetime2(7)), 126) + N'Z' AS completedAt,
                      CAST(CASE WHEN k.completed_at > k.admitted_at
                                THEN DATEDIFF_BIG(millisecond, k.admitted_at, k.completed_at) / 1000.0
                                ELSE 0 END AS decimal(19, 3)) AS seconds,
                      JSON_QUERY(CASE WHEN k.capability_id = N'read-code-into-circuit'
                                      THEN JSON_MODIFY(k.output_json, '$.program', NULL)
                                      ELSE k.output_json END) AS occurrence
               FROM @kept AS k
               ORDER BY k.n
               FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS occurrences
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
) AS value;