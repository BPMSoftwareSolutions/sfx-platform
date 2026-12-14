SET NOCOUNT ON;
DECLARE @principal uniqueidentifier = TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId'));
DECLARE @project nvarchar(4000) = JSON_VALUE(@input, '$.projectId');
IF @principal IS NULL OR @project IS NULL OR LEN(@project) > 80
BEGIN
    SELECT (SELECT @project AS projectId, CAST(NULL AS nvarchar(80)) AS conversationId, JSON_QUERY(N'[]') AS changes FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
    RETURN;
END;
DECLARE @mine TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, arranges bit NOT NULL, admitted_at datetimeoffset(7) NOT NULL);
INSERT @mine(run_id, arranges, admitted_at)
SELECT run_id, CASE WHEN capability_id = N'arrange-agent-conversation' THEN 1 ELSE 0 END, admitted_at
FROM evidence.run WHERE principal_id = @principal AND capability_id IN (N'send-agent-message', N'arrange-agent-conversation');
DECLARE @edit TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, conversation_id nvarchar(80) NOT NULL, admitted_at datetimeoffset(7) NOT NULL);
INSERT @edit(run_id, conversation_id, admitted_at)
SELECT m.run_id, LEFT(JSON_VALUE(c.output_json, '$.conversationId'), 80), m.admitted_at
FROM @mine AS m JOIN evidence.run_completion AS c ON c.run_id = m.run_id
WHERE m.arranges = 0 AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT'
  AND JSON_VALUE(c.output_json, '$.as') = N'edit' AND JSON_VALUE(c.output_json, '$.conversationId') IS NOT NULL;
DECLARE @conversation nvarchar(80) = (
    SELECT TOP (1) o.conversation_id
    FROM (SELECT run_id, conversation_id, admitted_at, ROW_NUMBER() OVER (PARTITION BY conversation_id ORDER BY admitted_at, run_id) AS n FROM @edit) AS o
    JOIN evidence.run_completion AS c ON c.run_id = o.run_id
    OUTER APPLY (SELECT TOP (1) 1 AS moved, JSON_VALUE(a.output_json, '$.changes.project') AS project
                 FROM @mine AS m JOIN evidence.run_completion AS a ON a.run_id = m.run_id
                 WHERE m.arranges = 1 AND JSON_VALUE(a.output_json, '$.status') = N'KEPT' AND JSON_VALUE(a.output_json, '$.conversationId') = o.conversation_id
                   AND EXISTS (SELECT 1 FROM OPENJSON(a.output_json, '$.changes') WHERE [key] = N'project')
                 ORDER BY m.admitted_at DESC, m.run_id DESC) AS placed
    WHERE o.n = 1 AND CASE WHEN placed.moved = 1 THEN placed.project ELSE JSON_VALUE(c.output_json, '$.project') END = @project
    ORDER BY o.admitted_at, o.run_id);
DECLARE @line TABLE(n int NOT NULL PRIMARY KEY, run_id varchar(128) NOT NULL, i int NOT NULL, [file] nvarchar(200) NOT NULL, whole bit NOT NULL);
INSERT @line(n, run_id, i, [file], whole)
SELECT ROW_NUMBER() OVER (ORDER BY e.admitted_at, e.run_id, CONVERT(int, l.[key])), e.run_id, CONVERT(int, l.[key]), LEFT(JSON_VALUE(l.[value], '$.change.file'), 200),
       CASE WHEN JSON_QUERY(l.[value], '$.change.write') IS NOT NULL OR JSON_VALUE(l.[value], '$.change.drop') = 'true' THEN 1 ELSE 0 END
FROM @edit AS e JOIN evidence.run_completion AS c ON c.run_id = e.run_id CROSS APPLY OPENJSON(c.output_json, '$.turn.lines') AS l
WHERE e.conversation_id = @conversation AND JSON_VALUE(l.[value], '$.kind') = N'edit' AND JSON_VALUE(l.[value], '$.change.file') IS NOT NULL;
SELECT (
    SELECT @project AS projectId, @conversation AS conversationId,
           JSON_QUERY(COALESCE((
               SELECT N'[' + STRING_AGG(CONVERT(nvarchar(max), x.change), N',') WITHIN GROUP (ORDER BY k.n) + N']'
               FROM @line AS k
               JOIN evidence.run_completion AS c ON c.run_id = k.run_id
               CROSS APPLY (SELECT JSON_QUERY(l.[value], '$.change') AS change FROM OPENJSON(c.output_json, '$.turn.lines') AS l WHERE l.[key] = CONVERT(nvarchar(10), k.i)) AS x
               WHERE k.n >= COALESCE((SELECT MAX(w.n) FROM @line AS w WHERE w.[file] = k.[file] AND w.whole = 1), 0)), N'[]')) AS changes
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
) AS value;
