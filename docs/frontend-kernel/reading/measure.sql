-- The original bytes are the subject of the reading. Never normalize line endings.
SET NOCOUNT ON;
DECLARE @body varchar(max), @digest varchar(80), @file nvarchar(400);
SELECT @body = content, @digest = digest, @file = [name]
FROM OPENJSON(@input) WITH (content varchar(max), digest varchar(80), [name] nvarchar(400));
DECLARE @bytes varbinary(max);
BEGIN TRY
  IF @file LIKE N'%.js' AND LEN(@body) > 0 AND @body COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^A-Za-z0-9+/=]%'
    SET @bytes = CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@body"))','varbinary(max)');
END TRY
BEGIN CATCH
  SET @bytes = NULL;
END CATCH;
DECLARE @actual varchar(71) = 'sha256:' + LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', @bytes), 2));
DECLARE @utf8 TABLE (content varchar(max) COLLATE Latin1_General_100_BIN2_UTF8);
INSERT INTO @utf8 VALUES (@bytes);
DECLARE @source nvarchar(max) = (SELECT CONVERT(nvarchar(max), content) FROM @utf8);
DECLARE @status varchar(40) = CASE
  WHEN @bytes IS NULL OR @source IS NULL OR @bytes <> CONVERT(varbinary(max), CONVERT(varchar(max), @source COLLATE Latin1_General_100_BIN2_UTF8))
    THEN 'INVALID_ATTACHMENT'
  WHEN @digest IS NULL OR DATALENGTH(@digest) <> 71 OR @actual <> @digest COLLATE Latin1_General_100_BIN2
    THEN 'DIGEST_MISMATCH'
  ELSE 'MEASURED' END;
SELECT (SELECT @status AS status, @file AS [file], @actual AS digest, DATALENGTH(@bytes) AS bytes,
  CASE WHEN @status = 'MEASURED' THEN @source END AS [source]
  FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
