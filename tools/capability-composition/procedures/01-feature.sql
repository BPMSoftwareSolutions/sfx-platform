CREATE OR ALTER PROCEDURE analysis.capability_composition_feature
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, feature altitude. Input capability-feature-request.v1:
 -- {capabilityId, feature:{intent, outcome, inquiries[3], given, when, then}}.
 -- Output capability-feature.v1: the normalized feature, its capability DSL lines and their digest,
 -- status COMPOSED or REFUSED, and diagnostics that name this altitude. Reads and writes nothing.
 -- Callers inside the estate pass @emit=0 and read @result; the capability port reads the value row.
 DECLARE @lf nchar(1)=NCHAR(10);
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(code,message) VALUES(N'FEATURE_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 DECLARE @f nvarchar(max)=CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.feature') END;
 IF @ok=1 AND @cap IS NULL INSERT @d(code,message) VALUES(N'FEATURE_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 IF @cap IS NOT NULL AND (@cap NOT LIKE N'[a-z]%' COLLATE Latin1_General_100_BIN2 OR @cap LIKE N'%[^a-z0-9-]%' COLLATE Latin1_General_100_BIN2
   OR RIGHT(@cap,1)=N'-' OR CHARINDEX(N'--',@cap)>0 OR LEN(@cap)>80 OR LEFT(@cap,4)=N'sda-')
  INSERT @d(code,message) VALUES(N'FEATURE_CAPABILITY_ID_INVALID',N'capabilityId is lowercase letters, digits and single hyphens, starts with a letter, at most 80 characters, not sda-: '+@cap);
 IF @ok=1 AND @f IS NULL INSERT @d(code,message) VALUES(N'FEATURE_REQUIRED',N'feature is required as an object');
 DECLARE @intent nvarchar(max)=(SELECT LTRIM(RTRIM(value)) FROM OPENJSON(ISNULL(@f,N'{}')) WHERE [key]=N'intent' AND type=1),
  @outcome nvarchar(max)=(SELECT LTRIM(RTRIM(value)) FROM OPENJSON(ISNULL(@f,N'{}')) WHERE [key]=N'outcome' AND type=1),
  @given nvarchar(max)=(SELECT LTRIM(RTRIM(value)) FROM OPENJSON(ISNULL(@f,N'{}')) WHERE [key]=N'given' AND type=1),
  @when nvarchar(max)=(SELECT LTRIM(RTRIM(value)) FROM OPENJSON(ISNULL(@f,N'{}')) WHERE [key]=N'when' AND type=1),
  @then nvarchar(max)=(SELECT LTRIM(RTRIM(value)) FROM OPENJSON(ISNULL(@f,N'{}')) WHERE [key]=N'then' AND type=1);
 DECLARE @lines TABLE(k nvarchar(20) PRIMARY KEY,v nvarchar(max));
 INSERT @lines(k,v) VALUES(N'intent',@intent),(N'outcome',@outcome),(N'given',@given),(N'when',@when),(N'then',@then);
 IF @f IS NOT NULL
 BEGIN
  INSERT @d(code,message) SELECT N'FEATURE_LINE_REQUIRED',k+N' is required as a non-empty string' FROM @lines WHERE ISNULL(v,N'')=N'';
  INSERT @d(code,message) SELECT N'FEATURE_LINE_NOT_SINGLE',k+N' must be one line' FROM @lines WHERE CHARINDEX(NCHAR(10),v)>0 OR CHARINDEX(NCHAR(13),v)>0;
  INSERT @d(code,message) SELECT N'FEATURE_LINE_TOO_LONG',k+N' exceeds 2000 characters' FROM @lines WHERE LEN(v)>2000;
 END
 DECLARE @q TABLE(n int PRIMARY KEY,v nvarchar(max),t int);
 INSERT @q(n,v,t) SELECT CONVERT(int,[key]),LTRIM(RTRIM(value)),type FROM OPENJSON(ISNULL(@f,N'{}'),'$.inquiries');
 IF @f IS NOT NULL
 BEGIN
  IF (SELECT COUNT(*) FROM @q)<>3 OR EXISTS(SELECT 1 FROM @q WHERE t<>1 OR ISNULL(v,N'')=N'')
   INSERT @d(code,message) VALUES(N'FEATURE_INQUIRIES_INVALID',N'inquiries holds exactly three non-empty strings, the questions a person asks that this capability answers');
  IF (SELECT COUNT(DISTINCT v) FROM @q)<>(SELECT COUNT(*) FROM @q)
   INSERT @d(code,message) VALUES(N'FEATURE_INQUIRIES_NOT_DISTINCT',N'the three inquiries must be distinct');
  IF EXISTS(SELECT 1 FROM @q WHERE CHARINDEX(NCHAR(10),v)>0 OR CHARINDEX(NCHAR(13),v)>0)
   INSERT @d(code,message) VALUES(N'FEATURE_LINE_NOT_SINGLE',N'each inquiry must be one line');
 END
 DECLARE @inq nvarchar(max)=(SELECT N'['+ISNULL(STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(v,'json')+N'"'),N',') WITHIN GROUP (ORDER BY n),N'')+N']' FROM @q);
 DECLARE @header nvarchar(max)=NULL,@gwt nvarchar(max)=NULL,@digest nvarchar(80)=NULL;
 IF NOT EXISTS(SELECT 1 FROM @d)
 BEGIN
  SET @header=CONVERT(nvarchar(max),N'capability ')+@cap+@lf+N'intent: '+@intent+@lf+N'outcome: '+@outcome
   +(SELECT STRING_AGG(CONVERT(nvarchar(max),@lf+N'inquiry: '+v),N'') WITHIN GROUP (ORDER BY n) FROM @q);
  SET @gwt=CONVERT(nvarchar(max),N'given: ')+@given+@lf+N'when: '+@when+@lf+N'then: '+@then;
  SET @digest=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),(@header+@lf+@gwt) COLLATE Latin1_General_100_BIN2_UTF8))),2));
 END
 SET @result=(SELECT N'capability-feature.v1' AS contractId,CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'COMPOSED' END AS status,
   @cap AS capabilityId,
   JSON_QUERY((SELECT @intent AS intent,@outcome AS outcome,JSON_QUERY(@inq) AS inquiries,@given AS given,@when AS [when],@then AS [then]
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS feature,
   JSON_QUERY((SELECT @header AS header,@gwt AS scenario FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dsl,
   @digest AS digest,
   JSON_QUERY(ISNULL((SELECT N'feature' AS altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
