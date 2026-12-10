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
-- Reuse the exact reviewed selection, decoding, event and graph queries. The line
-- ranges are zero based and valid only for these two SQL Server definition hashes.
-- Skip navigation, conformance and transitive gap work the drawing never reads.
-- Both original procedures remain available. A later edit uses the full reader.
DECLARE @source nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('analysis.read_capability_details')),
 @wrapper nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('analysis.read_capability_details_document'))
IF @source IS NULL OR @wrapper IS NULL OR HASHBYTES('SHA2_256',@source)<>0x8d5cc9fa1e0197428386d8725b7960a764d25bec34ccd78b59dac9249e74768d
 OR HASHBYTES('SHA2_256',@wrapper)<>0xdddc61e9b6ec388dfb0fe3d46173ac841e520f67cc2d4cffc5af20fd8728b48c
 THROW 50001,'DRAWING_DETAILS_SOURCE_CHANGED',1;
DECLARE @lines TABLE(n int PRIMARY KEY,txt nvarchar(max))
INSERT @lines SELECT CONVERT(int,[key]),value FROM OPENJSON(N'["'+
 REPLACE(STRING_ESCAPE(REPLACE(REPLACE(@source,CHAR(13),''),CHAR(10),'~SFX_EOL~'),'json'),'~SFX_EOL~','","')+N'"]')
DECLARE @sql nvarchar(max)=N''
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 0 AND 369
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 432 AND 446
SET @sql+=N'SET @rd_json=(SELECT ''ROW'' row_state,cv.name selected_name,lbl.label declared_label,
 (SELECT COUNT(DISTINCT scenario_version_pk) FROM @scenario WHERE scenario_id IS NOT NULL) scenario_versions
 FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
 JOIN model.capability_version cv ON cv.capability_version_pk=@capv
 LEFT JOIN @labels lbl ON lbl.namespace_id=n.namespace_id COLLATE Latin1_General_100_BIN2
 AND lbl.declared_id=c.capability_id COLLATE Latin1_General_100_BIN2
 WHERE c.capability_pk=@cap_pk FOR JSON PATH)
INSERT #rd_set VALUES(1,''capability_summary'',COALESCE(@rd_json,N''[]''),0)'+CHAR(10)
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 727 AND 733
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 751 AND 758
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 788 AND 807
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 824 AND 830
SET @sql+=N'SET @rd_json=(SELECT DISTINCT ''ROW'' row_state,p.provider_id,lbl.label provider_label
 FROM @providers p LEFT JOIN @labels lbl ON lbl.namespace_id=N''sidefx:providers'' COLLATE Latin1_General_100_BIN2
 AND lbl.declared_id=p.provider_id COLLATE Latin1_General_100_BIN2
 WHERE p.provider_id IS NOT NULL ORDER BY p.provider_id FOR JSON PATH)
INSERT #rd_set VALUES(11,''providers'',COALESCE(@rd_json,N''[]''),0)'+CHAR(10)
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 3417 AND 3501
SET @sql+=N'SET @rd_json=(SELECT ''ROW'' row_state,a.scenario_id,a.authority_digest
 FROM #eg_cov v JOIN #eg_auth a ON a.execution_authority_version_pk=v.execution_authority_version_pk
 FOR JSON PATH)
INSERT #rd_set VALUES(41,''execution_graph_coverage'',COALESCE(@rd_json,N''[]''),0)'+CHAR(10)
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 3603 AND 3639
SET @sql+=N'SET @rd_json=(SELECT ''ROW'' row_state,operation_id,port_id,ordinal,capability_id_path,target_state,literal_target
 FROM #eg_dispatch FOR JSON PATH)
INSERT #rd_set VALUES(43,''request_named_dispatch'',COALESCE(@rd_json,N''[]''),0)'+CHAR(10)
SELECT @sql+=STRING_AGG(txt,CHAR(10)) WITHIN GROUP (ORDER BY n)+CHAR(10) FROM @lines WHERE n BETWEEN 4077 AND 4083
SET @sql=REPLACE(REPLACE(@sql,'CREATE   PROCEDURE analysis.read_capability_details',
 'CREATE OR ALTER PROCEDURE analysis.circuit_detail_sets'),'FROM #rd_set)<>45','FROM #rd_set)<>8')
SET @wrapper=REPLACE(REPLACE(@wrapper,'CREATE   PROCEDURE analysis.read_capability_details_document',
 'CREATE OR ALTER PROCEDURE analysis.circuit_detail_document'),'EXEC analysis.read_capability_details ',
 'EXEC analysis.circuit_detail_sets ')
EXEC sys.sp_executesql @sql
EXEC sys.sp_executesql @wrapper
GO
-- Reuse selection, source identity, map and field captions up to the rendering boundary.
-- The integrated renderer binds each declared provider to provider:<id> and call:<operation>.
-- The digest below identifies only the projected ports. No slide artwork is built on this path.
DECLARE @source nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('analysis.read_live_scenario_circuit')),
 @renderer nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('analysis.render_integrated_scenario_circuit'))
IF @source IS NULL OR @renderer IS NULL OR HASHBYTES('SHA2_256',@source)<>0x8f51f1a81a6d96c63df2378ab4498193650e1367b55ff805d640852638eb9862
 OR HASHBYTES('SHA2_256',@renderer)<>0xcfeae8e51efe65246ef30c300ef071765e2ddbf75391339539fc4fb9bb5ed7fc
 OR CHARINDEX(' DECLARE @calls TABLE',@source)=0
 THROW 50001,'DRAWING_SCENARIO_SOURCE_CHANGED',1;
SET @source=REPLACE(LEFT(@source,CHARINDEX(' DECLARE @calls TABLE',@source)-1),
 'CREATE   PROCEDURE analysis.read_live_scenario_circuit','CREATE OR ALTER PROCEDURE analysis.circuit_scenario')
 +N' DECLARE @portsOnly nvarchar(max)=(SELECT id operationId,N''provider:''+providerId providerId,N''call:''+id portNodeId
 FROM @ops WHERE providerId IS NOT NULL ORDER BY ordinal FOR JSON PATH)
 DECLARE @projectedSlides nvarchar(max)=(SELECT JSON_QUERY(@portsOnly) AS [blueprint.providerPorts] FOR JSON PATH)
 SET @result=(SELECT ''AVAILABLE'' status,@cap capabilityId,@ns namespaceId,@selected scenarioId,
  @snapshot snapshotDigest,CONVERT(varchar(33),SYSUTCDATETIME(),127)+''Z'' readAt,
  LOWER(CONVERT(varchar(64),HASHBYTES(''SHA2_256'',CONVERT(varbinary(max),@projectedSlides)),2)) providerPortsDigest,
  JSON_QUERY(@scenarios) scenarios,JSON_QUERY(@nodes) nodes,JSON_QUERY(@map) observationMap,
  JSON_QUERY((SELECT ordinal,id nodeId,portId,portVersion,portDigest,platformId,providerId,targetScenarioId
    FROM @ops ORDER BY ordinal FOR JSON PATH)) operationBindings,
  JSON_QUERY(@projectedSlides) slides FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
 IF @emit=1 SELECT @result AS value
END'
EXEC sys.sp_executesql @source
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
  IF HASHBYTES('SHA2_256',OBJECT_DEFINITION(OBJECT_ID('analysis.read_capability_details')))=0x8d5cc9fa1e0197428386d8725b7960a764d25bec34ccd78b59dac9249e74768d
   AND HASHBYTES('SHA2_256',OBJECT_DEFINITION(OBJECT_ID('analysis.read_capability_details_document')))=0xdddc61e9b6ec388dfb0fe3d46173ac841e520f67cc2d4cffc5af20fd8728b48c
   EXEC analysis.circuit_detail_document @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  ELSE EXEC analysis.read_capability_details_document @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  IF ISNULL(JSON_VALUE(@raw,'$.status'),'')<>'READ' RETURN
  DECLARE @sets nvarchar(max)=(SELECT
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.capability_intent') j
     CROSS APPLY OPENJSON(j.value) WITH ([field] nvarchar(max), [row_state] nvarchar(max), [scope] nvarchar(max), [terminal] bit, [value] nvarchar(max), [classification] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS capability_intent,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.capability_summary') j
     CROSS APPLY OPENJSON(j.value) WITH ([row_state] nvarchar(max), [scenario_versions] bigint, [selected_name] nvarchar(max), [declared_label] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS capability_summary,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.contracts') j
     CROSS APPLY OPENJSON(j.value) WITH ([contract_id] nvarchar(max), [contract_role] nvarchar(max), [row_state] nvarchar(max), [scenario_id] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS contracts,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.execution_graph_coverage') j
     CROSS APPLY OPENJSON(j.value) WITH ([authority_digest] nvarchar(max), [row_state] nvarchar(max), [scenario_id] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS execution_graph_coverage,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.providers') j
     CROSS APPLY OPENJSON(j.value) WITH ([provider_id] nvarchar(max), [row_state] nvarchar(max), [provider_label] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS providers,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.request_named_dispatch') j
     CROSS APPLY OPENJSON(j.value) WITH ([capability_id_path] nvarchar(max), [literal_target] nvarchar(max), [operation_id] nvarchar(max), [ordinal] bigint, [port_id] nvarchar(max), [row_state] nvarchar(max), [target_state] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS request_named_dispatch,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.scenario_events') j
     CROSS APPLY OPENJSON(j.value) WITH ([authority_reference_state] nvarchar(max), [event_id] nvarchar(max), [execution_authority_id] nvarchar(max), [responsibility] nvarchar(max), [row_state] nvarchar(max), [scenario_id] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS scenario_events,
   JSON_QUERY(COALESCE((SELECT r.* FROM OPENJSON(@raw,'$.sets.scenarios') j
     CROSS APPLY OPENJSON(j.value) WITH ([given] nvarchar(max), [row_state] nvarchar(max), [scenario_id] nvarchar(max), [scenario_name] nvarchar(max), [then] nvarchar(max), [when] nvarchar(max)) r
     ORDER BY CONVERT(int,j.[key]) FOR JSON PATH),N'[]')) AS scenarios
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)
  SET @body=JSON_MODIFY(@raw,'$.sets',JSON_QUERY(@sets))
 END
 ELSE
 BEGIN
  IF HASHBYTES('SHA2_256',OBJECT_DEFINITION(OBJECT_ID('analysis.read_live_scenario_circuit')))=0x8f51f1a81a6d96c63df2378ab4498193650e1367b55ff805d640852638eb9862
   AND HASHBYTES('SHA2_256',OBJECT_DEFINITION(OBJECT_ID('analysis.render_integrated_scenario_circuit')))=0xcfeae8e51efe65246ef30c300ef071765e2ddbf75391339539fc4fb9bb5ed7fc
   EXEC analysis.circuit_scenario @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  ELSE EXEC analysis.read_live_scenario_circuit @input=@request,@estate_model_pk=@model,@result=@raw OUTPUT,@emit=0
  IF ISNULL(JSON_VALUE(@raw,'$.status'),'')<>'AVAILABLE' RETURN
  SET @body=(SELECT JSON_VALUE(@raw,'$.capabilityId') capabilityId,JSON_VALUE(@raw,'$.namespaceId') namespaceId,
   JSON_VALUE(@raw,'$.scenarioId') scenarioId,JSON_VALUE(@raw,'$.snapshotDigest') snapshotDigest,
   JSON_VALUE(@raw,'$.presentationDigest') presentationDigest,JSON_VALUE(@raw,'$.providerPortsDigest') providerPortsDigest,JSON_VALUE(@raw,'$.readAt') readAt,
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
 -- The narrow reader can supply words on the first request too. If only words
 -- fail, preserve the layout and let the explicit details route report the error.
 BEGIN TRY
  EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,NULL,1,0,@details OUTPUT
 END TRY
 BEGIN CATCH
  IF @kind<>'drawing' OR XACT_STATE()=-1 THROW;
  SET @details=NULL
 END CATCH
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
