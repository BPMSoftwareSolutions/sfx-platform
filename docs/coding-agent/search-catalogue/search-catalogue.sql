SET NOCOUNT ON;
DECLARE @model bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
IF @model IS NULL THROW 50001, 'CATALOGUE_MODEL_UNAVAILABLE', 1;
DECLARE @text nvarchar(4000) = LOWER(LTRIM(RTRIM(JSON_VALUE(@input, '$.text'))));
DECLARE @kinds nvarchar(max) = COALESCE(JSON_QUERY(@input, '$.kinds'), JSON_VALUE(@input, '$.kinds'));
DECLARE @offset int = TRY_CONVERT(int, COALESCE(JSON_VALUE(@input, '$.offset'), '0'));
DECLARE @allowed TABLE (kind varchar(32) PRIMARY KEY, family varchar(32));
INSERT @allowed VALUES ('CAPABILITY','capability'),('PROVIDER','provider'),('PROVIDER_CONNECTION','provider'),
 ('PORT','port'),('MECHANIC','mechanic'),('EXECUTION_AUTHORITY','mechanic'),('CONTRACT','contract');
DECLARE @requested TABLE (family nvarchar(4000));
IF LEFT(LTRIM(@kinds),1) = '[' AND ISJSON(@kinds) = 1
 INSERT @requested SELECT LOWER(LTRIM(RTRIM(value))) FROM OPENJSON(@kinds);
ELSE IF NULLIF(@kinds,'') IS NOT NULL
 INSERT @requested SELECT LOWER(LTRIM(RTRIM(value))) FROM STRING_SPLIT(@kinds, ',');
DECLARE @terms TABLE (term nvarchar(200) PRIMARY KEY);
DECLARE @breaks nvarchar(64) = N'-_./,:;!?()[]{}"''’–—' + NCHAR(9) + NCHAR(10) + NCHAR(13);
DECLARE @spaces nvarchar(64) = REPLICATE(N' ',LEN(@breaks));
INSERT @terms SELECT DISTINCT LEFT(value,200)
 FROM STRING_SPLIT(TRANSLATE(LEFT(@text,200),@breaks,@spaces),' ')
 WHERE value <> '';
-- Keep a literal one-word lookup possible, but do not rank every identifier containing "a" for a sentence.
IF EXISTS (SELECT 1 FROM @terms WHERE term NOT IN ('a','an','and','for','of','the','to'))
 DELETE FROM @terms WHERE term IN ('a','an','and','for','of','the','to');
IF NOT EXISTS (SELECT 1 FROM @terms) OR LEN(@text)>200 OR @offset IS NULL OR @offset<0
 OR EXISTS (SELECT 1 FROM @requested r WHERE NOT EXISTS (SELECT 1 FROM @allowed a WHERE a.family=r.family))
BEGIN
 SELECT N'{"status":"INVALID"}' AS value;
 RETURN;
END;
-- A lone generic word such as "history" or "classify" cannot answer a multi-word request.
-- Use the selected version's stated purpose as well as its identifier. A miss is a valid answer.
DECLARE @minimum int = (SELECT COUNT(*) / 2 + 1 FROM @terms);
;WITH selected AS (
 SELECT c.semantic_object_pk AS object_pk, ec.semantic_object_definition_pk AS definition_pk,
        ec.capability_version_pk AS version_pk
 FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
 WHERE ec.estate_model_pk=@model
 UNION ALL
 SELECT d.semantic_object_pk, MAX(d.semantic_object_definition_pk), NULL
 FROM model.estate_definition ed JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=ed.semantic_object_definition_pk
 JOIN model.semantic_object so ON so.semantic_object_pk=d.semantic_object_pk
 WHERE ed.estate_model_pk=@model AND so.object_kind<>'CAPABILITY'
 GROUP BY d.semantic_object_pk
), hits AS (
 SELECT a.family, so.object_kind AS kind, n.namespace_id AS namespace, so.declared_id AS id,
  'sha256:'+LOWER(CONVERT(varchar(64),d.definition_digest,2)) AS digest,
  CASE WHEN LOWER(so.declared_id)=@text THEN 1 ELSE 0 END AS exactMatch,
  score.matched
 FROM selected s JOIN model.semantic_object so ON so.semantic_object_pk=s.object_pk
 JOIN @allowed a ON a.kind=so.object_kind COLLATE DATABASE_DEFAULT
 JOIN model.identity_namespace n ON n.namespace_pk=so.namespace_pk
 JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=s.definition_pk
 LEFT JOIN model.capability_version cv ON cv.capability_version_pk=s.version_pk
 -- Match prefixes at word boundaries. For example, "lease" must not match "release".
 CROSS APPLY (VALUES (N' ' + TRANSLATE(LOWER(CONCAT(CONVERT(nvarchar(max),so.declared_id),N' ',
    cv.intent,N' ',cv.outcome,N' ',cv.experience_promise) COLLATE DATABASE_DEFAULT),@breaks,@spaces))) words(searchable)
 CROSS APPLY (SELECT COUNT(*) AS matched FROM @terms t
  WHERE CHARINDEX(N' '+t.term,words.searchable COLLATE DATABASE_DEFAULT)>0) score
 WHERE (score.matched>=@minimum OR LOWER(so.declared_id)=@text)
 AND (NOT EXISTS (SELECT 1 FROM @requested) OR EXISTS (SELECT 1 FROM @requested r WHERE r.family=a.family))
)
SELECT (SELECT N'OK' AS status, @model AS model, @offset AS [offset],
 JSON_QUERY(COALESCE((SELECT family,kind,namespace,id,digest,matched,exactMatch FROM hits
 ORDER BY exactMatch DESC,matched DESC,namespace,kind,id,digest
 OFFSET @offset ROWS FETCH NEXT 50 ROWS ONLY FOR JSON PATH),N'[]')) AS matches
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
