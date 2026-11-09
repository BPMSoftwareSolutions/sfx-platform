-- Execute once in sfx-identity. Original trace bytes and completed runs are preserved.
SET NOCOUNT ON;
IF OBJECT_ID(N'evidence.run_trace_chunk',N'U') IS NULL THROW 51000,N'IDENTITY_EVIDENCE_DATABASE_REQUIRED',1;
IF OBJECT_ID(N'evidence.run_call_chain_chunk',N'U') IS NULL
 CREATE TABLE evidence.run_call_chain_chunk(
  run_id varchar(128) COLLATE Latin1_General_100_BIN2 NOT NULL,first_cursor bigint NOT NULL,
  last_cursor bigint NOT NULL,record_count int NOT NULL,source_digest binary(32) NOT NULL,
  indexed_at datetimeoffset(7) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_run_call_chain_chunk PRIMARY KEY(run_id,first_cursor,source_digest));
IF OBJECT_ID(N'evidence.run_call_chain_call',N'U') IS NULL
 CREATE TABLE evidence.run_call_chain_call(
  run_id varchar(128) COLLATE Latin1_General_100_BIN2 NOT NULL,cursor_id bigint NOT NULL,
  first_cursor bigint NOT NULL,source_digest binary(32) NOT NULL,event_at datetimeoffset(7) NULL,
  capability_id nvarchar(1024) NULL,root_execution_id nvarchar(max) COLLATE Latin1_General_100_BIN2 NULL,
  parent_execution_id nvarchar(max) COLLATE Latin1_General_100_BIN2 NULL,invoking_cell_id nvarchar(max) NULL,
  CONSTRAINT PK_run_call_chain_call PRIMARY KEY(run_id,cursor_id,source_digest));
GO
-- Internal ingestion: existing trace append operation and one-time historical backfill.
CREATE OR ALTER PROCEDURE evidence.index_run_call_chain_chunk
 @run_id varchar(128),@first_cursor bigint,@last_cursor bigint,@record_count int,@source_digest binary(32),
 @events_json nvarchar(max)=NULL,@source_input nvarchar(max)=NULL
AS
BEGIN
 SET NOCOUNT ON;
 -- Project the original native event array before it becomes Brotli-only evidence.
 IF @events_json IS NULL
 BEGIN
  IF LEFT(LTRIM(@source_input),1)=N'[' SET @events_json=@source_input;
  ELSE SELECT TOP(1) @events_json=j.value FROM OPENJSON(@source_input) j
   WHERE ISJSON(j.value)=1 AND LEFT(LTRIM(j.value),1)=N'[' AND EXISTS(
    SELECT 1 FROM OPENJSON(CASE WHEN ISJSON(j.value)=1 THEN j.value ELSE N'[]' END)
    WITH(cursor_id bigint '$.cursor') e WHERE e.cursor_id=@first_cursor);
 END;
 -- Missing projection cannot block the original trace append or masquerade as an empty chain.
 IF @events_json IS NULL RETURN;
 BEGIN TRANSACTION;
 IF NOT EXISTS(SELECT 1 FROM evidence.run_call_chain_chunk WITH(UPDLOCK,HOLDLOCK)
  WHERE run_id=@run_id COLLATE Latin1_General_100_BIN2 AND first_cursor=@first_cursor AND source_digest=@source_digest)
 BEGIN
  INSERT evidence.run_call_chain_call(run_id,cursor_id,first_cursor,source_digest,event_at,capability_id,root_execution_id,parent_execution_id,invoking_cell_id)
  SELECT @run_id,e.cursor_id,@first_cursor,@source_digest,e.event_at,p.capability_id,p.root_id,p.parent_id,p.cell_id
  FROM OPENJSON(@events_json) WITH(cursor_id bigint '$.cursor',event_at datetimeoffset(7) '$.at',kind nvarchar(100),payload nvarchar(max) AS JSON) e
  CROSS APPLY OPENJSON(e.payload) WITH(capability_id nvarchar(1024) '$.capabilityId',root_id nvarchar(max) '$.rootExecutionId',parent_id nvarchar(max) '$.parentRootExecutionId',cell_id nvarchar(max) '$.invokingCellId') p
  WHERE e.kind=N'nested-capability-invocation.v1';
  INSERT evidence.run_call_chain_chunk(run_id,first_cursor,last_cursor,record_count,source_digest)
  VALUES(@run_id,@first_cursor,@last_cursor,@record_count,@source_digest);
 END;
 COMMIT TRANSACTION;
END;
GO
CREATE OR ALTER PROCEDURE evidence.inspect_run_call_chain @run_id varchar(128)
AS
BEGIN
 SET NOCOUNT ON;
 DECLARE @source_snapshot_matches bit=0,@capability nvarchar(1024);
 SELECT @run_id=run_id,@capability=capability_id FROM evidence.run WHERE run_id=@run_id;
 IF NOT EXISTS(SELECT 1 FROM evidence.run_trace_chunk WHERE run_id=@run_id)
  THROW 51000,N'CALL_CHAIN_NATIVE_TRACE_NOT_RETAINED',1;
 IF EXISTS(SELECT 1 FROM evidence.run_trace_chunk t LEFT JOIN evidence.run_call_chain_chunk i
  ON i.run_id=t.run_id COLLATE Latin1_General_100_BIN2 AND i.first_cursor=t.first_cursor AND i.source_digest=t.content_digest
  WHERE t.run_id=@run_id AND (i.run_id IS NULL OR i.last_cursor<>t.last_cursor OR i.record_count<>t.record_count))
  THROW 51000,N'CALL_CHAIN_INDEX_INCOMPLETE_REPAIR_EVIDENCE_INGESTION',1;
 IF NOT EXISTS(SELECT 1 FROM evidence.run_trace_chunk WHERE run_id=@run_id AND HASHBYTES('SHA2_256',content)<>content_digest)
  SET @source_snapshot_matches=1;
 SELECT c.cursor_id,c.event_at,c.capability_id,c.root_execution_id,c.parent_execution_id,c.invoking_cell_id,
  CAST(NULL AS nvarchar(max)) enclosing_stage INTO #calls
 FROM evidence.run_call_chain_call c JOIN evidence.run_trace_chunk t ON t.run_id=c.run_id COLLATE SQL_Latin1_General_CP1_CI_AS
  AND t.first_cursor=c.first_cursor AND t.content_digest=c.source_digest WHERE c.run_id=@run_id COLLATE Latin1_General_100_BIN2;
 ;WITH ancestry AS(
  SELECT c.cursor_id,c.root_execution_id,c.invoking_cell_id top_cell FROM #calls c
  WHERE NOT EXISTS(SELECT 1 FROM #calls p WHERE p.root_execution_id=c.parent_execution_id AND p.cursor_id<c.cursor_id)
  UNION ALL SELECT c.cursor_id,c.root_execution_id,a.top_cell FROM #calls c JOIN ancestry a
   ON c.parent_execution_id=a.root_execution_id AND c.cursor_id>a.cursor_id
 ) UPDATE c SET enclosing_stage=CASE
  WHEN LEFT(a.top_cell,LEN(N'cell:mechanic:'+@capability+N'.'))=N'cell:mechanic:'+@capability+N'.'
  THEN SUBSTRING(a.top_cell,LEN(N'cell:mechanic:'+@capability+N'.')+1,2147483647) ELSE a.top_cell END
 FROM #calls c JOIN ancestry a ON a.cursor_id=c.cursor_id OPTION(MAXRECURSION 0);
 DECLARE @target_cursor bigint=(SELECT MIN(cursor_id) FROM #calls WHERE enclosing_stage=N'act'),@target nvarchar(1024);
 SELECT @target=capability_id FROM #calls WHERE cursor_id=@target_cursor;
 -- Historical display alias only. Selection and call discovery have no domain branch.
 DECLARE @label nvarchar(20)=CASE WHEN @target=N'resolve-equity-market-price-evidence-v2' THEN N'EV2' ELSE N'DISPATCH' END;
 SELECT @source_snapshot_matches source_snapshot_matches,cursor_id,event_at,capability_id,
  CASE WHEN @target_cursor IS NULL THEN NULL WHEN cursor_id<@target_cursor THEN N'BEFORE_'+@label
   WHEN cursor_id=@target_cursor THEN @label+N'_START' ELSE N'AFTER_'+@label+N'_START' END position,
  enclosing_stage enclosing_ov3_stage,root_execution_id
 FROM #calls ORDER BY cursor_id;
END;
GO
