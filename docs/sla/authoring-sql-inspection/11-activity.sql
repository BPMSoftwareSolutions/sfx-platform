-- Q11: sidefx. Inlined installed SELECT-only activity calculation; does not call a procedure.
-- Set @case to 1 (drafter), 2 (canonical feature), or 3 (workflow start).
-- Matches original inputs and availability cutoff. Current source restrictions are not historized.
-- The original outputs in Q08.5 remain the evidence of what was returned then.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DECLARE @case int=1;
DECLARE @input nvarchar(max)=CASE @case
 WHEN 1 THEN N'{"start":"2026-11-07T00:00:00Z","end":"2026-11-07T21:22:00Z","asOf":"2026-11-07T21:22:00Z","capabilityId":"draft-capability-from-spec"}'
 WHEN 2 THEN N'{"start":"2026-11-07T00:00:00Z","end":"2026-11-07T21:22:00Z","asOf":"2026-11-07T21:22:00Z","capabilityId":"author-canonical-feature"}'
 WHEN 3 THEN N'{"start":"2026-11-02T00:00:00Z","end":"2026-11-03T00:00:00Z","asOf":"2026-11-07T21:22:00Z","capabilityId":"start-workflow-run"}' END;
IF @input IS NULL THROW 51000,'INSPECTION_CASE_MUST_BE_1_2_OR_3',1;
BEGIN
  SET NOCOUNT ON;
  IF @input IS NOT NULL AND (ISJSON(@input)<>1 OR LEFT(LTRIM(@input),1)<>N'{') THROW 51000,N'ESTATE_ACTIVITY_REQUEST_INVALID',1;
  DECLARE @start datetime2=COALESCE(TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.start'),126),TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.start')));
  DECLARE @end datetime2=COALESCE(TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.end'),126),TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.end')));
  DECLARE @as_of datetime2=COALESCE(TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.asOf'),126),TRY_CONVERT(datetime2,JSON_VALUE(@input,N'$.asOf')));
  DECLARE @capability_id nvarchar(400)=NULLIF(JSON_VALUE(@input,N'$.capabilityId'),N'');
  DECLARE @source_id nvarchar(200)=NULLIF(JSON_VALUE(@input,N'$.sourceId'),N'');
  DECLARE @run_id nvarchar(200)=NULLIF(JSON_VALUE(@input,N'$.instance.runId'),N'');
  DECLARE @root_id nvarchar(200)=NULLIF(JSON_VALUE(@input,N'$.instance.rootExecutionId'),N'');
  IF @start IS NOT NULL AND @end IS NOT NULL AND @end<=@start THROW 51000,N'ESTATE_ACTIVITY_INTERVAL_INVALID',1;
  IF @start IS NOT NULL AND @end IS NOT NULL AND DATEDIFF(hour,@start,@end)>24 THROW 51000,N'ESTATE_ACTIVITY_INTERVAL_TOO_LARGE',1;
  DECLARE @facts TABLE(source_id nvarchar(200),run_id nvarchar(200),root_execution_id nvarchar(200),kind nvarchar(40),
    capability_id nvarchar(400),admission_ref nvarchar(400),root_kind nvarchar(20),available_at datetime2);
  INSERT @facts
  SELECT s.source_id,f.run_id,ISNULL(f.root_execution_id,N''),f.kind,f.capability_id,f.admission_ref,
    CASE WHEN f.parent_root_execution_id IS NULL AND f.invoking_cell_execution_id IS NULL THEN N'independent' ELSE N'nested' END,
    f.available_at
  FROM model.execution_fact f JOIN model.execution_source s ON s.execution_source_pk=f.source_pk
  WHERE (@as_of IS NULL OR f.available_at<=@as_of)
    AND (@capability_id IS NULL OR f.capability_id=@capability_id COLLATE Latin1_General_100_BIN2)
    AND (@source_id IS NULL OR s.source_id=@source_id COLLATE Latin1_General_100_BIN2)
    AND (@run_id IS NULL OR f.run_id=@run_id COLLATE Latin1_General_100_BIN2)
    AND (@root_id IS NULL OR ISNULL(f.root_execution_id,N'')=@root_id COLLATE Latin1_General_100_BIN2);
  DECLARE @inst TABLE(run_id nvarchar(200),root_execution_id nvarchar(200),capability_id nvarchar(400),
    admitted_at datetime2,evidence_ref nvarchar(400),state nvarchar(20),root_kinds nvarchar(40),sources nvarchar(2000));
  INSERT @inst(run_id,root_execution_id,capability_id,admitted_at,evidence_ref,state,root_kinds)
  SELECT f.run_id,f.root_execution_id,
    MIN(CASE WHEN f.kind=N'admission' THEN f.capability_id END),
    MIN(CASE WHEN f.kind=N'admission' THEN f.available_at END),
    MIN(CASE WHEN f.kind=N'admission' THEN f.admission_ref END),
    CASE WHEN MAX(CASE WHEN f.kind=N'failure' THEN 1 ELSE 0 END)=1 THEN N'FAILED' ELSE N'ACTIVE' END,
    MAX(f.root_kind)
  FROM @facts f GROUP BY f.run_id,f.root_execution_id;
  DELETE @inst WHERE admitted_at IS NULL;
  UPDATE i SET i.state=N'RETURNED' FROM @inst i
  WHERE i.state=N'ACTIVE' AND EXISTS(SELECT 1 FROM @facts r WHERE r.run_id=i.run_id AND r.root_execution_id=i.root_execution_id AND r.kind=N'return');
  UPDATE i SET i.sources=(SELECT STRING_AGG(v.value,N';') FROM (SELECT DISTINCT f2.source_id AS value FROM @facts f2 WHERE f2.run_id=i.run_id AND f2.root_execution_id=i.root_execution_id) v) FROM @inst i;
  DECLARE @instances nvarchar(max)=(
    SELECT i.run_id AS runId,i.root_execution_id AS rootExecutionId,i.capability_id AS capabilityId,
      CONVERT(nvarchar(30),i.admitted_at,126)+N'Z' AS admittedAt,i.state,
      i.evidence_ref AS evidenceRef,i.root_kinds AS rootKinds,i.sources
    FROM @inst i
    WHERE (@start IS NULL OR i.admitted_at>=@start) AND (@end IS NULL OR i.admitted_at<@end)
    ORDER BY i.admitted_at DESC,i.run_id,i.root_execution_id FOR JSON PATH);
  DECLARE @instance_count int=ISNULL((SELECT COUNT(*) FROM OPENJSON(@instances)),0);
  DECLARE @conflicts int=(SELECT COUNT(*) FROM model.execution_fact_diagnostic d WHERE d.state=N'CONFLICT_WITHHELD' AND (@as_of IS NULL OR d.recorded_at<=@as_of));
  DECLARE @through datetime2=(SELECT MAX(f.available_at) FROM @facts f);
  DECLARE @restricted int=(SELECT COUNT(*) FROM model.execution_source s WHERE s.state IN (N'disconnected',N'restricted'));
  DECLARE @interval nvarchar(max)=(SELECT CONVERT(nvarchar(30),@start,126) AS [start],CONVERT(nvarchar(30),@end,126) AS [end] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  -- The expected nested population with declared provenance: every retained flight step (fly-flight-step and the step's capability,
  -- or the no-op read a skipped step dispatches) and every executed OV3 call in the interval. Without an interval, or with a source,
  -- run or root filter, the population is not established and coverage is never complete.
  DECLARE @expected_total int=NULL,@missing_total int=NULL,@missing nvarchar(max)=NULL;
  IF @start IS NOT NULL AND @end IS NOT NULL AND @source_id IS NULL AND @run_id IS NULL AND @root_id IS NULL
  BEGIN
    DECLARE @exp TABLE(capability_id nvarchar(400));
    INSERT @exp SELECT N'fly-flight-step' FROM model.content_artifact a
      WHERE a.artifact_kind LIKE N'flight-step:%' AND a.registered_date>=@start AND a.registered_date<@end AND (@as_of IS NULL OR a.registered_date<=@as_of);
    INSERT @exp SELECT CASE WHEN JSON_VALUE(x.b,N'$.status')=N'NOT_RUN' THEN N'read-dsl-authoring-fingerprint' ELSE JSON_VALUE(x.b,N'$.capabilityId') END
      FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
      CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes)) AS b) x
      WHERE a.artifact_kind LIKE N'flight-step:%' AND a.registered_date>=@start AND a.registered_date<@end AND (@as_of IS NULL OR a.registered_date<=@as_of) AND ISJSON(x.b)=1;
    INSERT @exp SELECT JSON_VALUE(x.b,N'$.capability')
      FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
      CROSS APPLY (SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes)) AS b) x
      WHERE a.artifact_kind LIKE N'objective-pursuit:%#%' AND a.registered_date>=@start AND a.registered_date<@end AND (@as_of IS NULL OR a.registered_date<=@as_of)
        AND ISJSON(x.b)=1 AND JSON_VALUE(x.b,N'$.action')=N'CALL' AND JSON_VALUE(x.b,N'$.blocked') IS NULL;
    IF @capability_id IS NOT NULL DELETE @exp WHERE ISNULL(capability_id,N'')<>@capability_id COLLATE Latin1_General_100_BIN2;
    DECLARE @gap TABLE(capability_id nvarchar(400),expected int,observed int);
    INSERT @gap SELECT e.capability_id,e.n,(SELECT COUNT(*) FROM @inst i WHERE i.capability_id=e.capability_id AND i.root_kinds=N'nested' AND i.admitted_at>=@start AND i.admitted_at<@end)
      FROM (SELECT capability_id,COUNT(*) AS n FROM @exp WHERE capability_id IS NOT NULL GROUP BY capability_id) e;
    SET @expected_total=ISNULL((SELECT SUM(expected) FROM @gap),0);
    SET @missing_total=ISNULL((SELECT SUM(expected-observed) FROM @gap WHERE expected>observed),0);
    SET @missing=(SELECT capability_id AS capabilityId,expected,observed FROM @gap WHERE expected>observed ORDER BY expected-observed DESC,capability_id FOR JSON PATH);
  END
  DECLARE @coverage nvarchar(max)=(SELECT CONVERT(bit,CASE WHEN @restricted>0 OR @expected_total IS NULL OR @missing_total>0 THEN 0 ELSE 1 END) AS complete,
    CASE WHEN @through IS NULL THEN NULL ELSE CONVERT(nvarchar(30),@through,126)+N'Z' END AS [through],
    @expected_total AS expectedNested,@missing_total AS missingNested,JSON_QUERY(@missing) AS missing,
    CASE WHEN @expected_total IS NULL THEN N'counts are admitted execution instances; availability max(occurredAt,recordedAt); conflicts withheld; complete is never claimed without an interval or under a source, run or root filter, because the expected nested population is not established'
     ELSE N'counts are admitted execution instances; availability max(occurredAt,recordedAt); conflicts withheld; complete requires an admitted nested instance for every retained flight step (fly-flight-step and its capability, or the no-op read of a skipped step) and every executed OV3 call in the interval' END AS basis FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  DECLARE @counts nvarchar(max)=(SELECT @instance_count AS admittedInstances,@conflicts AS conflictsWithheld FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  SELECT (SELECT N'estate-activity-result.v1' AS contractId,
    CASE WHEN @instance_count=0 AND @restricted>0 THEN N'PARTIAL' ELSE N'READ' END AS status,
    JSON_QUERY(@interval) AS interval,
    JSON_QUERY(@coverage) AS coverage,
    CASE WHEN @through IS NULL THEN NULL ELSE N'v1:'+CONVERT(nvarchar(30),@through,126) END AS [cursor],
    JSON_QUERY(@instances) AS instances,
    JSON_QUERY(@counts) AS counts,
    CASE WHEN @instance_count=0 THEN N'no matching observations' ELSE NULL END AS note
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;
END;
