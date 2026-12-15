-- Exercise the active collector in one isolated SQL session. No run is
-- admitted and no payload is returned. This is a transport check only.
SELECT CAST(NULL AS bigint) bytes,CAST(NULL AS int) chunks,CAST(NULL AS int) packets,CAST(NULL AS bigint) storedCharacters,CAST(NULL AS nvarchar(20)) integrity, CAST(NULL AS nvarchar(20)) classified WHERE 1=0;
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' OR SESSION_CONTEXT(N'fixture.opt#0') IS NOT NULL THROW 51000,'SCOPE_IN_USE',1;
DECLARE @scope nvarchar(64)=CONVERT(nvarchar(36),NEWID()),@answer nvarchar(max),@kept nvarchar(max),@i int=0;
DECLARE @digests nvarchar(max)=(SELECT STRING_AGG(CONVERT(nvarchar(max),h),'') FROM
 (SELECT TOP (30000) CONVERT(varchar(64),definition_digest,2) h FROM model.semantic_object_definition ORDER BY semantic_object_definition_pk DESC) d);
SET @answer=(SELECT @digests AS revisionDigests FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
IF DATALENGTH(@answer)<3200000 THROW 51000,'NOT_ENOUGH_SOURCE',1;
EXEC analysis.fixture_evidence_v1 @event='open',@scope=@scope;
-- Exercise a provider handoff as well as direct objective answers.
EXEC analysis.put_session_text @key=N'fixture.n',@value=N'1';
EXEC sys.sp_executesql N'DECLARE sfx_fixture_port_1 CURSOR GLOBAL FORWARD_ONLY STATIC READ_ONLY FOR SELECT @op,@v; OPEN sfx_fixture_port_1;',
 N'@op nvarchar(400),@v nvarchar(max)',N'probe.revisions',@answer;
WHILE @i<129 BEGIN
 SET @i+=1;
 EXEC analysis.fixture_evidence_v1 @event='answer',@scope=@scope,@operation=N'probe.ordinal',@value=N'{"status":"READ"}';
END;
EXEC analysis.fixture_evidence_v1 @event='answer',@scope=@scope,@operation=N'probe.exclusion',@value=N'{"classified":true}';
EXEC analysis.fixture_evidence_v1 @event='close',@scope=@scope,@result=@kept OUTPUT;
DECLARE @blocks TABLE(n int PRIMARY KEY,v varbinary(max));
INSERT @blocks SELECT ordinal,DECOMPRESS(CAST('' AS xml).value('xs:base64Binary(sql:column("c.data"))','varbinary(max)'))
FROM OPENJSON(@kept,'$.answers[0].chunks') WITH(ordinal int,data varchar(max)) c;
DECLARE @decoded varbinary(max)=0x;
SET @i=0;
WHILE @i<(SELECT COUNT(*) FROM @blocks) BEGIN SELECT @decoded=@decoded+v FROM @blocks WHERE n=@i; SET @i+=1; END;
IF ISNULL(HASHBYTES('SHA2_256',@decoded),0x)<>HASHBYTES('SHA2_256',CONVERT(varchar(max),@answer COLLATE Latin1_General_100_BIN2_UTF8))
 OR ISNULL(JSON_VALUE(@kept,'$.answers[130].status'),'')<>'excluded' OR JSON_QUERY(@kept,'$.answers[130].chunks') IS NOT NULL
 OR CURSOR_STATUS('global','sfx_fixture_port_1')<>-3 OR CURSOR_STATUS('global','sfx_fixture_packet_2')<>-3
 OR SESSION_CONTEXT(N'fixture.opt#0') IS NOT NULL THROW 51000,'PROBE_FAILED',1;
SELECT DATALENGTH(@decoded) bytes,@i chunks,(SELECT COUNT(*) FROM OPENJSON(@kept,'$.answers')) packets,
 DATALENGTH(@kept)/2 storedCharacters,N'MATCH' integrity,N'EXCLUDED' classified;
