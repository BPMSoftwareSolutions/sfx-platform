-- read-declaration: one declaration by its digest (GET /sfx/v1/declarations/{digest}), through the declared
-- sql-database-reader on the estate database. Read only.
--
-- The estate keeps every generation of every declared object (model.semantic_object_definition), each by its definition
-- digest, with its canonical document (source.content_object). So a line that pinned an object at a revision still opens
-- onto what it showed after later edits: the generation is read by the digest the line names, never by the object's
-- current one.
--
-- The answer is one JSON value:
--   {status: OK, kind, namespace, id, revision, revisions, digest, follows, current, bytes, declaration, text}
--     revision   the generation's ordinal among its object's generations, from 1
--     revisions  how many generations its object has
--     follows    the digest of the generation before it, or null for the first
--     current    whether the estate's current model selects this generation
--     declaration the document, when it is JSON; text, when it is not
--   {status: NOT_FOUND} when the estate holds no generation with that digest
--   {status: INVALID} when the request names no sha256 digest
SET NOCOUNT ON;
DECLARE @asked nvarchar(4000) = JSON_VALUE(@input, '$.digest');
DECLARE @hex varchar(64) = CASE
    WHEN LEN(@asked) = 71 AND LEFT(@asked, 7) COLLATE Latin1_General_100_BIN2 = N'sha256:'
     AND SUBSTRING(@asked, 8, 64) COLLATE Latin1_General_100_BIN2 NOT LIKE N'%[^0-9a-f]%'
    THEN CONVERT(varchar(64), SUBSTRING(@asked, 8, 64)) END;
IF @hex IS NULL
BEGIN
    SELECT N'{"status":"INVALID"}' AS value;
    RETURN;
END;
DECLARE @digest binary(32) = CONVERT(binary(32), @hex, 2);
-- The generation by its digest, found by key into a narrow table first; its text is joined by key after.
DECLARE @found TABLE (
    sod bigint NOT NULL,
    so bigint NOT NULL,
    kind varchar(64) COLLATE Latin1_General_100_BIN2 NOT NULL,
    namespace nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL,
    id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL,
    content bigint NOT NULL);
INSERT INTO @found (sod, so, kind, namespace, id, content)
SELECT TOP (1) d.semantic_object_definition_pk, d.semantic_object_pk, so.object_kind, n.namespace_id, so.declared_id,
       d.canonical_content_pk
FROM model.semantic_object_definition d
JOIN model.semantic_object so ON so.semantic_object_pk = d.semantic_object_pk
JOIN model.identity_namespace n ON n.namespace_pk = so.namespace_pk
WHERE d.definition_digest = @digest
ORDER BY d.semantic_object_definition_pk;
IF NOT EXISTS (SELECT 1 FROM @found)
BEGIN
    SELECT N'{"status":"NOT_FOUND"}' AS value;
    RETURN;
END;
DECLARE @sod bigint, @so bigint, @kind varchar(64), @content bigint;
SELECT @sod = sod, @so = so, @kind = kind, @content = content FROM @found;
DECLARE @model bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
DECLARE @revision int = (SELECT COUNT(*) FROM model.semantic_object_definition
                         WHERE semantic_object_pk = @so AND semantic_object_definition_pk <= @sod);
DECLARE @revisions int = (SELECT COUNT(*) FROM model.semantic_object_definition WHERE semantic_object_pk = @so);
DECLARE @follows varchar(71) = (SELECT TOP (1) 'sha256:' + LOWER(CONVERT(varchar(64), definition_digest, 2))
                                FROM model.semantic_object_definition
                                WHERE semantic_object_pk = @so AND semantic_object_definition_pk < @sod
                                ORDER BY semantic_object_definition_pk DESC);
-- The current model selects a capability by its estate pointer, and every other kind by its newest definition in the
-- model (analysis.fv_selected_definition).
DECLARE @current bit = CASE WHEN @kind = 'CAPABILITY' THEN
        CASE WHEN EXISTS (SELECT 1 FROM model.capability c
                          JOIN model.estate_capability ec ON ec.capability_pk = c.capability_pk
                          WHERE c.semantic_object_pk = @so AND ec.estate_model_pk = @model
                            AND ec.semantic_object_definition_pk = @sod) THEN 1 ELSE 0 END
    ELSE
        CASE WHEN @sod = (SELECT MAX(d.semantic_object_definition_pk) FROM model.semantic_object_definition d
                          JOIN model.estate_definition ed ON ed.semantic_object_definition_pk = d.semantic_object_definition_pk
                          WHERE d.semantic_object_pk = @so AND ed.estate_model_pk = @model) THEN 1 ELSE 0 END
    END;
-- The document's bytes are UTF-8: decoded by inserting them into a UTF-8 column, never by a CONVERT from code page 1252.
DECLARE @body TABLE (bytes bigint NOT NULL, b varchar(max) COLLATE Latin1_General_100_BIN2_UTF8 NULL);
INSERT INTO @body (bytes, b) SELECT DATALENGTH(content_bytes), content_bytes FROM source.content_object
WHERE content_object_pk = @content;
DECLARE @bytes bigint, @text nvarchar(max);
SELECT @bytes = bytes, @text = CONVERT(nvarchar(max), b) FROM @body;
DECLARE @document nvarchar(max) = CASE WHEN ISJSON(@text) = 1 THEN @text END;
SELECT (
    SELECT N'OK' AS status, f.kind, f.namespace, f.id, @revision AS revision, @revisions AS revisions,
           'sha256:' + @hex AS digest, @follows AS follows, @current AS [current], @bytes AS bytes,
           JSON_QUERY(@document) AS declaration, CASE WHEN @document IS NULL THEN @text END AS [text]
    FROM @found f
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
