-- Deterministic catalogue preparation; the turn selector is the only inference entry.
SET NOCOUNT ON;
DECLARE @obj nvarchar(max)=COALESCE((SELECT [value] FROM OPENJSON(@input) WHERE [key]=N'objective' AND [type]=1),
 (SELECT [value] FROM OPENJSON(@input,N'$.payload') WHERE [key]=N'objective' AND [type]=1),N'');
DECLARE @e bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @words TABLE(w nvarchar(100) COLLATE DATABASE_DEFAULT PRIMARY KEY);
INSERT @words(w)
SELECT DISTINCT x.w FROM (SELECT LOWER(TRIM(N'?.,!:;()' FROM s.value)) AS w FROM STRING_SPLIT(REPLACE(REPLACE(@obj,NCHAR(10),N' '),NCHAR(13),N' '),N' ') s) y
CROSS APPLY (VALUES(y.w),(CASE WHEN LEN(y.w)>4 AND RIGHT(y.w,1)=N's' THEN LEFT(y.w,LEN(y.w)-1) END)) x(w)
WHERE x.w IS NOT NULL AND LEN(x.w)>=3 AND DATALENGTH(x.w)<=200 AND x.w NOT LIKE N'%''%' AND x.w NOT IN (N'what',N'the',N'and',N'for',N'with',N'from',N'this',N'that',N'about',
 N'how',N'can',N'you',N'show',N'give',N'get',N'tell',N'today',N'please',N'are',N'was',N'does',N'did',N'its',N'our',N'all',N'any',N'list',N'now',N'current');
DECLARE @catalog TABLE(id nvarchar(400) COLLATE DATABASE_DEFAULT,intent nvarchar(max) COLLATE DATABASE_DEFAULT,haystack nvarchar(max) COLLATE DATABASE_DEFAULT);
INSERT @catalog(id,intent,haystack)
SELECT CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,COALESCE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,
 LOWER(CONCAT(CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,N' ',COALESCE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_1) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_2) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_3) COLLATE DATABASE_DEFAULT))
FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=ec.semantic_object_definition_pk
JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
OUTER APPLY OPENJSON(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.authority')
 WITH (intent nvarchar(max) N'$.userStory.intent',promise nvarchar(max) N'$.experience.promise',name nvarchar(max) N'$.name') a
WHERE ec.estate_model_pk=@e AND n.namespace_id=N'sidefx:capabilities' AND c.is_mcp_tooling=1
 AND c.capability_id NOT LIKE N'request-capability-from-objective%' AND c.capability_id NOT LIKE N'objective-specialist-lane%'
 AND c.capability_id NOT IN (N'pursue-objective',N'objective-agent-loop',N'fulfill-flight-objective');

DECLARE @rank nvarchar(max)=(SELECT N'['+STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(t.id,'json')+N'"'),N',') WITHIN GROUP(ORDER BY t.hits DESC,t.id)+N']'
 FROM (SELECT TOP(40) k.id,m.hits FROM @catalog k
 CROSS APPLY(SELECT COUNT(*) hits FROM @words w WHERE k.haystack LIKE N'%'+w.w+N'%') m
 WHERE m.hits>0 ORDER BY m.hits DESC,k.id) t);
DECLARE @out nvarchar(max)=@input;
IF JSON_QUERY(@out,'$.visibleCapabilities') IS NULL AND JSON_QUERY(@out,'$.payload.visibleCapabilities') IS NULL
 AND JSON_QUERY(@out,'$.rankedCapabilities') IS NULL AND @rank IS NOT NULL
 SET @out=JSON_MODIFY(@out,'$.rankedCapabilities',JSON_QUERY(@rank));
SET @out=JSON_MODIFY(JSON_MODIFY(@out,'$.route',N'LOOP'),'$.status',N'LOOP');
SELECT @out value;
