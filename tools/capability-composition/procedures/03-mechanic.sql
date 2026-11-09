CREATE OR ALTER PROCEDURE analysis.capability_composition_mechanic
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, execution altitude. Input capability-mechanic-request.v1:
 -- {capabilityId, outcome:{contractId, discriminator?, successVariant?},
 --  mechanic:{procedureName?, source?, from?:{procedureName, renames:[{from, to, kind: kebab|sql}]}}}.
 -- The procedure source comes from mechanic.source, from an installed procedure with identity renames (a clone),
 -- or, when neither is given, from the executable scaffold: a procedure that returns the declared outcome contract
 -- (and success variant) and echoes the admitted input. Every source is normalized to CREATE OR ALTER and checked
 -- as the capability run-statement port executes it: printable ASCII, exactly one object, that procedure, the
 -- (@input nvarchar(max),@estate_model_pk bigint) parameters, the outcome contract id it returns, no token the
 -- engineering-change writer refuses, and the writer's size limit.
 -- Output capability-mechanic.v1 with the source, its UTF-8 digest, origin and diagnostics. Reads installed
 -- definitions only; writes nothing.
 DECLARE @lf nchar(1)=NCHAR(10);
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(code,message) VALUES(N'MECHANIC_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 IF @ok=1 AND @cap IS NULL INSERT @d(code,message) VALUES(N'MECHANIC_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 DECLARE @m nvarchar(max)=CASE WHEN @ok=1 THEN ISNULL(JSON_QUERY(@input,'$.mechanic'),N'{}') END;
 DECLARE @outId nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(JSON_VALUE(@input,'$.outcome.contractId'),N'') END,
  @disc nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(JSON_VALUE(@input,'$.outcome.discriminator'),N'') END,
  @succ nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(JSON_VALUE(@input,'$.outcome.successVariant'),N'') END;
 IF @ok=1 AND @outId IS NULL INSERT @d(code,message) VALUES(N'MECHANIC_OUTCOME_CONTRACT_REQUIRED',N'outcome.contractId is required: the mechanic returns it');
 IF @disc LIKE N'%[^A-Za-z0-9_]%' COLLATE Latin1_General_100_BIN2 OR @succ LIKE N'%[^A-Za-z0-9_-]%' COLLATE Latin1_General_100_BIN2
  INSERT @d(code,message) VALUES(N'MECHANIC_DISCRIMINATOR_UNSUPPORTED',N'the scaffold names its discriminator property with letters, digits and _ and its variant with letters, digits, _ and -');
 DECLARE @pname nvarchar(400)=ISNULL(NULLIF(JSON_VALUE(@m,'$.procedureName'),N''),N'analysis.'+REPLACE(@cap,N'-',N'_'));
 IF @pname NOT LIKE N'analysis.[a-z]%' COLLATE Latin1_General_100_BIN2 OR SUBSTRING(@pname,10,400) LIKE N'%[^a-z0-9_]%' COLLATE Latin1_General_100_BIN2 OR LEN(@pname)>137
  INSERT @d(code,message) VALUES(N'MECHANIC_PROCEDURE_NAME_INVALID',N'procedureName is analysis.<lowercase snake_case name>: '+ISNULL(@pname,N'(none)'));
 DECLARE @src nvarchar(max)=(SELECT value FROM OPENJSON(@m) WHERE [key]=N'source' AND type=1),
  @fromName nvarchar(400)=NULLIF(JSON_VALUE(@m,'$.from.procedureName'),N''),@origin nvarchar(20)=NULL,@renamed int=0;
 IF @src IS NOT NULL SET @origin=N'source';
 ELSE IF @fromName IS NOT NULL
 BEGIN
  SET @origin=N'clone';
  SET @src=OBJECT_DEFINITION(OBJECT_ID(@fromName));
  IF @src IS NULL INSERT @d(code,message) VALUES(N'MECHANIC_FROM_NOT_INSTALLED',N'no installed procedure '+@fromName);
  ELSE
  BEGIN
   -- Identity renames: an occurrence of from that is not part of a longer identifier becomes to. kebab treats
   -- [a-z0-9-] before and [a-z0-9] after as identifier characters; sql treats [A-Za-z0-9_@#$] on both sides.
   DECLARE @rn TABLE(n int PRIMARY KEY,f nvarchar(400),t nvarchar(400),kind nvarchar(10));
   INSERT @rn(n,f,t,kind) SELECT CONVERT(int,[key]),JSON_VALUE(value,'$.from'),JSON_VALUE(value,'$.to'),ISNULL(JSON_VALUE(value,'$.kind'),N'kebab')
   FROM OPENJSON(@m,'$.from.renames');
   IF EXISTS(SELECT 1 FROM @rn WHERE ISNULL(f,N'')=N'' OR t IS NULL OR kind NOT IN (N'kebab',N'sql'))
    INSERT @d(code,message) VALUES(N'MECHANIC_RENAME_INVALID',N'each rename is {from, to, kind: kebab or sql}');
   ELSE
   BEGIN
    DECLARE @n int=(SELECT MIN(n) FROM @rn),@f nvarchar(400),@t nvarchar(400),@kind nvarchar(10),
     @out nvarchar(max),@pos int,@hit int,@flen int,@total int,@b nchar(1),@a nchar(1),@isb bit,@isa bit;
    WHILE @n IS NOT NULL
    BEGIN
     SELECT @f=f,@t=t,@kind=kind FROM @rn WHERE n=@n;
     SELECT @out=N'',@pos=1,@flen=DATALENGTH(@f)/2,@total=DATALENGTH(@src)/2;
     WHILE 1=1
     BEGIN
      SET @hit=CHARINDEX(@f,@src COLLATE Latin1_General_100_BIN2,@pos);
      IF @hit=0 BREAK;
      SET @b=CASE WHEN @hit>1 THEN SUBSTRING(@src,@hit-1,1) END;
      SET @a=CASE WHEN @hit+@flen<=@total THEN SUBSTRING(@src,@hit+@flen,1) END;
      SET @isb=CASE WHEN @b IS NULL THEN 0 WHEN @kind=N'kebab' AND @b LIKE N'[a-z0-9-]' COLLATE Latin1_General_100_BIN2 THEN 1
       WHEN @kind=N'sql' AND @b LIKE N'[A-Za-z0-9_@#$]' COLLATE Latin1_General_100_BIN2 THEN 1 ELSE 0 END;
      SET @isa=CASE WHEN @a IS NULL THEN 0 WHEN @kind=N'kebab' AND @a LIKE N'[a-z0-9]' COLLATE Latin1_General_100_BIN2 THEN 1
       WHEN @kind=N'sql' AND @a LIKE N'[A-Za-z0-9_@#$]' COLLATE Latin1_General_100_BIN2 THEN 1 ELSE 0 END;
      IF @isb=0 AND @isa=0 BEGIN SET @out=@out+SUBSTRING(@src,@pos,@hit-@pos)+@t; SET @renamed+=1; END
      ELSE SET @out=@out+SUBSTRING(@src,@pos,@hit-@pos+@flen);
      SET @pos=@hit+@flen;
     END
     SET @src=@out+SUBSTRING(@src,@pos,@total-@pos+1);
     SET @n=(SELECT MIN(n) FROM @rn WHERE n>@n);
    END
   END
  END
 END
 ELSE IF @ok=1 AND @outId IS NOT NULL
 BEGIN
  SET @origin=N'scaffold';
  SET @src=CONVERT(nvarchar(max),N'CREATE OR ALTER PROCEDURE ')+@pname+@lf
   +N' @input nvarchar(max),@estate_model_pk bigint'+@lf+N'WITH EXECUTE AS OWNER'+@lf+N'AS'+@lf+N'BEGIN'+@lf+N' SET NOCOUNT ON;'+@lf
   +N' -- Executable scaffold of '+ISNULL(@cap,N'')+N', composed by capability-composition. It returns the declared outcome'+@lf
   +N' -- contract and echoes the admitted input. Replace this body with the capability logic and keep the outcome envelope.'+@lf
   +N' SELECT (SELECT N'''+@outId+N''' AS contractId,'
   +CASE WHEN @disc IS NOT NULL AND @succ IS NOT NULL THEN N'N'''+REPLACE(@succ,N'''',N'''''')+N''' AS ['+@disc+N'],' ELSE N'' END
   +N'JSON_QUERY(CASE WHEN ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N''{'' THEN @input END) AS [input]'
   +N' FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;'+@lf+N'END;';
 END
 IF @src IS NOT NULL
 BEGIN
  SET @src=LTRIM(RTRIM(REPLACE(@src,NCHAR(13)+NCHAR(10),NCHAR(10))));
  DECLARE @p int=PATINDEX(N'%CREATE%',@src COLLATE Latin1_General_100_CI_AS),@q int;
  IF @p>0
  BEGIN
   SET @q=@p+6;
   WHILE @q<=LEN(@src) AND SUBSTRING(@src,@q,1) IN (N' ',NCHAR(9),NCHAR(10),NCHAR(13)) SET @q+=1;
   IF UPPER(SUBSTRING(@src,@q,9))=N'PROCEDURE' SET @src=STUFF(@src,@p,@q+9-@p,N'CREATE OR ALTER PROCEDURE');
  END
  IF PATINDEX(N'%[^'+NCHAR(9)+NCHAR(10)+NCHAR(13)+N' -~]%',@src COLLATE Latin1_General_100_BIN2)>0
   INSERT @d(code,message) VALUES(N'MECHANIC_NOT_ASCII',N'the procedure source holds characters outside printable ASCII');
  IF LEN(@src)>131072 INSERT @d(code,message) VALUES(N'MECHANIC_OVERSIZED',N'the source exceeds the 131072 characters the engineering-change writer accepts');
  DECLARE @refusedTokens TABLE(token nvarchar(80));
  INSERT @refusedTokens(token) VALUES(N'xp_cmd'+N'shell'),(N'sp_con'+N'figure'),(N'create lo'+N'gin'),(N'create us'+N'er'),(N'gra'+N'nt '),(N'de'+N'ny '),
   (N'drop data'+N'base'),(N'alter ser'+N'ver'),(N'back'+N'up '),(N'rest'+N'ore '),(N'db'+N'cc '),(N'ms'+N'db'),(N'invoke-from-trans'+N'action');
  INSERT @d(code,message) SELECT N'MECHANIC_TOKEN_REFUSED',N'the engineering-change writer refuses the token "'+RTRIM(token)+N'"' FROM @refusedTokens WHERE CHARINDEX(token,LOWER(@src))>0;
  DECLARE @objs TABLE(object_name nvarchar(400),object_type varchar(40));
  INSERT @objs(object_name,object_type) SELECT object_name,object_type FROM analysis.fv_engineering_change_objects(@src);
  IF (SELECT COUNT(*) FROM @objs)<>1 OR NOT EXISTS(SELECT 1 FROM @objs WHERE object_type='PROCEDURE' AND object_name=@pname COLLATE Latin1_General_100_CI_AS)
   INSERT @d(code,message) VALUES(N'MECHANIC_OBJECT_MISMATCH',N'the source must create exactly one procedure, '+ISNULL(@pname,N'(none)')+N'; it creates: '
    +ISNULL((SELECT STRING_AGG(CONVERT(nvarchar(max),object_type+N' '+object_name),N', ') FROM @objs),N'nothing'));
  IF PATINDEX(N'%@input nvarchar(max)%',@src COLLATE Latin1_General_100_CI_AS)=0 OR PATINDEX(N'%@estate[_]model[_]pk bigint%',@src COLLATE Latin1_General_100_CI_AS)=0
   INSERT @d(code,message) VALUES(N'MECHANIC_SIGNATURE_INVALID',N'the procedure takes @input nvarchar(max) and @estate_model_pk bigint, as the run-statement port executes it');
  IF @outId IS NOT NULL AND CHARINDEX(N''''+@outId+N'''',@src)=0
   INSERT @d(code,message) VALUES(N'MECHANIC_OUTCOME_CONTRACT_NOT_RETURNED',N'the source never names its outcome contract '+@outId+N'; the outcome carries it as contractId');
 END
 ELSE IF NOT EXISTS(SELECT 1 FROM @d)
  INSERT @d(code,message) VALUES(N'MECHANIC_SOURCE_REQUIRED',N'give mechanic.source, mechanic.from or an outcome contract for the scaffold');
 DECLARE @digest nvarchar(80)=CASE WHEN @src IS NOT NULL THEN
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@src COLLATE Latin1_General_100_BIN2_UTF8))),2)) END;
 SET @result=(SELECT N'capability-mechanic.v1' AS contractId,CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'COMPOSED' END AS status,
   @cap AS capabilityId,
   JSON_QUERY((SELECT @pname AS procedureName,@origin AS origin,@fromName AS clonedFrom,CASE WHEN @origin=N'clone' THEN @renamed END AS renamedIdentifiers,
     @src AS source,@digest AS sourceDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS mechanic,
   @digest AS digest,
   JSON_QUERY(ISNULL((SELECT N'mechanic' AS altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
