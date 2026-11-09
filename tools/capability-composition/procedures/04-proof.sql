CREATE OR ALTER PROCEDURE analysis.capability_composition_proof
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, evidence altitude. Input capability-proof-request.v1:
 -- {capabilityId, inputContract?:{contractId, schema}, proof:{cases:[{name?, input, expectPath, expectEquals}]}}.
 -- Each case is a first-call obligation: an input object the capability is called with and the scalar expected at a
 -- JSON path of its outcome. Inputs are checked the way review-flight-plan admits a step against the root input
 -- contract: every required member present and, for a closed contract, no undeclared member.
 -- Output capability-proof.v1 with the normalized cases, the first case as the draft sample, a digest, status
 -- COMPOSED or REFUSED and diagnostics that name this altitude. Reads and writes nothing.
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(code,message) VALUES(N'PROOF_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 IF @ok=1 AND @cap IS NULL INSERT @d(code,message) VALUES(N'PROOF_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 DECLARE @schema nvarchar(max)=CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.inputContract.schema') END;
 DECLARE @c TABLE(n int PRIMARY KEY,name nvarchar(200),inp nvarchar(max),inp_type int,path nvarchar(400),eq nvarchar(4000),eq_type int);
 INSERT @c(n,name,inp,inp_type,path,eq,eq_type)
 SELECT CONVERT(int,s.[key]),ISNULL(NULLIF(JSON_VALUE(s.value,'$.name'),N''),N'case-'+CONVERT(nvarchar(10),CONVERT(int,s.[key])+1)),
  i.value,i.type,JSON_VALUE(s.value,'$.expectPath'),e.value,e.type
 FROM OPENJSON(CASE WHEN @ok=1 THEN ISNULL(JSON_QUERY(@input,'$.proof.cases'),N'[]') ELSE N'[]' END) s
 OUTER APPLY (SELECT j.value,j.type FROM OPENJSON(s.value) j WHERE j.[key]=N'input') i
 OUTER APPLY (SELECT j.value,j.type FROM OPENJSON(s.value) j WHERE j.[key]=N'expectEquals') e;
 IF @ok=1 AND NOT EXISTS(SELECT 1 FROM @c) INSERT @d(code,message) VALUES(N'PROOF_CASES_REQUIRED',N'proof.cases holds at least one case');
 IF (SELECT COUNT(*) FROM @c)>20 INSERT @d(code,message) VALUES(N'PROOF_CASES_TOO_MANY',N'proof.cases holds at most 20 cases');
 IF (SELECT COUNT(DISTINCT name) FROM @c)<>(SELECT COUNT(*) FROM @c) INSERT @d(code,message) VALUES(N'PROOF_CASE_NAME_NOT_DISTINCT',N'case names must be distinct');
 INSERT @d(code,message) SELECT N'PROOF_INPUT_NOT_OBJECT',name+N': input is a JSON object' FROM @c WHERE ISNULL(inp_type,0)<>5;
 INSERT @d(code,message) SELECT N'PROOF_EXPECT_PATH_INVALID',name+N': expectPath starts with $' FROM @c WHERE LEFT(ISNULL(path,N''),1)<>N'$';
 INSERT @d(code,message) SELECT N'PROOF_EXPECT_NOT_SCALAR',name+N': expectEquals is a string, number, boolean or null' FROM @c WHERE eq_type IS NULL OR eq_type IN (4,5);
 IF @schema IS NOT NULL AND ISJSON(@schema)=1
 BEGIN
  INSERT @d(code,message)
  SELECT N'PROOF_INPUT_CONTRACT_MISMATCH',c.name+N': missing required member '+CONVERT(nvarchar(400),r.value)
  FROM @c c CROSS APPLY OPENJSON(@schema,'$.required') r
  WHERE c.inp_type=5 AND NOT EXISTS(SELECT 1 FROM OPENJSON(c.inp) m WHERE m.[key]=CONVERT(nvarchar(400),r.value) COLLATE Latin1_General_100_BIN2);
  INSERT @d(code,message)
  SELECT N'PROOF_INPUT_CONTRACT_MISMATCH',c.name+N': member not declared by the input contract: '+m.[key]
  FROM @c c CROSS APPLY OPENJSON(c.inp) m
  WHERE c.inp_type=5 AND JSON_VALUE(@schema,'$.additionalProperties')=N'false'
    AND NOT EXISTS(SELECT 1 FROM OPENJSON(@schema,'$.properties') p WHERE p.[key]=m.[key] COLLATE Latin1_General_100_BIN2);
 END
 -- expectEquals keeps its JSON type (string, number, boolean or null), so each case is written as JSON text.
 DECLARE @cases nvarchar(max)=(SELECT N'['+ISNULL(STRING_AGG(CONVERT(nvarchar(max),
   N'{"name":"'+STRING_ESCAPE(name,'json')+N'","input":'+ISNULL(CASE WHEN inp_type=5 THEN inp END,N'null')
   +N',"expectPath":"'+STRING_ESCAPE(ISNULL(path,N''),'json')+N'","expectEquals":'
   +CASE eq_type WHEN 0 THEN N'null' WHEN 1 THEN N'"'+STRING_ESCAPE(eq,'json')+N'"' WHEN 2 THEN eq WHEN 3 THEN eq ELSE N'null' END+N'}'),N',')
   WITHIN GROUP (ORDER BY n),N'')+N']' FROM @c);
 DECLARE @first int=(SELECT MIN(n) FROM @c);
 DECLARE @digest nvarchar(80)=CASE WHEN @cases IS NOT NULL THEN
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@cases COLLATE Latin1_General_100_BIN2_UTF8))),2)) END;
 SET @result=(SELECT N'capability-proof.v1' AS contractId,CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'COMPOSED' END AS status,
   @cap AS capabilityId,
   JSON_QUERY((SELECT JSON_QUERY(ISNULL(@cases,N'[]')) AS cases FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS proof,
   JSON_QUERY((SELECT JSON_QUERY(inp) AS sampleInput,path AS expectPath,CASE WHEN eq_type=0 THEN N'null' ELSE eq END AS expectEquals
    FROM @c WHERE n=@first AND inp_type=5 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS sample,
   @digest AS digest,
   JSON_QUERY(ISNULL((SELECT N'proof' AS altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
