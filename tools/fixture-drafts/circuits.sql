-- One bounded, read-only selection. The namespace and current-model rule
-- are those of read-capability-operations and read-capability-fixtures.
SET NOCOUNT ON;
DECLARE @asked nvarchar(4000)=JSON_VALUE(@input,'$.selections'),
 @model bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),
 @stamp varchar(64),@after varchar(64),@v bigint;
IF ISNULL(ISJSON(@asked, ARRAY),0)<>1 OR @model IS NULL
BEGIN SELECT N'{"status":"INVALID"}' AS value; RETURN; END;
DECLARE @wanted TABLE(n int PRIMARY KEY,cap nvarchar(4000),scenario nvarchar(4000));
INSERT @wanted SELECT CONVERT(int,[key]), JSON_VALUE(value,'$[0]'), JSON_VALUE(value,'$[1]') FROM OPENJSON(@asked) WHERE type=4;
IF (SELECT COUNT(*) FROM @wanted) NOT BETWEEN 1 AND 24 OR (SELECT COUNT(*) FROM @wanted)<>(SELECT COUNT(*) FROM OPENJSON(@asked))
 OR EXISTS(SELECT 1 FROM @wanted WHERE ISNULL(LEN(cap),0) NOT BETWEEN 1 AND 200 OR cap COLLATE Latin1_General_100_BIN2 LIKE N'%[^-a-z0-9.:_]%'
 OR ISNULL(LEN(scenario),0) NOT BETWEEN 1 AND 400 OR scenario COLLATE Latin1_General_100_BIN2 LIKE N'%[^-a-zA-Z0-9.:_]%')
BEGIN SELECT N'{"status":"INVALID"}' AS value; RETURN; END;
EXEC analysis.circuit_projection_stamp @model,@stamp OUTPUT,@v OUTPUT WITH RESULT SETS NONE;
DECLARE @caps TABLE(id nvarchar(200) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,ops nvarchar(max),fx nvarchar(max));
DECLARE @boards TABLE(n int PRIMARY KEY,deck nvarchar(max));
DECLARE @i int=0,@cap nvarchar(200),@scenario nvarchar(400),@deck nvarchar(max),
 @opsBody nvarchar(max),@fxBody nvarchar(max),@bytes bigint=0;
WHILE @i<(SELECT COUNT(*) FROM @wanted)
BEGIN
 SELECT @cap=cap,@scenario=scenario FROM @wanted WHERE n=@i;
 IF NOT EXISTS(SELECT 1 FROM @caps WHERE id=@cap)
 BEGIN
  -- operations
  -- fixtures
  INSERT @caps VALUES(@cap,@opsBody,@fxBody);
  SET @bytes+=DATALENGTH(@opsBody)+DATALENGTH(@fxBody);
 END;
 EXEC analysis.circuit_projection_part @model,@stamp,@cap,N'sidefx:capabilities',@scenario,0,0,@deck OUTPUT WITH RESULT SETS NONE;
 IF @deck IS NULL
 BEGIN SELECT N'{"status":"NOT_FOUND"}' AS value; RETURN; END;
 SET @bytes+=DATALENGTH(@deck);
 IF @bytes>12582912 BEGIN SELECT N'{"status":"INVALID"}' AS value; RETURN; END;
 INSERT @boards VALUES(@i,@deck);
 SET @i+=1;
END;
EXEC analysis.circuit_projection_stamp @model,@after OUTPUT,@v OUTPUT WITH RESULT SETS NONE;
IF @stamp IS NULL OR @after<>@stamp OR NOT EXISTS(SELECT 1 FROM source.current_model WHERE singleton_id=1 AND estate_model_pk=@model)
BEGIN SELECT N'{"status":"CHANGED"}' AS value; RETURN; END;
SELECT (SELECT 'OK' status,@stamp stamp,@model model,
 JSON_QUERY((SELECT JSON_QUERY(ops) operations,JSON_QUERY(fx) fixtures FROM @caps ORDER BY id FOR JSON PATH)) capabilities,
 JSON_QUERY((SELECT '['+STRING_AGG(deck,',') WITHIN GROUP (ORDER BY n)+']' FROM @boards)) boards
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
