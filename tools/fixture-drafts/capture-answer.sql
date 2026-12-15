CREATE PROCEDURE analysis.fixture_evidence_v1
 @event varchar(8), @scope nvarchar(64), @operation nvarchar(400)=NULL, @value nvarchar(max)=NULL, @result nvarchar(max)=NULL OUTPUT, @batch nvarchar(max)=NULL OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 SET @result=NULL;
 IF @scope IS NULL OR TRY_CONVERT(uniqueidentifier,@scope) IS NULL OR LEN(@scope)<>36 RETURN;
 DECLARE @slot nvarchar(120)=N'fixture.evidence.'+@scope, @doc nvarchar(max),@next nvarchar(max),@bytes bigint;
 DECLARE @countKey nvarchar(128)=@slot+N'.parts', @num int=0, @part int=0, @segment nvarchar(128),@chunk varbinary(7900),@blob varbinary(max)=0x;
 SET @num=ISNULL(TRY_CONVERT(int,SESSION_CONTEXT(@countKey)),0);
 IF @event='open' OR @event='close' OR @event='answer'
 BEGIN
  WHILE @part<@num AND @part<24 BEGIN
   SET @segment=@slot+N'.'+CONVERT(nvarchar(5),@part);
   SET @blob=@blob+CONVERT(varbinary(7900),SESSION_CONTEXT(@segment));
   IF @event IN ('open','close') EXEC sys.sp_set_session_context @key=@segment,@value=NULL;
   SET @part+=1;
  END;
  IF @event IN ('open','close') EXEC sys.sp_set_session_context @key=@countKey,@value=NULL;
  IF @num>0 AND @num<=24 SET @doc=CONVERT(nvarchar(max),DECOMPRESS(@blob));
 END;
 IF @batch IS NOT NULL AND @event='answer' SET @doc=@batch; ELSE IF @doc IS NULL SET @doc=analysis.fv_session_text(@slot);
 IF @event='open'
 BEGIN
  EXEC analysis.put_session_text @key=N'fixture.n',@value=NULL; EXEC analysis.put_session_text @key=N'fixture.size',@value=NULL; EXEC analysis.put_session_text @key=N'fixture.opt',@value=@scope;
  EXEC analysis.put_session_text @key=@slot,@value=N'{"contractId":"fixture-evidence.v2","answers":[]}';
  RETURN;
 END;
 IF @event='close' AND TRY_CONVERT(nvarchar(64),SESSION_CONTEXT(N'fixture.opt#0'))=@scope
 BEGIN
  DECLARE @audit nvarchar(max)=N'[]',@state nvarchar(max); DECLARE @count int=ISNULL(TRY_CONVERT(int,SESSION_CONTEXT(N'fixture.n#0')),0),@i int=0,@q nvarchar(120),@b64 nvarchar(max),@packet nvarchar(max),@op nvarchar(400),@v nvarchar(max);
  EXEC analysis.put_session_text @key=N'fixture.opt',@value=NULL; EXEC analysis.put_session_text @key=N'fixture.n',@value=NULL; EXEC analysis.put_session_text @key=N'fixture.size',@value=NULL;
  WHILE @i<@count AND @i<100 BEGIN
   SET @i+=1; SET @q=N'fixture.queue.'+@scope+N'.'+CONVERT(nvarchar(4),@i); DECLARE @fqPart int=0,@fqKey nvarchar(128),@fqBlob varbinary(max)=0x; WHILE @fqPart<18 BEGIN SET @fqKey=@q+N':'+CONVERT(nvarchar(5),@fqPart); IF SESSION_CONTEXT(@fqKey) IS NULL BREAK; SET @fqBlob=@fqBlob+CONVERT(varbinary(7900),SESSION_CONTEXT(@fqKey)); EXEC sys.sp_set_session_context @key=@fqKey,@value=NULL; SET @fqPart+=1; END; IF @fqPart=0 BEGIN SET @b64=analysis.fv_session_text(@q); EXEC analysis.put_session_text @key=@q,@value=NULL; END;
   IF @fqPart>0 SET @packet=CONVERT(nvarchar(max),DECOMPRESS(@fqBlob)); ELSE SET @packet=CONVERT(nvarchar(max),DECOMPRESS(CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@b64"))','varbinary(max)')));
   SET @op=JSON_VALUE(@packet,'$.operationId'); SET @v=JSON_QUERY(@packet,'$.value');
   EXEC analysis.fixture_evidence_v1 @event='answer',@scope=@scope,@operation=@op,@value=@v,@result=@state OUTPUT,@batch=@doc OUTPUT; SET @audit=JSON_MODIFY(@audit,'append $',JSON_QUERY((SELECT @op operationId,ISNULL(@state,'excluded') status FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
  END;
 END;
 IF @doc IS NULL RETURN;
 IF @event='close'
 BEGIN
  EXEC analysis.put_session_text @key=@slot,@value=NULL;
  IF ISJSON(@doc)=1 BEGIN SET @result=JSON_MODIFY(@doc,'$.coverage',JSON_QUERY(ISNULL(@audit,N'[]'))); IF DATALENGTH(CONVERT(varchar(max),@result COLLATE Latin1_General_100_BIN2_UTF8))>1572864 SET @result=@doc; END;
  RETURN;
 END;
 IF @event<>'answer' OR @operation IS NULL OR ISNULL(ISJSON(@value),0)<>1 OR DATALENGTH(@value)>524288 RETURN;
 IF JSON_VALUE(@doc,'$.contractId')<>N'fixture-evidence.v2' OR (SELECT COUNT(*) FROM OPENJSON(@doc,'$.answers'))>=128 RETURN;
 SET @bytes=DATALENGTH(CONVERT(varchar(max),@value COLLATE Latin1_General_100_BIN2_UTF8));
 IF @bytes>262144 RETURN;
 -- Reject the entire answer on a denied field, including serialized JSON within a scalar.
 DECLARE @nodes TABLE(n int IDENTITY(1,1),k nvarchar(4000),v nvarchar(max),t int,lvl int);
 INSERT @nodes(k,v,t,lvl) SELECT [key],value,type,1 FROM OPENJSON(@value);
 DECLARE @level int=1;
 WHILE 1=1
 BEGIN
  IF @level>24 OR (SELECT COUNT(*) FROM @nodes)>12000 RETURN;
  IF EXISTS (SELECT 1 FROM @nodes WHERE lvl=@level AND
    (LEN(k)>220 OR LOWER(REPLACE(REPLACE(REPLACE(REPLACE(k,'-',''),'_',''),' ',''),'.','')) COLLATE Latin1_General_100_CI_AI IN (N'authorization',N'proxyauthorization',N'xapikey',N'xgoogapikey',N'apikey',N'password',N'passwd',N'secret',N'clientsecret',N'token',N'accesstoken',N'refreshtoken',N'credential',N'credentials',N'credentialreference',N'opaquecredentialbinding',N'privatekey',N'vaultkeyhandle',N'environment',N'setcookie',N'cookie',N'accesskey',N'accountkey',N'connectionstring',N'idtoken',N'sessiontoken',N'bearertoken',N'sastoken',N'passwordhash',N'xfunctionskey',N'xauthtoken',N'headers',N'requestheaders',N'responseheaders',N'vault',N'vaulttext',N'keyservice',N'keyreference',N'vaultreference',N'credentialvalue',N'confidential',N'classified',N'classifieddata',N'sensitive',N'sensitivefields',N'classifiedfields',N'redacted',N'redaction',N'personaldata',N'signature',N'securitytoken',N'sessionid',N'secretvalue',N'privatekeydata',N'auth',N'fixtureevidence')
     OR (LOWER(REPLACE(REPLACE(REPLACE(REPLACE(k,'-',''),'_',''),' ',''),'.','')) COLLATE Latin1_General_100_CI_AI=N'credentialbinding' AND NOT (k COLLATE Latin1_General_100_BIN2=N'credentialBinding' AND ((t=5 AND v COLLATE Latin1_General_100_BIN2=N'{"disposition":"BOUND","detail":null}') OR (t=1 AND v COLLATE Latin1_General_100_BIN2=N'BOUND' AND DATALENGTH(v)=10)))) OR (t=1 AND (v COLLATE Latin1_General_100_CI_AI LIKE N'%bearer %' OR v LIKE N'%-----BEGIN%PRIVATE KEY%' OR v LIKE N'%?sig=%' OR v LIKE N'%&sig=%' OR v LIKE N'%[?&]api[_-]key=%' OR v LIKE N'%password=%' OR v LIKE N'%AccountKey=%' OR v LIKE N'%[?&]token=%' OR v LIKE N'sk-%' OR v LIKE N'%[ =:"]sk-[a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9]%' OR v LIKE N'%[[]REDACTED]%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"authorization"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"password"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"secret"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"access_token"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"api_key"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"token"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"credentialReference"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"classified"%')))) RETURN;
  INSERT @nodes(k,v,t,lvl) SELECT j.[key],j.value,j.type,@level+1 FROM @nodes p CROSS APPLY OPENJSON(CASE WHEN p.t IN(4,5) OR (p.t=1 AND ISJSON(p.v)=1) THEN p.v END) j WHERE p.lvl=@level;
  IF @@ROWCOUNT=0 BREAK;
  SET @level+=1;
 END;
 SET @next=JSON_MODIFY(@doc,'append $.answers',JSON_QUERY((SELECT @operation operationId,@value AS wire FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 IF DATALENGTH(CONVERT(varchar(max),@next COLLATE Latin1_General_100_BIN2_UTF8))>1572864 RETURN;
 -- Store bounded binary chunks. Never charge the session for base64 in UTF-16.
 IF @batch IS NOT NULL BEGIN SET @batch=@next; SET @result=N'retained'; RETURN; END;
 SET @blob=COMPRESS(@next);
 IF DATALENGTH(@blob)>158000 RETURN;
 DECLARE @pieces int=(DATALENGTH(@blob)+7899)/7900;
 BEGIN TRY
  SET @part=0;
  WHILE @part<@pieces OR @part<@num BEGIN
   SET @segment=@slot+N'.'+CONVERT(nvarchar(5),@part);
   SET @chunk=CASE WHEN @part<@pieces THEN SUBSTRING(@blob,@part*7900+1,7900) END;
   EXEC sys.sp_set_session_context @key=@segment,@value=@chunk;
   SET @part+=1;
  END;
  EXEC sys.sp_set_session_context @key=@countKey,@value=@pieces;
  SET @result=N'retained';
 END TRY BEGIN CATCH
  IF ERROR_NUMBER()<>15664 THROW;
  SET @part=0;
  WHILE @part<@pieces OR @part<@num BEGIN
   SET @segment=@slot+N'.'+CONVERT(nvarchar(5),@part);
   EXEC sys.sp_set_session_context @key=@segment,@value=NULL;
   SET @part+=1;
  END;
  EXEC sys.sp_set_session_context @key=@countKey,@value=NULL;
  EXEC analysis.put_session_text @key=@slot,@value=NULL;
 END CATCH;
END;