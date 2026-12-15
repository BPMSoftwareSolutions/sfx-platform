CREATE PROCEDURE analysis.fixture_evidence_v1
 @event varchar(8), @scope nvarchar(64), @operation nvarchar(400)=NULL, @value nvarchar(max)=NULL, @result nvarchar(max)=NULL OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 SET @result=NULL;
 IF @scope IS NULL OR TRY_CONVERT(uniqueidentifier,@scope) IS NULL OR LEN(@scope)<>36 RETURN;
 DECLARE @slot nvarchar(120)=N'fixture.evidence.'+@scope, @doc nvarchar(max),@next nvarchar(max),@bytes bigint;
 IF @event='open'
 BEGIN
  EXEC analysis.put_session_text @key=@slot,@value=N'{"contractId":"fixture-evidence.v1","answers":[]}';
  RETURN;
 END;
 SET @doc=analysis.fv_session_text(@slot);
 IF LEFT(@doc,1)=N'~'
 BEGIN
  DECLARE @encoded nvarchar(max)=SUBSTRING(@doc,2,LEN(@doc));
  DECLARE @compressed varbinary(max)=CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@encoded"))','varbinary(max)');
  SET @doc=CONVERT(nvarchar(max),DECOMPRESS(@compressed));
 END;
 IF @doc IS NULL RETURN;
 IF @event='close'
 BEGIN
  EXEC analysis.put_session_text @key=@slot,@value=NULL;
  IF ISJSON(@doc)=1 SET @result=@doc;
  RETURN;
 END;
 IF @event<>'answer' OR @operation IS NULL OR ISNULL(ISJSON(@value),0)<>1 OR DATALENGTH(@value)>524288 RETURN;
 IF JSON_VALUE(@doc,'$.contractId')<>N'fixture-evidence.v1' OR (SELECT COUNT(*) FROM OPENJSON(@doc,'$.answers'))>=64 RETURN;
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
    (LEN(k)>220 OR LOWER(REPLACE(REPLACE(REPLACE(REPLACE(k,'-',''),'_',''),' ',''),'.','')) COLLATE Latin1_General_100_CI_AI IN (N'authorization',N'proxyauthorization',N'xapikey',N'xgoogapikey',N'apikey',N'password',N'passwd',N'secret',N'clientsecret',N'token',N'accesstoken',N'refreshtoken',N'credential',N'credentials',N'credentialreference',N'opaquecredentialbinding',N'privatekey',N'vaultkeyhandle',N'environment',N'setcookie',N'cookie',N'accesskey',N'accountkey',N'connectionstring',N'idtoken',N'sessiontoken',N'bearertoken',N'sastoken',N'passwordhash',N'xfunctionskey',N'xauthtoken',N'headers',N'requestheaders',N'responseheaders',N'credentialbinding',N'vault',N'vaulttext',N'keyservice',N'keyreference',N'vaultreference',N'credentialvalue',N'confidential',N'classified',N'classifieddata',N'sensitive',N'sensitivefields',N'classifiedfields',N'redacted',N'redaction',N'personaldata',N'signature',N'securitytoken',N'sessionid',N'secretvalue',N'privatekeydata',N'auth',N'fixtureevidence')
     OR (t=1 AND (v COLLATE Latin1_General_100_CI_AI LIKE N'%bearer %' OR v LIKE N'%-----BEGIN%PRIVATE KEY%' OR v LIKE N'%?sig=%' OR v LIKE N'%&sig=%' OR v LIKE N'%[?&]api[_-]key=%' OR v LIKE N'%password=%' OR v LIKE N'%AccountKey=%' OR v LIKE N'%[?&]token=%' OR v LIKE N'sk-%' OR v LIKE N'%[ =:"]sk-[a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9][a-zA-Z0-9]%' OR v LIKE N'%[[]REDACTED]%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"authorization"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"password"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"secret"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"access_token"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"api_key"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"token"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"credentialReference"%' OR v COLLATE Latin1_General_100_CI_AI LIKE N'%"classified"%')))) RETURN;
  INSERT @nodes(k,v,t,lvl) SELECT j.[key],j.value,j.type,@level+1 FROM @nodes p CROSS APPLY OPENJSON(CASE WHEN p.t IN(4,5) OR (p.t=1 AND ISJSON(p.v)=1) THEN p.v END) j WHERE p.lvl=@level;
  IF @@ROWCOUNT=0 BREAK;
  SET @level+=1;
 END;
 SET @next=JSON_MODIFY(@doc,'append $.answers',JSON_QUERY((SELECT @operation operationId,JSON_QUERY(@value) value FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 IF DATALENGTH(CONVERT(varchar(max),@next COLLATE Latin1_General_100_BIN2_UTF8))>524288 RETURN;
 -- Limit the transient SQL session as well as the retained JSON.
 IF DATALENGTH(@next)>65536
 BEGIN
  DECLARE @packed varbinary(max)=COMPRESS(@next);
  SET @next=N'~'+CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@packed"))','nvarchar(max)');
 END;
 IF DATALENGTH(@next)>524288 RETURN;
 EXEC analysis.put_session_text @key=@slot,@value=@next;
END;