-- Estate only. The cache stores successful declaration projections, never run or session data.
IF OBJECT_ID(N'analysis.circuit_projection_cache',N'U') IS NULL
 CREATE TABLE analysis.circuit_projection_cache(
  selection binary(32) NOT NULL PRIMARY KEY,
  stamp varchar(64) NOT NULL, stored_at datetime2(7) NOT NULL,
  body nvarchar(max) NOT NULL CHECK(ISJSON(body)=1))
GO
CREATE OR ALTER PROCEDURE analysis.circuit_projection_stamp
 @model bigint, @stamp varchar(64) OUTPUT, @version bigint OUTPUT
WITH EXECUTE AS OWNER AS
BEGIN
 SET NOCOUNT ON
 SET @version=CHANGE_TRACKING_CURRENT_VERSION()
 DECLARE @definitions nvarchar(max)=(SELECT s.name AS [schema],o.name,o.modify_date
  FROM sys.objects o JOIN sys.schemas s ON s.schema_id=o.schema_id
  WHERE s.name IN ('analysis','model','source') AND o.type IN ('P','V','FN','IF','TF')
  ORDER BY s.name,o.name FOR JSON PATH)
 SET @stamp=LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONCAT(@model,':',@version,':',@definitions)),2))
END
GO
CREATE OR ALTER PROCEDURE analysis.circuit_projection_part
 @model bigint,@stamp varchar(64),@cap nvarchar(400),@ns nvarchar(400),@scenario nvarchar(400),
 @details bit,@only_kept bit,@body nvarchar(max) OUTPUT
WITH EXECUTE AS OWNER AS
BEGIN
 SET NOCOUNT ON
 DECLARE @selection nvarchar(max)=(SELECT @cap capabilityId,@ns namespaceId,@scenario scenarioId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
 DECLARE @key binary(32)=HASHBYTES('SHA2_256',CONCAT(@details,':',@selection))
 SET @body=NULL
 SELECT @body=body FROM analysis.circuit_projection_cache
 WHERE selection=@key AND stamp=@stamp AND stored_at>DATEADD(minute,-10,SYSUTCDATETIME())
 IF @body IS NOT NULL OR @only_kept=1 RETURN
 DECLARE @request nvarchar(max)=(SELECT JSON_QUERY(@selection) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),@raw nvarchar(max)
 IF @details=1
 BEGIN
  EXEC analysis.read_capability_details_document @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  IF ISNULL(JSON_VALUE(@raw,'$.status'),'')<>'READ' RETURN
  DECLARE @sets nvarchar(max)=(SELECT
   JSON_QUERY(@raw,'$.sets.capability_summary') capability_summary,
   JSON_QUERY(@raw,'$.sets.capability_intent') capability_intent,
   JSON_QUERY(@raw,'$.sets.contracts') contracts,
   JSON_QUERY(@raw,'$.sets.scenarios') scenarios,
   JSON_QUERY(@raw,'$.sets.scenario_events') scenario_events,
   JSON_QUERY(@raw,'$.sets.providers') providers,
   JSON_QUERY(@raw,'$.sets.request_named_dispatch') request_named_dispatch,
   JSON_QUERY(@raw,'$.sets.execution_graph_coverage') execution_graph_coverage
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
  SET @body=JSON_MODIFY(@raw,'$.sets',JSON_QUERY(@sets))
 END
 ELSE
 BEGIN
  EXEC analysis.read_live_scenario_circuit @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  IF ISNULL(JSON_VALUE(@raw,'$.status'),'')<>'AVAILABLE' RETURN
  SET @body=(SELECT JSON_VALUE(@raw,'$.capabilityId') capabilityId,JSON_VALUE(@raw,'$.namespaceId') namespaceId,
   JSON_VALUE(@raw,'$.scenarioId') scenarioId,JSON_VALUE(@raw,'$.snapshotDigest') snapshotDigest,
   JSON_VALUE(@raw,'$.presentationDigest') presentationDigest,JSON_VALUE(@raw,'$.readAt') readAt,
   JSON_QUERY(@raw,'$.scenarios') scenarios,JSON_QUERY(@raw,'$.nodes') nodes,
   JSON_QUERY(@raw,'$.operationBindings') operationBindings,JSON_QUERY(@raw,'$.observationMap') observationMap,
   JSON_QUERY((SELECT JSON_QUERY(j.value,'$.blueprint.providerPorts') AS [blueprint.providerPorts]
     FROM OPENJSON(@raw,'$.slides') j ORDER BY CONVERT(int,j.[key]) FOR JSON PATH)) slides
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
 END
 -- Serialize only replacement of one key. No long transaction around the underlying read.
 MERGE analysis.circuit_projection_cache WITH (HOLDLOCK) AS target
 USING (SELECT @key AS selection) AS src ON target.selection=src.selection
 WHEN MATCHED THEN UPDATE SET stamp=@stamp,stored_at=SYSUTCDATETIME(),body=@body
 WHEN NOT MATCHED THEN INSERT(selection,stamp,stored_at,body) VALUES(@key,@stamp,SYSUTCDATETIME(),@body);
 DELETE TOP (8) FROM analysis.circuit_projection_cache WHERE stored_at<DATEADD(minute,-10,SYSUTCDATETIME())
END
GO
CREATE OR ALTER PROCEDURE analysis.read_circuit_projection
 @input nvarchar(max),@kind varchar(16)
WITH EXECUTE AS OWNER AS
BEGIN
 SET NOCOUNT ON
 DECLARE @model bigint=TRY_CONVERT(bigint,JSON_VALUE(@input,'$.model')),
  @cap nvarchar(400)=JSON_VALUE(@input,'$.capabilityId'),@ns nvarchar(400)=NULLIF(JSON_VALUE(@input,'$.namespaceId'),''),
  @entry nvarchar(400)=NULLIF(JSON_VALUE(@input,'$.scenarioId'),''),
  @addresses nvarchar(max)=COALESCE(JSON_QUERY(@input,'$.addresses'),JSON_VALUE(@input,'$.addresses'),N'[]'),
  @stamp varchar(64),@version bigint,@details nvarchar(max),@deck nvarchar(max),@id nvarchar(400)
 IF @model IS NULL THROW 50001,'MODEL_PIN_REQUIRED',1;
 EXEC analysis.circuit_projection_stamp @model,@stamp OUTPUT,@version OUTPUT
 IF @kind='version'
 BEGIN
  SELECT (SELECT 'OK' status,@stamp stamp,@version changeVersion,@model estateModelPk FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value
  RETURN
 END
 IF NULLIF(@cap,'') IS NULL OR LEN(JSON_VALUE(@input,'$.capabilityId'))>400 OR LEN(JSON_VALUE(@input,'$.namespaceId'))>400
  OR LEN(JSON_VALUE(@input,'$.scenarioId'))>400 OR ISJSON(@addresses)<>1 OR LEFT(@addresses,1)<>'['
  OR LEN(@addresses)>4000 OR @kind NOT IN ('drawing','details')
 BEGIN SELECT N'{"status":"INVALID"}' value RETURN END
 DECLARE @scenes TABLE(n int IDENTITY PRIMARY KEY,body nvarchar(max))
 IF @kind='drawing'
 BEGIN
  EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,@entry,0,0,@deck OUTPUT
  IF @deck IS NULL BEGIN SELECT N'{"status":"MISSING"}' value RETURN END
  INSERT @scenes VALUES(@deck)
  SET @entry=JSON_VALUE(@deck,'$.scenarioId')
  SET @ns=JSON_VALUE(@deck,'$.namespaceId')
  DECLARE @stem nvarchar(2000)
  SELECT TOP (1) @stem=LEFT(a,LEN(a)-LEN(@entry))
  FROM OPENJSON(@deck,'$.observationMap.bindings') WITH (a nvarchar(2000) '$.semanticAddress',altitude varchar(40))
  WHERE altitude='scenario' AND RIGHT(a,LEN(@entry))=@entry COLLATE Latin1_General_100_BIN2
  DECLARE @more TABLE(id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY)
  INSERT @more SELECT DISTINCT s.id FROM OPENJSON(@deck,'$.scenarios') WITH (id nvarchar(400)) s
  JOIN OPENJSON(@addresses) a ON a.value=(@stem+s.id) COLLATE Latin1_General_100_BIN2
  WHERE s.id<>@entry COLLATE Latin1_General_100_BIN2
  WHILE EXISTS(SELECT 1 FROM @more)
  BEGIN
   SELECT TOP (1) @id=id FROM @more ORDER BY id
   EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,@id,0,0,@deck OUTPUT
   IF @deck IS NULL BEGIN SELECT N'{"status":"MISSING"}' value RETURN END
   INSERT @scenes VALUES(@deck)
   DELETE @more WHERE id=@id
  END
 END
 DECLARE @only bit=CASE WHEN @kind='drawing' THEN 1 ELSE 0 END
 EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,NULL,1,@only,@details OUTPUT
 IF @kind='details' AND @details IS NULL BEGIN SELECT N'{"status":"MISSING"}' value RETURN END
 DECLARE @after varchar(64),@v bigint
 EXEC analysis.circuit_projection_stamp @model,@after OUTPUT,@v OUTPUT
 IF @after<>@stamp BEGIN SELECT N'{"status":"CHANGED"}' value RETURN END
 SELECT (SELECT 'OK' status,@stamp stamp,@model estateModelPk,JSON_QUERY(@details) details,
  JSON_QUERY(COALESCE((SELECT '['+STRING_AGG(body,',') WITHIN GROUP (ORDER BY n)+']' FROM @scenes),'[]')) scenarios
  FOR JSON PATH,INCLUDE_NULL_VALUES,WITHOUT_ARRAY_WRAPPER) value
END
GO
GRANT EXECUTE ON analysis.read_circuit_projection TO sidefx_reader
GO
SELECT CHANGE_TRACKING_CURRENT_VERSION() AS version,estate_model_pk FROM source.current_model WHERE singleton_id=1
