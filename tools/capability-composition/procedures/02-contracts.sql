CREATE OR ALTER PROCEDURE analysis.capability_composition_contracts
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, contract altitude. Input capability-contracts-request.v1:
 -- {capabilityId, contracts:{input:{contractId?, schema}, output:{contractId?, schema}, variants?:[{variantId, classification}]}}.
 -- Output capability-contracts.v1: the input and outcome contracts with their ids (defaults <id>-request.v1 and <id>.v1),
 -- the declared outcome variants and their discriminator property, the capability DSL lines, a digest, status
 -- COMPOSED or REFUSED and diagnostics that name this altitude. A declared variant set needs one outcome property
 -- whose enum (or const) holds every variant id and which the outcome schema requires, so an outcome contract can
 -- identify the returned variant. Reads and writes nothing.
 DECLARE @lf nchar(1)=NCHAR(10);
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(code,message) VALUES(N'CONTRACTS_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 IF @ok=1 AND @cap IS NULL INSERT @d(code,message) VALUES(N'CONTRACTS_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 DECLARE @c nvarchar(max)=CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.contracts') END;
 IF @ok=1 AND @c IS NULL INSERT @d(code,message) VALUES(N'CONTRACTS_REQUIRED',N'contracts is required as an object');
 DECLARE @inId nvarchar(400)=ISNULL(NULLIF(JSON_VALUE(@c,'$.input.contractId'),N''),@cap+N'-request.v1'),
  @outId nvarchar(400)=ISNULL(NULLIF(JSON_VALUE(@c,'$.output.contractId'),N''),@cap+N'.v1'),
  @inSchema nvarchar(max)=JSON_QUERY(@c,'$.input.schema'),@outSchema nvarchar(max)=JSON_QUERY(@c,'$.output.schema');
 -- Raw CR, LF and TAB are insignificant whitespace in JSON text (inside strings they are escaped), so removing them
 -- gives the single-line schema a DSL contract line needs without changing the schema.
 SET @inSchema=REPLACE(REPLACE(REPLACE(@inSchema,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N'');
 SET @outSchema=REPLACE(REPLACE(REPLACE(@outSchema,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N'');
 IF @c IS NOT NULL
 BEGIN
  INSERT @d(code,message) SELECT N'CONTRACTS_ID_INVALID',N'contract id '+v.id+N' is lowercase letters, digits, dots and hyphens ending .v<n>, not sda-'
  FROM (VALUES(@inId),(@outId)) v(id)
  WHERE v.id IS NULL OR v.id LIKE N'%[^.a-z0-9-]%' COLLATE Latin1_General_100_BIN2 OR v.id NOT LIKE N'[a-z0-9]%.v[0-9]%' COLLATE Latin1_General_100_BIN2
   OR LEFT(v.id,4)=N'sda-' OR RIGHT(v.id,1) NOT LIKE N'[0-9]' OR SUBSTRING(v.id,LEN(v.id)-CHARINDEX(N'v.',REVERSE(v.id))+2,400) LIKE N'%[^0-9]%';
  IF @inId=@outId INSERT @d(code,message) VALUES(N'CONTRACTS_ID_NOT_DISTINCT',N'the input and outcome contracts need different ids');
  IF @inSchema IS NULL OR ISJSON(@inSchema)<>1 OR LEFT(@inSchema,1)<>N'{' OR ISNULL(JSON_VALUE(@inSchema,'$.type'),N'')<>N'object'
   INSERT @d(code,message) VALUES(N'CONTRACTS_INPUT_SCHEMA_INVALID',N'input.schema is a JSON schema object of type object');
  ELSE IF ISNULL(JSON_VALUE(@inSchema,'$.additionalProperties'),N'')<>N'false'
   INSERT @d(code,message) VALUES(N'CONTRACTS_INPUT_NOT_CLOSED',N'input.schema declares additionalProperties false, so admission refuses undeclared members');
  IF @outSchema IS NULL OR ISJSON(@outSchema)<>1 OR LEFT(@outSchema,1)<>N'{' OR ISNULL(JSON_VALUE(@outSchema,'$.type'),N'')<>N'object'
   INSERT @d(code,message) VALUES(N'CONTRACTS_OUTPUT_SCHEMA_INVALID',N'output.schema is a JSON schema object of type object');
 END
 DECLARE @v TABLE(n int PRIMARY KEY,variant_id nvarchar(200) COLLATE Latin1_General_100_BIN2,classification nvarchar(20));
 INSERT @v(n,variant_id,classification) SELECT CONVERT(int,[key]),JSON_VALUE(value,'$.variantId'),JSON_VALUE(value,'$.classification')
 FROM OPENJSON(ISNULL(@c,N'{}'),'$.variants');
 DECLARE @disc nvarchar(400)=NULL;
 IF EXISTS(SELECT 1 FROM @v)
 BEGIN
  IF EXISTS(SELECT 1 FROM @v WHERE variant_id IS NULL OR variant_id LIKE N'%[^A-Za-z0-9_-]%' COLLATE Latin1_General_100_BIN2 OR variant_id NOT LIKE N'[A-Za-z0-9]%' COLLATE Latin1_General_100_BIN2
    OR ISNULL(classification,N'') NOT IN (N'success',N'failure'))
   INSERT @d(code,message) VALUES(N'CONTRACTS_VARIANT_INVALID',N'each variant is {variantId: letters, digits, _ or -, classification: success or failure}');
  IF (SELECT COUNT(DISTINCT variant_id) FROM @v)<>(SELECT COUNT(*) FROM @v)
   INSERT @d(code,message) VALUES(N'CONTRACTS_VARIANT_NOT_DISTINCT',N'variant ids must be distinct');
  IF NOT EXISTS(SELECT 1 FROM @v WHERE classification=N'success')
   INSERT @d(code,message) VALUES(N'CONTRACTS_VARIANT_SUCCESS_MISSING',N'at least one variant is classified success');
  IF ISJSON(@outSchema)=1
   SELECT TOP (1) @disc=p.[key] FROM OPENJSON(@outSchema,'$.properties') p
   WHERE p.type=5 AND NOT EXISTS(SELECT 1 FROM @v v WHERE NOT (ISNULL(JSON_VALUE(p.value,'$.const'),N'')=v.variant_id
      OR EXISTS(SELECT 1 FROM OPENJSON(p.value,'$.enum') e WHERE e.type=1 AND e.value=v.variant_id)))
   ORDER BY CASE WHEN EXISTS(SELECT 1 FROM OPENJSON(@outSchema,'$.required') r WHERE r.value=p.[key]) THEN 0 ELSE 1 END,p.[key];
  IF @disc IS NULL
   INSERT @d(code,message) VALUES(N'CONTRACTS_VARIANT_DISCRIMINATOR_MISSING',N'no outcome schema property declares every variant id in its enum or const');
  ELSE IF NOT EXISTS(SELECT 1 FROM OPENJSON(@outSchema,'$.required') r WHERE r.value=@disc)
   INSERT @d(code,message) VALUES(N'CONTRACTS_VARIANT_DISCRIMINATOR_OPTIONAL',N'the outcome schema must require its discriminator '+@disc);
 END
 DECLARE @variants nvarchar(max)=(SELECT variant_id AS variantId,classification FROM @v ORDER BY n FOR JSON PATH);
 DECLARE @vline nvarchar(max)=(SELECT N'variants: '+STRING_AGG(CONVERT(nvarchar(max),variant_id COLLATE DATABASE_DEFAULT+N':'+classification),N', ') WITHIN GROUP (ORDER BY n) FROM @v);
 DECLARE @lines nvarchar(max)=NULL,@digest nvarchar(80)=NULL;
 IF NOT EXISTS(SELECT 1 FROM @d)
 BEGIN
  SET @lines=CONVERT(nvarchar(max),N'input contract ')+@inId+N' '+@inSchema+@lf+N'output contract '+@outId+N' '+@outSchema;
  SET @digest=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),(@lines+ISNULL(@lf+@vline,N'')) COLLATE Latin1_General_100_BIN2_UTF8))),2));
 END
 SET @result=(SELECT N'capability-contracts.v1' AS contractId,CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'COMPOSED' END AS status,
   @cap AS capabilityId,
   JSON_QUERY((SELECT JSON_QUERY((SELECT @inId AS contractId,JSON_QUERY(CASE WHEN ISJSON(@inSchema)=1 THEN @inSchema END) AS [schema] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [input],
     JSON_QUERY((SELECT @outId AS contractId,JSON_QUERY(CASE WHEN ISJSON(@outSchema)=1 THEN @outSchema END) AS [schema] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [output],
     JSON_QUERY(@variants) AS variants,@disc AS discriminator,
     (SELECT TOP (1) variant_id FROM @v WHERE classification=N'success' ORDER BY n) AS successVariant
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS contracts,
   JSON_QUERY((SELECT @lines AS contracts,@vline AS variants FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dsl,
   @digest AS digest,
   JSON_QUERY(ISNULL((SELECT N'contracts' AS altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
