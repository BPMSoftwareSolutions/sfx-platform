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
    conversation_id nvarchar(80) NULL, name nvarchar(60) NULL, color nvarchar(16) NULL, changes nvarchar(max) NULL,
    project nvarchar(max) NULL, projects nvarchar(max) NULL);
INSERT @arranged(run_id, admitted_at, completed_at, conversation_id, name, color, changes, project, projects)
SELECT m.run_id, m.admitted_at, c.completed_at, LEFT(JSON_VALUE(c.output_json, '$.conversationId'), 80),
       LEFT(JSON_VALUE(c.output_json, '$.project.name'), 60), LEFT(JSON_VALUE(c.output_json, '$.project.color'), 16), JSON_QUERY(c.output_json, '$.changes'),
       JSON_QUERY(c.output_json, '$.project'), JSON_QUERY(c.output_json, '$.projects')
FROM @mine AS m JOIN evidence.run_completion AS c ON c.run_id = m.run_id
WHERE m.arranges = 1 AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT';
DECLARE @turn TABLE(run_id varchar(128) NOT NULL PRIMARY KEY, conversation_id nvarchar(80) NOT NULL, admitted_at datetimeoffset(7) NOT NULL, completed_at datetimeoffset(7) NOT NULL);
INSERT @turn(run_id, conversation_id, admitted_at, completed_at)
SELECT m.run_id, LEFT(JSON_VALUE(c.output_json, '$.conversationId'), 80), m.admitted_at, c.completed_at
FROM @mine AS m JOIN evidence.run_completion AS c ON c.run_id = m.run_id
WHERE m.arranges = 0 AND JSON_VALUE(c.output_json, '$.contractId') = N'agent-occurrence.v1' AND JSON_VALUE(c.output_json, '$.status') = N'KEPT'
  AND JSON_VALUE(c.output_json, '$.conversationId') IS NOT NULL;
DECLARE @conversation TABLE(conversation_id nvarchar(80) NOT NULL PRIMARY KEY, updated_at datetimeoffset(7) NOT NULL, opened_by varchar(128) NOT NULL, n int NOT NULL);
INSERT @conversation(conversation_id, updated_at, opened_by, n)
SELECT t.conversation_id, MAX(x.at), MIN(CASE WHEN t.n = 1 THEN t.run_id END), ROW_NUMBER() OVER (ORDER BY MAX(x.at) DESC, t.conversation_id)
FROM (SELECT run_id, conversation_id, completed_at, ROW_NUMBER() OVER (PARTITION BY conversation_id ORDER BY admitted_at, run_id) AS n FROM @turn) AS t
LEFT JOIN (SELECT conversation_id, MAX(completed_at) AS completed_at FROM @arranged GROUP BY conversation_id) AS a ON a.conversation_id = t.conversation_id
CROSS APPLY (SELECT CASE WHEN a.completed_at > t.completed_at THEN a.completed_at ELSE t.completed_at END AS at) AS x
GROUP BY t.conversation_id;
DECLARE @set TABLE(conversation_id nvarchar(80) NOT NULL, k nvarchar(20) NOT NULL, v nvarchar(4000) NULL, PRIMARY KEY(conversation_id, k));
INSERT @set(conversation_id, k, v)
SELECT conversation_id, k, v
FROM (SELECT a.conversation_id, x.[key] AS k, LEFT(x.[value], 4000) AS v,
             ROW_NUMBER() OVER (PARTITION BY a.conversation_id, x.[key] ORDER BY a.admitted_at DESC, a.run_id DESC) AS n
      FROM @arranged AS a CROSS APPLY OPENJSON(a.changes) AS x
      WHERE a.conversation_id IS NOT NULL AND x.[key] IN (N'title', N'project', N'pinned', N'archived')) AS y
WHERE n = 1;
-- What each conversation opened with, read once: the list names a conversation by it, and an older project says by it what it was made from.
DECLARE @opened TABLE(conversation_id nvarchar(80) NOT NULL PRIMARY KEY, updated_at datetimeoffset(7) NOT NULL, opened_at datetimeoffset(7) NOT NULL,
    text nvarchar(200) NULL, project nvarchar(4000) NULL, n int NOT NULL);
INSERT @opened(conversation_id, updated_at, opened_at, text, project, n)
SELECT v.conversation_id, v.updated_at, c.completed_at, LEFT(o.text, 200), CASE WHEN placed.k IS NOT NULL THEN placed.v ELSE o.project END, v.n
FROM @conversation AS v JOIN evidence.run_completion AS c ON c.run_id = v.opened_by
CROSS APPLY OPENJSON(c.output_json) WITH (text nvarchar(max) '$.text', project nvarchar(4000) '$.project') AS o
LEFT JOIN @set AS placed ON placed.conversation_id = v.conversation_id AND placed.k = N'project';
-- What the person last said of each project: its name, whether it is archived, and whether it is work or a test.
DECLARE @said TABLE(project_id nvarchar(128) NOT NULL, k nvarchar(20) NOT NULL, v nvarchar(400) NULL, at datetimeoffset(7) NOT NULL, PRIMARY KEY(project_id, k));
INSERT @said(project_id, k, v, at)
SELECT project_id, k, v, at
FROM (SELECT LEFT(p.[value], 128) AS project_id, x.[key] AS k, LEFT(x.[value], 400) AS v, a.completed_at AS at,
             ROW_NUMBER() OVER (PARTITION BY p.[value], x.[key] ORDER BY a.admitted_at DESC, a.run_id DESC) AS n
      FROM @arranged AS a CROSS APPLY OPENJSON(a.projects) AS p CROSS APPLY OPENJSON(a.changes) AS x
      WHERE x.[key] IN (N'name', N'archived', N'purpose')) AS y
WHERE n = 1;
SELECT (
    SELECT JSON_QUERY(COALESCE((
               SELECT v.conversation_id AS conversationId,
                      COALESCE(named.v, CASE WHEN LEN(v.text) > 80 THEN LEFT(v.text, 79) + N'…' ELSE v.text END) AS title,
                      v.project AS project,
                      CAST(CASE WHEN pinned.v = N'true' THEN 1 ELSE 0 END AS bit) AS pinned,
                      CAST(CASE WHEN archived.v = N'true' THEN 1 ELSE 0 END AS bit) AS archived,
                      CAST(0 AS bit) AS working,
                      CONVERT(nvarchar(27), CAST(SWITCHOFFSET(v.updated_at, '+00:00') AS datetime2(7)), 126) + N'Z' AS updatedAt
               FROM @opened AS v
               LEFT JOIN @set AS named ON named.conversation_id = v.conversation_id AND named.k = N'title'
               LEFT JOIN @set AS pinned ON pinned.conversation_id = v.conversation_id AND pinned.k = N'pinned'
               LEFT JOIN @set AS archived ON archived.conversation_id = v.conversation_id AND archived.k = N'archived'
               WHERE v.n <= @limit
               ORDER BY v.updated_at DESC, v.conversation_id
               FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS conversations,
    JSON_QUERY((SELECT m.run_id AS projectId, COALESCE(named.v, m.name) AS name, m.color, o.start, o.source, COALESCE(sorted.v, o.purpose) AS purpose, o.maker, o.draftOf,
                      CAST(CASE WHEN archived.v = N'true' THEN 1 ELSE 0 END AS bit) AS archived, first.text AS opening,
                      CONVERT(nvarchar(27), CAST(SWITCHOFFSET(last.at, '+00:00') AS datetime2(7)), 126) + N'Z' AS updatedAt
               FROM @arranged AS m
               CROSS APPLY OPENJSON(m.project) WITH (start nvarchar(20) '$.start', source nvarchar(400) '$.source', purpose nvarchar(10) '$.purpose',
                                                     maker nvarchar(10) '$.maker', draftOf nvarchar(120) '$.draftOf') AS o
               LEFT JOIN @said AS named ON named.project_id = m.run_id AND named.k = N'name'
               LEFT JOIN @said AS sorted ON sorted.project_id = m.run_id AND sorted.k = N'purpose'
               LEFT JOIN @said AS archived ON archived.project_id = m.run_id AND archived.k = N'archived'
               OUTER APPLY (SELECT TOP (1) c.text FROM @opened AS c WHERE c.project = m.run_id ORDER BY c.opened_at, c.conversation_id) AS first
               CROSS APPLY (SELECT MAX(y.at) AS at FROM (SELECT m.completed_at AS at
                                                         UNION ALL SELECT c.updated_at FROM @opened AS c WHERE c.project = m.run_id
                                                         UNION ALL SELECT a.at FROM @said AS a WHERE a.project_id = m.run_id) AS y) AS last
               WHERE m.name IS NOT NULL AND m.color IN ('gold','green','indigo','orchid')
               ORDER BY last.at DESC, m.run_id FOR JSON PATH, INCLUDE_NULL_VALUES)) AS projects
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
) AS value;
