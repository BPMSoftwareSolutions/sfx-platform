CREATE PROCEDURE analysis.objective_contract_validate_v1
 @candidate nvarchar(max),@objective nvarchar(max),@reason nvarchar(200) OUTPUT
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 SET @reason=NULL;
 -- Strict, deliberately small semantic extraction schema. No dispatch/authority fields.
 IF ISJSON(@candidate)<>1 OR LEFT(LTRIM(@candidate),1)<>N'{' OR analysis.objective_loop_canonical_json_v1(@candidate,0) IS NULL
 BEGIN SET @reason=N'OBJECTIVE_CANDIDATE_NOT_UNIQUE_JSON_OBJECT'; RETURN; END;
 IF (SELECT COUNT(*) FROM OPENJSON(@candidate))<>4 OR EXISTS(SELECT 1 FROM OPENJSON(@candidate)
   WHERE NOT (([key]=N'intendedOutcome' AND type=5) OR ([key] IN(N'obligations',N'constraints',N'unknowns') AND type=4)))
 BEGIN SET @reason=N'OBJECTIVE_CANDIDATE_SCHEMA'; RETURN; END;
 DECLARE @items TABLE(kind nvarchar(20),j nvarchar(max));
 INSERT @items VALUES(N'outcome',JSON_QUERY(@candidate,'$.intendedOutcome'));
 INSERT @items SELECT N'obligation',value FROM OPENJSON(@candidate,'$.obligations') WHERE type=5;
 INSERT @items SELECT N'constraint',value FROM OPENJSON(@candidate,'$.constraints') WHERE type=5;
 INSERT @items SELECT N'unknown',value FROM OPENJSON(@candidate,'$.unknowns') WHERE type=5;
 IF NOT EXISTS(SELECT 1 FROM @items WHERE kind=N'obligation') OR EXISTS(
  SELECT 1 FROM OPENJSON(@candidate) a CROSS APPLY OPENJSON(CASE WHEN a.type=4 THEN a.value ELSE N'[]' END) b WHERE a.type=4 AND b.type<>5)
 BEGIN SET @reason=N'OBJECTIVE_ITEMS_REQUIRED'; RETURN; END;
 IF EXISTS(SELECT 1 FROM @items i WHERE
  (kind=N'outcome' AND ((SELECT COUNT(*) FROM OPENJSON(j))<>2 OR EXISTS(SELECT 1 FROM OPENJSON(j) WHERE [key] NOT IN(N'statement',N'sourceQuote')))) OR
  (kind=N'obligation' AND ((SELECT COUNT(*) FROM OPENJSON(j))<>4 OR EXISTS(SELECT 1 FROM OPENJSON(j) WHERE [key] NOT IN(N'id',N'outcome',N'sourceQuote',N'acceptance')))) OR
  (kind=N'constraint' AND ((SELECT COUNT(*) FROM OPENJSON(j))<>3 OR EXISTS(SELECT 1 FROM OPENJSON(j) WHERE [key] NOT IN(N'id',N'statement',N'sourceQuote')))) OR
  (kind=N'unknown' AND ((SELECT COUNT(*) FROM OPENJSON(j))<>3 OR EXISTS(SELECT 1 FROM OPENJSON(j) WHERE [key] NOT IN(N'id',N'question',N'obligationId')))))
 BEGIN SET @reason=N'OBJECTIVE_ITEM_SCHEMA'; RETURN; END;
 IF EXISTS(SELECT 1 FROM @items i CROSS APPLY OPENJSON(i.j) v WHERE
  (v.[key]<>N'acceptance' AND (v.type<>1 OR NULLIF(TRIM(v.value),N'') IS NULL OR LEN(v.value)>4000)) OR
  (v.[key]=N'acceptance' AND (v.type<>4 OR NOT EXISTS(SELECT 1 FROM OPENJSON(CASE WHEN v.type=4 THEN v.value ELSE N'[]' END)) OR EXISTS(SELECT 1 FROM OPENJSON(CASE WHEN v.type=4 THEN v.value ELSE N'[]' END) WHERE type<>5))))
 BEGIN SET @reason=N'OBJECTIVE_ITEM_VALUE'; RETURN; END;
 IF EXISTS(SELECT kind,JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 FROM @items WHERE kind<>N'outcome'
  GROUP BY kind,JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 HAVING COUNT(*)>1)
  OR EXISTS(SELECT 1 FROM @items WHERE kind<>N'outcome' AND (LEN(JSON_VALUE(j,'$.id'))>80 OR JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 LIKE N'%[^-_a-zA-Z0-9]%'))
 BEGIN SET @reason=N'OBJECTIVE_IDENTITY_INVALID'; RETURN; END;
 INSERT @items SELECT N'criterion',a.value FROM OPENJSON(@candidate,'$.obligations') o CROSS APPLY OPENJSON(o.value,'$.acceptance') a;
 IF EXISTS(SELECT 1 FROM @items WHERE kind=N'criterion' AND ((SELECT COUNT(*) FROM OPENJSON(j))<>3 OR EXISTS(
  SELECT 1 FROM OPENJSON(j) WHERE [key] NOT IN(N'id',N'predicate',N'sourceQuote') OR type<>1 OR NULLIF(TRIM(value),N'') IS NULL OR LEN(value)>4000)))
  OR EXISTS(SELECT JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 FROM @items WHERE kind=N'criterion' GROUP BY JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 HAVING COUNT(*)>1)
 BEGIN SET @reason=N'OBJECTIVE_ACCEPTANCE_SCHEMA'; RETURN; END;
 IF EXISTS(SELECT 1 FROM @items WHERE kind<>N'outcome' AND (JSON_VALUE(j,'$.id') IS NULL OR LEN(JSON_VALUE(j,'$.id'))>80 OR JSON_VALUE(j,'$.id') COLLATE Latin1_General_100_BIN2 LIKE N'%[^-_a-zA-Z0-9]%'))
 BEGIN SET @reason=N'OBJECTIVE_IDENTITY_INVALID'; RETURN; END;
 IF EXISTS(SELECT 1 FROM @items WHERE kind<>N'unknown' AND (NULLIF(JSON_VALUE(j,'$.sourceQuote'),N'') IS NULL OR
   CHARINDEX(JSON_VALUE(j,'$.sourceQuote') COLLATE Latin1_General_100_BIN2,@objective COLLATE Latin1_General_100_BIN2)=0))
 BEGIN SET @reason=N'OBJECTIVE_UNGROUNDED_QUOTE'; RETURN; END;
 IF EXISTS(SELECT 1 FROM @items u WHERE u.kind=N'unknown' AND NOT EXISTS(SELECT 1 FROM @items o WHERE o.kind=N'obligation'
  AND JSON_VALUE(o.j,'$.id')=JSON_VALUE(u.j,'$.obligationId') COLLATE Latin1_General_100_BIN2))
 BEGIN SET @reason=N'OBJECTIVE_UNKNOWN_OBLIGATION'; RETURN; END;
 -- Quotation proves provenance, not semantic entailment/completeness. System One reviews those separately.
END;
