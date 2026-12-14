SET NOCOUNT ON;
DECLARE @principal uniqueidentifier = TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input, '$.principalId'));
DECLARE @limit int = COALESCE(TRY_CONVERT(int, JSON_VALUE(@input, '$.limit')), 200);
IF @limit < 1 SET @limit = 1;
IF @limit > 500 SET @limit = 500;
IF @principal IS NULL
BEGIN
    SELECT N'{"conversations":[]}' AS value;
    RETURN;
END;
DECLARE @mine TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, arranges bit NOT NULL, admitted_at datetimeoffset(7) NOT NULL);
INSERT @mine(run_id, arranges, admitted_at)
SELECT run_id, CASE WHEN capability_id = N'arrange-agent-conversation' THEN 1 ELSE 0 END, admitted_at
FROM evidence.run WHERE principal_id = @principal AND capability_id IN (N'send-agent-message', N'read-code-into-circuit', N'arrange-agent-conversation');
DECLARE @arranged TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, admitted_at datetimeoffset(7) NOT NULL, completed_at datetimeoffset(7) NOT NULL,
    conversation_id nvarchar(80) NULL, name nvarchar(60) NULL, color nvarchar(16) NULL, changes nvarchar(max) NULL);
INSERT @arranged(run_id, admitted_at, completed_at, conversation_id, name, color, changes)
SELECT m.run_id, m.admitted_at, c.completed_at, LEFT(JSON_VALUE(c.output_json, '$.conversationId'), 80),
       LEFT(JSON_VALUE(c.output_json, '$.project.name'), 60), LEFT(JSON_VALUE(c.output_json, '$.project.color'), 16), JSON_QUERY(c.output_json, '$.changes')
FROM @mine AS m JOIN evidence.run_completion AS c ON c.run_id = m.run_id
WHERE m.arranges = 1 AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT';
DECLARE @turn TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, conversation_id nvarchar(80) NOT NULL, admitted_at datetimeoffset(7) NOT NULL, completed_at datetimeoffset(7) NOT NULL);
INSERT @turn(run_id, conversation_id, admitted_at, completed_at)
SELECT m.run_id, LEFT(JSON_VALUE(c.output_json, '$.conversationId'), 80), m.admitted_at, c.completed_at
FROM @mine AS m JOIN evidence.run_completion AS c ON c.run_id = m.run_id
WHERE m.arranges = 0 AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT'
  AND JSON_VALUE(c.output_json, '$.conversationId') IS NOT NULL;
DECLARE @conversation TABLE(conversation_id nvarchar(80) NOT NULL PRIMARY KEY, updated_at datetimeoffset(7) NOT NULL, opened_by varchar(128) NOT NULL);
INSERT @conversation(conversation_id, updated_at, opened_by)
SELECT TOP (@limit) t.conversation_id, MAX(x.at), MIN(CASE WHEN t.n = 1 THEN t.run_id END)
FROM (SELECT run_id, conversation_id, completed_at, ROW_NUMBER() OVER (PARTITION BY conversation_id ORDER BY admitted_at, run_id) AS n FROM @turn) AS t
LEFT JOIN (SELECT conversation_id, MAX(completed_at) AS completed_at FROM @arranged GROUP BY conversation_id) AS a ON a.conversation_id = t.conversation_id
CROSS APPLY (SELECT CASE WHEN a.completed_at > t.completed_at THEN a.completed_at ELSE t.completed_at END AS at) AS x
GROUP BY t.conversation_id ORDER BY MAX(x.at) DESC;
DECLARE @set TABLE(conversation_id nvarchar(80) NOT NULL, k nvarchar(20) NOT NULL, v nvarchar(4000) NULL, PRIMARY KEY(conversation_id, k));
INSERT @set(conversation_id, k, v)
SELECT conversation_id, k, v
FROM (SELECT a.conversation_id, x.[key] AS k, LEFT(x.[value], 4000) AS v,
             ROW_NUMBER() OVER (PARTITION BY a.conversation_id, x.[key] ORDER BY a.admitted_at DESC, a.run_id DESC) AS n
      FROM @arranged AS a CROSS APPLY OPENJSON(a.changes) AS x
      WHERE a.conversation_id IS NOT NULL AND x.[key] IN (N'title', N'project', N'pinned', N'archived')) AS y
WHERE n = 1;
SELECT (
    SELECT JSON_QUERY(COALESCE((
               SELECT v.conversation_id AS conversationId,
                      COALESCE(named.v, CASE WHEN LEN(o.text) > 80 THEN LEFT(o.text, 79) + N'…' ELSE o.text END) AS title,
                      CASE WHEN placed.k IS NOT NULL THEN placed.v ELSE o.project END AS project,
                      CAST(CASE WHEN pinned.v = N'true' THEN 1 ELSE 0 END AS bit) AS pinned,
                      CAST(CASE WHEN archived.v = N'true' THEN 1 ELSE 0 END AS bit) AS archived,
                      CAST(0 AS bit) AS working,
                      CONVERT(nvarchar(27), CAST(SWITCHOFFSET(v.updated_at, '+00:00') AS datetime2(7)), 126) + N'Z' AS updatedAt
               FROM @conversation AS v
               JOIN evidence.run_completion AS c ON c.run_id = v.opened_by
               CROSS APPLY OPENJSON(c.output_json) WITH (text nvarchar(max) '$.text', project nvarchar(4000) '$.project') AS o
               LEFT JOIN @set AS named ON named.conversation_id = v.conversation_id AND named.k = N'title'
               LEFT JOIN @set AS placed ON placed.conversation_id = v.conversation_id AND placed.k = N'project'
               LEFT JOIN @set AS pinned ON pinned.conversation_id = v.conversation_id AND pinned.k = N'pinned'
               LEFT JOIN @set AS archived ON archived.conversation_id = v.conversation_id AND archived.k = N'archived'
               ORDER BY v.updated_at DESC, v.conversation_id
               FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS conversations,
    JSON_QUERY((SELECT run_id AS projectId, name, color FROM @arranged WHERE name IS NOT NULL AND color IN ('gold','green','indigo','orchid') ORDER BY name, run_id FOR JSON PATH)) AS projects
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
) AS value;
