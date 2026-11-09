CREATE OR ALTER FUNCTION analysis.objective_loop_canonical_json_v1(@json nvarchar(max),@depth int)
RETURNS nvarchar(max)
AS
BEGIN
 -- Identity comparison only. Native invocation still enforces the complete input schema.
 IF @depth>24 OR ISJSON(@json)<>1 RETURN NULL;
 DECLARE @object bit=IIF(LEFT(LTRIM(@json),1)=N'{',1,0),@out nvarchar(max);
 IF @object=1 AND EXISTS(SELECT [key] COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@json)
   GROUP BY [key] COLLATE Latin1_General_100_BIN2 HAVING COUNT(*)>1) RETURN NULL;
 DECLARE @parts TABLE(k nvarchar(4000) COLLATE Latin1_General_100_BIN2,ordinal int,v nvarchar(max) COLLATE Latin1_General_100_BIN2);
 INSERT @parts
 SELECT [key],TRY_CONVERT(int,[key]),
  CASE type WHEN 0 THEN N'null' WHEN 1 THEN N'"'+STRING_ESCAPE(value,'json')+N'"'
   WHEN 4 THEN analysis.objective_loop_canonical_json_v1(value,@depth+1)
   WHEN 5 THEN analysis.objective_loop_canonical_json_v1(value,@depth+1) ELSE value END
 FROM OPENJSON(@json);
 IF EXISTS(SELECT 1 FROM @parts WHERE v IS NULL) RETURN NULL;
 IF @object=1 SELECT @out=N'{'+ISNULL(STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(k,'json')+N'":'+v),N',')
   WITHIN GROUP(ORDER BY k),N'')+N'}' FROM @parts;
 ELSE SELECT @out=N'['+ISNULL(STRING_AGG(CONVERT(nvarchar(max),v),N',') WITHIN GROUP(ORDER BY ordinal),N'')+N']' FROM @parts;
 RETURN @out;
END;
