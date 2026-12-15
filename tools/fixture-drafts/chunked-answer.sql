CREATE PROCEDURE analysis.fixture_evidence_v1
 @event varchar(8), @scope nvarchar(64), @operation nvarchar(400)=NULL, @value nvarchar(max)=NULL, @result nvarchar(max)=NULL OUTPUT, @batch nvarchar(max)=NULL OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 SET @result=NULL;
 IF NULLIF(@scope,N'') IS NULL RETURN;
 IF TRY_CONVERT(uniqueidentifier,@scope) IS NULL OR LEN(@scope)<>36 SET @scope=LOWER(CONVERT(nvarchar(36),CONVERT(uniqueidentifier,CONVERT(binary(16),HASHBYTES('SHA2_256',N'fixture-scope:'+@scope)))));
 DECLARE @owner nvarchar(64)=TRY_CONVERT(nvarchar(64),SESSION_CONTEXT(N'fixture.opt#0'));
 IF @event<>'open' AND (@owner IS NULL OR @owner<>@scope) RETURN;
 -- A cursor is private to the SQL connection, including across statement calls.
 -- Only the counter and the owner are session-context values. No estate rows.
 DECLARE @n int=ISNULL(TRY_CONVERT(int,SESSION_CONTEXT(N'fixture.n#0')),0),
  @i int=0,@cursor nvarchar(128),@stmt nvarchar(max),@item nvarchar(max);
 IF @event IN ('open','close')
 BEGIN
  DECLARE @packets TABLE(i int PRIMARY KEY,packet nvarchar(max) NOT NULL);
  WHILE @i<@n
  BEGIN
   SET @i+=1;
   SET @cursor=N'sfx_fixture_packet_'+CONVERT(nvarchar(12),@i);
   IF CURSOR_STATUS('global',@cursor)=-3
   BEGIN
    -- These ports have a separate principal. Inspect their projections
    -- here, under the original owner, before writing any retained data.
    SET @cursor=N'sfx_fixture_port_'+CONVERT(nvarchar(12),@i);
    IF CURSOR_STATUS('global',@cursor)=-3 CONTINUE;
    SET @stmt=CASE WHEN @event='close' THEN N'FETCH NEXT FROM GLOBAL '+@cursor+N' INTO @o,@v; ' ELSE N'' END+
     N'DEALLOCATE GLOBAL '+@cursor+N';';
    EXEC sys.sp_executesql @stmt,N'@o nvarchar(400) OUTPUT,@v nvarchar(max) OUTPUT',@operation OUTPUT,@value OUTPUT;
    IF @event='close'
    BEGIN
     EXEC analysis.fixture_evidence_v1 @event='encode',@scope=@scope,@operation=@operation,@value=@value,@result=@item OUTPUT;
     IF @item IS NULL SET @item=(SELECT @operation operationId,N'excluded' status FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
     INSERT @packets VALUES(@i,@item);
    END;
   END
   ELSE
   BEGIN
    SET @item=NULL;
    SET @stmt=CASE WHEN @event='close' THEN N'FETCH NEXT FROM GLOBAL '+@cursor+N' INTO @p; ' ELSE N'' END+
     N'DEALLOCATE GLOBAL '+@cursor+N';';
    EXEC sys.sp_executesql @stmt,N'@p nvarchar(max) OUTPUT',@item OUTPUT;
    IF @event='close' AND @item IS NOT NULL INSERT @packets VALUES(@i,@item);
   END;
  END;
  EXEC analysis.put_session_text @key=N'fixture.n',@value=NULL;
  IF @event='open'
  BEGIN
   EXEC analysis.put_session_text @key=N'fixture.opt',@value=@scope;
   RETURN;
  END;
  EXEC analysis.put_session_text @key=N'fixture.opt',@value=NULL;
  IF (SELECT COUNT(*) FROM @packets)<>@n THROW 51000,'EVIDENCE_PACKET_MISSING',1;
  SELECT @result=N'{"contractId":"fixture-evidence.v3","answers":['+
   ISNULL(STRING_AGG(packet,N',') WITHIN GROUP(ORDER BY i),N'')+N']}' FROM @packets;
  RETURN;
 END;
 IF @event='answer' AND @operation IS NOT NULL
 BEGIN
  EXEC analysis.fixture_evidence_v1 @event='encode',@scope=@scope,@operation=@operation,@value=@value,@result=@item OUTPUT;
  IF @item IS NULL SET @item=(SELECT @operation operationId,N'excluded' status FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  SET @n+=1;
  SET @cursor=N'sfx_fixture_packet_'+CONVERT(nvarchar(12),@n);
  DECLARE @count nvarchar(12)=CONVERT(nvarchar(12),@n);
  EXEC analysis.put_session_text @key=N'fixture.n',@value=@count;
  SET @stmt=N'DECLARE '+@cursor+N' CURSOR GLOBAL FORWARD_ONLY STATIC READ_ONLY FOR SELECT @p; OPEN '+@cursor+N';';
  EXEC sys.sp_executesql @stmt,N'@p nvarchar(max)',@item;
  SET @result=ISNULL(JSON_VALUE(@item,'$.status'),N'retained');
  RETURN;
 END;
 IF @event<>'encode' OR @operation IS NULL OR ISNULL(ISJSON(@value),0)<>1 RETURN;
 IF @operation=N'http-exchange.return:body' AND JSON_QUERY(@value,'$.opaqueCredentialBinding') IS NOT NULL SET @value=JSON_MODIFY(@value,'$.opaqueCredentialBinding',NULL);
 IF @operation=N'http-exchange.assign:public' AND JSON_QUERY(@value,'$.request.context.opaqueCredentialBinding') IS NOT NULL SET @value=JSON_MODIFY(@value,'$.request.context.opaqueCredentialBinding',NULL);
 /* PUBLIC_ANSWER_CHECKS */
 -- Byte slices may split a UTF-8 scalar. The consumer decodes the ordered
 -- stream once, checks its length and digest, then verifies the original call.
 DECLARE @raw varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@value COLLATE Latin1_General_100_BIN2_UTF8));
 DECLARE @parts TABLE(ordinal int PRIMARY KEY,data varbinary(max) NOT NULL);
 DECLARE @pos bigint=1;
 WHILE @pos<=DATALENGTH(@raw)
 BEGIN
  INSERT @parts VALUES((@pos-1)/49152,COMPRESS(SUBSTRING(@raw,@pos,49152)));
  SET @pos+=49152;
 END;
 SET @result=(SELECT @operation operationId,DATALENGTH(@raw) byteLength,
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',@raw),2)) digest,
  JSON_QUERY((SELECT ordinal,data FROM @parts ORDER BY ordinal FOR JSON PATH)) chunks
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
END;
