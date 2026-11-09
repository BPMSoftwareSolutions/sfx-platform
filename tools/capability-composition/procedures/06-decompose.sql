CREATE OR ALTER PROCEDURE analysis.capability_composition_decompose
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, decomposition. Input capability-decompose-request.v1: {capabilityId, includeSource?}.
 -- Reads the capability's newest retained DSL (model.capability_dsl_source), compiles it with
 -- analysis.compile_capability_dsl and projects the canonical compiled document onto the composition altitudes:
 -- feature (meaning, inquiries, given/when/then), contracts (root input and outcome contracts, scenario variants)
 -- and mechanic (the procedure the run-statement binding executes, by reference). It checks the scenario and
 -- binding altitudes against the invariant sql-procedure-capability-scaffold.v1, and reports lineage: whether a
 -- committed capability-from-dsl change declared this DSL, and the installed procedure's definition digest.
 -- Output capability-composition.v1, the request body capability_composition_assemble accepts (proof empty).
 -- Reads the estate; writes nothing.
 DECLARE @lf nchar(1)=NCHAR(10),@estate bigint=COALESCE(@estate_model_pk,(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1));
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,altitude nvarchar(20),code nvarchar(80),message nvarchar(2000));
 DECLARE @dev TABLE(i int IDENTITY(1,1) PRIMARY KEY,altitude nvarchar(20),deviation nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(altitude,code,message) VALUES(N'source',N'DECOMPOSE_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END,
  @incl bit=CASE WHEN @ok=1 AND JSON_VALUE(@input,'$.includeSource')=N'true' THEN 1 ELSE 0 END;
 IF @ok=1 AND @cap IS NULL INSERT @d(altitude,code,message) VALUES(N'source',N'DECOMPOSE_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 DECLARE @dsl nvarchar(max)=NULL,@sdig nvarchar(80)=NULL,@skind nvarchar(100)=NULL,@sdate nvarchar(40)=NULL,@sbin binary(32)=NULL;
 IF @cap IS NOT NULL
 BEGIN
  SELECT TOP (1) @dsl=CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),@sbin=s.content_digest,
   @sdig=N'sha256:'+LOWER(CONVERT(varchar(64),s.content_digest,2)),@skind=s.source_kind,@sdate=CONVERT(nvarchar(33),s.recorded_date,126)
  FROM model.capability_dsl_source s JOIN source.content_object co ON co.content_digest=s.content_digest
  WHERE s.capability_id=@cap COLLATE Latin1_General_100_BIN2 ORDER BY s.recorded_date DESC,s.capability_dsl_source_pk DESC;
  IF @dsl IS NULL INSERT @d(altitude,code,message) VALUES(N'source',N'DECOMPOSE_SOURCE_DSL_NOT_RETAINED',N'no retained DSL source for '+@cap);
 END
 DECLARE @cres nvarchar(max)=NULL,@doc nvarchar(max)=NULL,@cdoc nvarchar(80)=NULL,@cstatus nvarchar(40)=NULL;
 IF @dsl IS NOT NULL
 BEGIN
  DECLARE @cr TABLE(value nvarchar(max));
  DECLARE @cin nvarchar(max)=(SELECT REPLACE(@dsl,NCHAR(13)+NCHAR(10),NCHAR(10)) AS source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  BEGIN TRY
   INSERT @cr EXEC analysis.compile_capability_dsl @input=@cin,@estate_model_pk=@estate;
   SET @cres=(SELECT TOP (1) value FROM @cr);
   SELECT @cstatus=JSON_VALUE(@cres,'$.status'),@cdoc=JSON_VALUE(@cres,'$.documentDigest'),@doc=JSON_QUERY(@cres,'$.document');
  END TRY
  BEGIN CATCH
   SET @cstatus=N'REFUSED';
   INSERT @d(altitude,code,message) VALUES(N'source',N'DECOMPOSE_SOURCE_NOT_COMPILED',LEFT(ERROR_MESSAGE(),2000));
  END CATCH
  IF @cstatus<>N'COMPILED' AND NOT EXISTS(SELECT 1 FROM @d)
   INSERT @d(altitude,code,message) VALUES(N'source',N'DECOMPOSE_SOURCE_NOT_COMPILED',N'the retained DSL compiles '+ISNULL(@cstatus,N'(no status)'));
 END
 DECLARE @sc nvarchar(max)=NULL,@inId nvarchar(400)=NULL,@outId nvarchar(400)=NULL,@pname nvarchar(400)=NULL,@stmt nvarchar(max)=NULL;
 IF @doc IS NOT NULL
 BEGIN
  IF (SELECT COUNT(*) FROM OPENJSON(@doc,'$.scenarios'))<>1 INSERT @dev(altitude,deviation) VALUES(N'scenario',N'the scaffold has exactly one scenario');
  SET @sc=JSON_QUERY(@doc,'$.scenarios[0]');
  SELECT @inId=JSON_VALUE(@sc,'$.inputContract'),@outId=JSON_VALUE(@sc,'$.outcomeContract');
  IF ISNULL(JSON_VALUE(@sc,'$.scenarioId'),N'')<>@cap OR ISNULL(JSON_VALUE(@sc,'$.root'),N'')<>N'true' OR ISNULL(JSON_VALUE(@sc,'$.terminal'),N'')<>N'true'
   INSERT @dev(altitude,deviation) VALUES(N'scenario',N'the scenario is named after the capability, root and terminal');
  DECLARE @expect TABLE(o int PRIMARY KEY,op nvarchar(400),port nvarchar(400),platform_id nvarchar(200),config nvarchar(max));
  INSERT @expect(o,op,port,platform_id,config) VALUES
   (0,@cap+N'.vault',@cap+N'-vault',N'sfx-vault-host-read-port.v1',N'{"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}'),
   (1,@cap+N'.credential',@cap+N'-credential',N'sfx-estate-credential-port.v1',N'{"providerId":"sfx-estate-database-credential","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"}}'),
   (2,@cap+N'.open',@cap+N'-open',N'sfx-vault-reference-open-port.v1',N'{"providerId":"sfx-vault-secret-service-reference","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}'),
   (3,@cap+N'.compute',@cap+N'-port',N'sfx-estate-run-statement-port.v1',NULL);
  IF (SELECT COUNT(*) FROM OPENJSON(@sc,'$.operations'))<>4
   OR EXISTS(SELECT 1 FROM @expect e LEFT JOIN OPENJSON(@sc,'$.operations') o ON CONVERT(int,o.[key])=e.o
    WHERE ISNULL(JSON_VALUE(o.value,'$.operationId'),N'')<>e.op OR ISNULL(JSON_VALUE(o.value,'$.portId'),N'')<>e.port OR ISNULL(JSON_VALUE(o.value,'$.kind'),N'')<>N'invoke-port')
   INSERT @dev(altitude,deviation) VALUES(N'scenario',N'the scenario runs .vault, .credential, .open and .compute in that order, each invoke-port on <id>-vault, -credential, -open and -port');
  IF (SELECT COUNT(*) FROM OPENJSON(@sc,'$.portBindings'))<>4
   OR EXISTS(SELECT 1 FROM @expect e LEFT JOIN OPENJSON(@sc,'$.portBindings') b ON JSON_VALUE(b.value,'$.portId')=e.port COLLATE Latin1_General_100_BIN2
    WHERE ISNULL(JSON_VALUE(b.value,'$.platformCapabilityId'),N'')<>e.platform_id
     OR (e.config IS NOT NULL AND ISNULL(JSON_QUERY(b.value,'$.configuration'),N'')<>e.config))
   INSERT @dev(altitude,deviation) VALUES(N'binding',N'the vault, credential and open ports bind the scaffold platforms with the scaffold configuration, and the compute port binds sfx-estate-run-statement-port.v1');
  SELECT @stmt=JSON_VALUE(b.value,'$.configuration.statement') FROM OPENJSON(@sc,'$.portBindings') b WHERE JSON_VALUE(b.value,'$.portId')=@cap+N'-port' COLLATE Latin1_General_100_BIN2;
  DECLARE @e1 int=CHARINDEX(N'EXEC ',ISNULL(@stmt,N'')),@e2 int=CHARINDEX(N' @input=@input,@estate_model_pk=@estate_model_pk;',ISNULL(@stmt,N''));
  IF @e1>0 AND @e2>@e1 SET @pname=SUBSTRING(@stmt,@e1+5,@e2-@e1-5);
  IF @pname IS NULL OR @stmt<>N'SET ARITHABORT ON;'+@lf+N'DECLARE @estate_model_pk bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);'+@lf
     +N'EXEC '+@pname+N' @input=@input,@estate_model_pk=@estate_model_pk;'
   OR ISNULL((SELECT JSON_VALUE(b.value,'$.configuration.resultColumn') FROM OPENJSON(@sc,'$.portBindings') b WHERE JSON_VALUE(b.value,'$.portId')=@cap+N'-port' COLLATE Latin1_General_100_BIN2),N'')<>N'value'
   INSERT @dev(altitude,deviation) VALUES(N'binding',N'the compute port runs the scaffold statement that executes one analysis procedure and reads its value column');
  IF @pname IS NOT NULL AND OBJECT_ID(@pname) IS NULL
   INSERT @d(altitude,code,message) VALUES(N'mechanic',N'DECOMPOSE_MECHANIC_NOT_INSTALLED',N'the binding executes '+@pname+N', which is not installed');
  IF NOT EXISTS(SELECT 1 FROM OPENJSON(@doc,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@inId COLLATE Latin1_General_100_BIN2)
   OR NOT EXISTS(SELECT 1 FROM OPENJSON(@doc,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@outId COLLATE Latin1_General_100_BIN2)
   INSERT @d(altitude,code,message) VALUES(N'contracts',N'DECOMPOSE_ROOT_CONTRACT_UNDECLARED',N'the document declares its root input and outcome contracts');
 END
 DECLARE @lineage nvarchar(max)=NULL;
 IF @cap IS NOT NULL AND @cdoc IS NOT NULL
  SET @lineage=(SELECT TOP (1) LOWER(CONVERT(nvarchar(36),e.change_id)) AS changeId,CONVERT(nvarchar(33),e.changed_at,126) AS changedAt
   FROM model.engineering_change e
   WHERE e.change_kind=N'capability-from-dsl' AND e.mode=N'commit' AND e.disposition=N'COMMITTED' AND e.object_name=@cap COLLATE Latin1_General_100_BIN2
     AND (e.source_digest=@sbin OR e.after_digest=TRY_CONVERT(binary(32),SUBSTRING(@cdoc,8,64),2))
   ORDER BY e.changed_at DESC,e.engineering_change_pk DESC FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 DECLARE @pdig nvarchar(80)=CASE WHEN @pname IS NOT NULL AND OBJECT_ID(@pname) IS NOT NULL
  THEN N'sha256:'+LOWER(CONVERT(varchar(64),analysis.fv_object_definition_digest(@pname),2)) END;
 DECLARE @inq nvarchar(max)=JSON_QUERY(@doc,'$.inquiries');
 DECLARE @feature nvarchar(max)=CASE WHEN @doc IS NOT NULL THEN (SELECT JSON_VALUE(@doc,'$.meaning.intent') AS intent,JSON_VALUE(@doc,'$.meaning.outcome') AS outcome,
   JSON_QUERY(@inq) AS inquiries,JSON_VALUE(@sc,'$.given') AS given,JSON_VALUE(@sc,'$.when') AS [when],JSON_VALUE(@sc,'$.then') AS [then] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END;
 DECLARE @contracts nvarchar(max)=CASE WHEN @doc IS NOT NULL THEN (SELECT
   JSON_QUERY((SELECT @inId AS contractId,JSON_QUERY((SELECT TOP (1) JSON_QUERY(c.value,'$.schema') FROM OPENJSON(@doc,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@inId COLLATE Latin1_General_100_BIN2)) AS [schema] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [input],
   JSON_QUERY((SELECT @outId AS contractId,JSON_QUERY((SELECT TOP (1) JSON_QUERY(c.value,'$.schema') FROM OPENJSON(@doc,'$.contracts') c WHERE JSON_VALUE(c.value,'$.id')=@outId COLLATE Latin1_General_100_BIN2)) AS [schema] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [output],
   JSON_QUERY(JSON_QUERY(@sc,'$.variants')) AS variants FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END;
 DECLARE @conformant bit=CASE WHEN @doc IS NOT NULL AND NOT EXISTS(SELECT 1 FROM @dev) THEN 1 ELSE 0 END;
 SET @result=(SELECT N'capability-composition.v1' AS contractId,CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'DECOMPOSED' END AS status,
   @cap AS capabilityId,JSON_QUERY(@feature) AS feature,JSON_QUERY(@contracts) AS contracts,
   JSON_QUERY((SELECT @pname AS procedureName,JSON_QUERY((SELECT @pname AS procedureName,JSON_QUERY(N'[]') AS renames FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [from],
     CASE WHEN @incl=1 AND @pname IS NOT NULL THEN OBJECT_DEFINITION(OBJECT_ID(@pname)) END AS installedDefinition FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS mechanic,
   JSON_QUERY(N'{"cases":[]}') AS proof,
   JSON_QUERY((SELECT @sdig AS dslDigest,@skind AS sourceKind,@sdate AS recordedDate,@cdoc AS documentDigest,
     CASE WHEN @lineage IS NOT NULL THEN CONVERT(bit,1) ELSE CONVERT(bit,0) END AS declaredFromRetainedDsl,JSON_QUERY(@lineage) AS declaration,
     @pname AS procedureName,@pdig AS definitionDigest,CASE WHEN @incl=1 THEN @dsl END AS dsl FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [source],
   JSON_QUERY((SELECT N'sql-procedure-capability-scaffold.v1' AS id,@conformant AS conformant,
     JSON_QUERY(ISNULL((SELECT altitude,deviation FROM @dev ORDER BY i FOR JSON PATH),N'[]')) AS deviations FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS scaffold,
   JSON_QUERY(ISNULL((SELECT altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
