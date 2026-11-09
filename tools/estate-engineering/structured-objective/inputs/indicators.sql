CREATE PROCEDURE analysis.read_objective_contract_indicators_v1
 @conversation_id nvarchar(64)=NULL,@since datetime2(7)=NULL
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 IF @since IS NULL SET @since=DATEADD(day,-30,SYSUTCDATETIME());
 DECLARE @rows TABLE(artifact nvarchar(400),controller_revision nvarchar(71),turn_id int,stage nvarchar(30),j nvarchar(max));
 ;WITH retained AS(
  SELECT a.artifact_kind,a.registered_date,co.content_bytes,
   ROW_NUMBER() OVER(PARTITION BY a.artifact_kind ORDER BY a.content_artifact_pk) ordinal
  FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
  WHERE a.artifact_kind LIKE N'objective-pursuit:%#%' AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest
 ), docs AS(SELECT *,CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j FROM retained WHERE ordinal=1)
 INSERT @rows SELECT artifact_kind,JSON_VALUE(j,'$.control.controllerRevision'),TRY_CONVERT(int,JSON_VALUE(j,'$.turn')),JSON_VALUE(j,'$.control.objectiveState.stage'),j
 FROM docs WHERE ISJSON(j)=1 AND registered_date>=@since AND (@conversation_id IS NULL OR JSON_VALUE(j,'$.control.originalRequestId')=@conversation_id COLLATE Latin1_General_100_BIN2);
 DECLARE @checks TABLE(artifact nvarchar(400),edge int,revision nvarchar(71),before_count int,after_count int,status nvarchar(30),reason nvarchar(2048));
 DECLARE @artifact nvarchar(400),@j nvarchar(max),@a nvarchar(max),@b nvarchar(max),@edge int,@count int,@reason nvarchar(2048);
 DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT artifact,j FROM @rows;
 OPEN c; FETCH NEXT FROM c INTO @artifact,@j;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @count=(SELECT COUNT(*) FROM OPENJSON(@j,'$.control.handoffs')); SET @edge=1;
  WHILE @edge<@count
  BEGIN
   SET @a=JSON_QUERY(@j,'$.control.handoffs['+CONVERT(nvarchar(12),@edge-1)+']');
   SET @b=JSON_QUERY(@j,'$.control.handoffs['+CONVERT(nvarchar(12),@edge)+']'); SET @reason=NULL;
   BEGIN TRY
    EXEC analysis.objective_handoff_assert_v1 @prior=@a,@next=@b;
    IF ISNULL(JSON_VALUE(@a,'$.contractRevision'),N'')<>ISNULL(JSON_VALUE(@j,'$.control.objectiveState.contract.revisionDigest'),N'')
     OR ISNULL(JSON_VALUE(@a,'$.fixed.meaning'),N'')<>ISNULL(JSON_VALUE(@a,'$.contractRevision'),N'')
     OR ISNULL(JSON_VALUE(@a,'$.requestId'),N'')<>ISNULL(JSON_VALUE(@j,'$.control.originalRequestId'),N'')
     OR ISNULL(JSON_VALUE(@a,'$.fixed.principalId'),N'')<>ISNULL(JSON_VALUE(@j,'$.control.objectiveState.contract.body.principalId'),N'')
     OR ISNULL(JSON_VALUE(@a,'$.contractRevision'),N'')<>N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_canonical_json_v1(JSON_QUERY(@j,'$.control.objectiveState.contract.body'),0))),2))
     THROW 51000,N'OBJECTIVE_MEASURED_HANDOFF_NOT_BOUND_TO_RETAINED_CONTRACT',1;
   END TRY BEGIN CATCH SET @reason=ERROR_MESSAGE(); END CATCH;
   INSERT @checks SELECT @artifact,@edge,JSON_VALUE(@a,'$.contractRevision'),(SELECT COUNT(*) FROM OPENJSON(@a,'$.remaining')),
    (SELECT COUNT(*) FROM OPENJSON(@b,'$.remaining')),CASE WHEN @reason IS NULL THEN N'PASS_STRUCTURAL' ELSE N'FAIL' END,@reason;
   SET @edge+=1;
  END;
  FETCH NEXT FROM c INTO @artifact,@j;
 END;
 CLOSE c; DEALLOCATE c;
 SELECT artifact,controller_revision,turn_id,stage,
  CASE WHEN JSON_QUERY(j,'$.control.objectiveState.contract') IS NULL THEN N'NOT_ACCEPTED' ELSE N'RETAINED' END objective_status,
  JSON_VALUE(j,'$.control.objectiveState.contract.revisionDigest') objective_revision,
  JSON_VALUE(j,'$.control.selectorReceipt.model') selector_model,
  JSON_VALUE(j,'$.control.variationModel') variation_model,
  JSON_VALUE(j,'$.control.recoveryReason') recovery_reason,
  (SELECT COUNT(*) FROM @checks c WHERE c.artifact=r.artifact) measured_edges,
  CASE WHEN JSON_VALUE(j,'$.action') IN(N'CALL',N'ANSWER') AND JSON_VALUE(j,'$.blocked') IS NULL
   AND (SELECT COUNT(*) FROM @checks c WHERE c.artifact=r.artifact)<>2 THEN N'UNCOVERED' ELSE N'OBSERVED_ONLY' END structural_coverage
 FROM @rows r ORDER BY artifact;
 SELECT * FROM @checks ORDER BY artifact,edge;
 SELECT COUNT_BIG(*) observed_turns,
  (SELECT COUNT(*) FROM @checks WHERE status=N'PASS_STRUCTURAL' AND after_count<before_count) narrowing_edges,
  (SELECT COUNT(*) FROM @checks WHERE status=N'FAIL') failed_edges,
  N'UNVERIFIED: retained-turn diagnostics only. Join identity run/attempt inventory, exact role bindings, semantic quality and delivery assessment before SLO attainment. No rows is UNEVALUATED.' attainment
 FROM @rows;
END;
