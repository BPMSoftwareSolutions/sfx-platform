CREATE OR ALTER PROCEDURE analysis.capability_composition_assemble
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, assembly. Input capability-composition.v1:
 -- {capabilityId, feature, contracts, mechanic, proof} where each member is the request body of its altitude
 -- (capability_composition_feature, _contracts, _mechanic, _proof). Each altitude is composed and checked by its
 -- own procedure. The scenario and binding altitudes are the invariant SQL-procedure capability scaffold
 -- (sql-procedure-capability-scaffold.v1): one root terminal scenario whose four operations open the vault, the
 -- estate credential and the vault reference and then run one statement that executes the mechanic procedure.
 -- The assembled DSL is compiled by analysis.compile_capability_dsl. Output capability-candidate.v1: status
 -- COMPOSED only when every altitude composed and the DSL compiled, the DSL and its digest, the compile receipt,
 -- the procedure source and digest, the proof with its draft sample, and diagnostics that name their altitude.
 -- Reads the estate; writes nothing. The candidate is the input of the preflight and draft record that follow.
 DECLARE @lf nchar(1)=NCHAR(10),@estate bigint=COALESCE(@estate_model_pk,(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1));
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,altitude nvarchar(20),code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(altitude,code,message) VALUES(N'composition',N'COMPOSITION_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 IF @ok=1 AND @cap IS NULL INSERT @d(altitude,code,message) VALUES(N'composition',N'COMPOSITION_CAPABILITY_ID_REQUIRED',N'capabilityId is required');
 DECLARE @rf nvarchar(max),@rc nvarchar(max),@rm nvarchar(max),@rp nvarchar(max),@req nvarchar(max);
 IF @cap IS NOT NULL
 BEGIN
  SET @req=(SELECT @cap AS capabilityId,JSON_QUERY(JSON_QUERY(@input,'$.feature')) AS feature FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_feature @input=@req,@estate_model_pk=@estate,@result=@rf OUTPUT,@emit=0;
  SET @req=(SELECT @cap AS capabilityId,JSON_QUERY(JSON_QUERY(@input,'$.contracts')) AS contracts FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_contracts @input=@req,@estate_model_pk=@estate,@result=@rc OUTPUT,@emit=0;
  SET @req=(SELECT @cap AS capabilityId,
    JSON_QUERY((SELECT ISNULL(JSON_VALUE(@rc,'$.contracts.output.contractId'),@cap+N'.v1') AS contractId,JSON_VALUE(@rc,'$.contracts.discriminator') AS discriminator,
      JSON_VALUE(@rc,'$.contracts.successVariant') AS successVariant FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS outcome,
    JSON_QUERY(ISNULL(JSON_QUERY(@input,'$.mechanic'),N'{}')) AS mechanic FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_mechanic @input=@req,@estate_model_pk=@estate,@result=@rm OUTPUT,@emit=0;
  SET @req=(SELECT @cap AS capabilityId,JSON_QUERY(JSON_QUERY(@rc,'$.contracts.input')) AS inputContract,
    JSON_QUERY(ISNULL(JSON_QUERY(@input,'$.proof'),N'{}')) AS proof FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_proof @input=@req,@estate_model_pk=@estate,@result=@rp OUTPUT,@emit=0;
  INSERT @d(altitude,code,message)
  SELECT JSON_VALUE(x.value,'$.altitude'),JSON_VALUE(x.value,'$.code'),JSON_VALUE(x.value,'$.message')
  FROM (VALUES(1,@rf),(2,@rc),(3,@rm),(4,@rp)) r(o,doc) CROSS APPLY OPENJSON(ISNULL(r.doc,N'{}'),'$.diagnostics') x ORDER BY r.o,CONVERT(int,x.[key]);
 END
 -- The invariant scaffold: platform ports and their configuration, checked against the estate declarations.
 DECLARE @pname nvarchar(400)=JSON_VALUE(@rm,'$.mechanic.procedureName');
 DECLARE @ports TABLE(o int PRIMARY KEY,suffix nvarchar(20),port_suffix nvarchar(20),platform_id nvarchar(200),config nvarchar(max));
 INSERT @ports(o,suffix,port_suffix,platform_id,config) VALUES
  (1,N'vault',N'vault',N'sfx-vault-host-read-port.v1',N'{"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}'),
  (2,N'credential',N'credential',N'sfx-estate-credential-port.v1',N'{"providerId":"sfx-estate-database-credential","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"}}'),
  (3,N'open',N'open',N'sfx-vault-reference-open-port.v1',N'{"providerId":"sfx-vault-secret-service-reference","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}'),
  (4,N'compute',N'port',N'sfx-estate-run-statement-port.v1',
   N'{"providerId":"sfx-estate-database-run-statement","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"},"statement":"SET ARITHABORT ON;\nDECLARE @estate_model_pk bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\nEXEC '
   +ISNULL(@pname,N'analysis.unnamed')+N' @input=@input,@estate_model_pk=@estate_model_pk;","resultColumn":"value","commandTimeout":120}');
 INSERT @d(altitude,code,message)
 SELECT N'binding',N'BINDING_PLATFORM_UNDECLARED',N'the scaffold binds '+p.platform_id+N', which the estate does not declare' FROM @ports p
 WHERE NOT EXISTS(SELECT 1 FROM model.capability c JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
   JOIN model.estate_capability ec ON ec.capability_pk=c.capability_pk AND ec.estate_model_pk=@estate
   WHERE n.namespace_id=N'sidefx:platform-capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=p.platform_id COLLATE Latin1_General_100_BIN2);
 INSERT @d(altitude,code,message)
 SELECT N'binding',N'BINDING_TECHNICAL_DEBT',N'the scaffold binds '+p.platform_id+N', which the estate marks as technical debt' FROM @ports p
 WHERE EXISTS(SELECT 1 FROM model.capability c WHERE c.capability_id=p.platform_id COLLATE Latin1_General_100_BIN2 AND c.is_technical_debt=1);
 DECLARE @scenario nvarchar(max)=NULL,@binding nvarchar(max)=NULL,@dsl nvarchar(max)=NULL,@dslDigest nvarchar(80)=NULL,
  @cstatus nvarchar(40)=NULL,@cdoc nvarchar(80)=NULL,@ccap nvarchar(400)=NULL,@cres nvarchar(max)=NULL;
 IF NOT EXISTS(SELECT 1 FROM @d)
 BEGIN
  SET @scenario=CONVERT(nvarchar(max),N'cli display outcome as json')+@lf+N'scenario '+@cap+N' root terminal'+@lf+(SELECT value FROM OPENJSON(@rf,'$.dsl') WHERE [key]=N'scenario')
   +ISNULL(@lf+JSON_VALUE(@rc,'$.dsl.variants'),N'')
   +(SELECT STRING_AGG(CONVERT(nvarchar(max),@lf+N'operation '+@cap+N'.'+suffix+N' kind invoke-port port '+@cap+N'-'+port_suffix),N'') WITHIN GROUP (ORDER BY o) FROM @ports);
  SET @binding=(SELECT STRING_AGG(CONVERT(nvarchar(max),N'platform bind '+@cap+N'-'+port_suffix+@lf+N'platform: '+platform_id+@lf+N'config: '+config),@lf) WITHIN GROUP (ORDER BY o) FROM @ports);
  SET @dsl=(SELECT value FROM OPENJSON(@rf,'$.dsl') WHERE [key]=N'header')+@lf+(SELECT value FROM OPENJSON(@rc,'$.dsl') WHERE [key]=N'contracts')+@lf+@scenario+@lf+@binding;
  SET @dslDigest=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@dsl COLLATE Latin1_General_100_BIN2_UTF8))),2));
  DECLARE @cr TABLE(value nvarchar(max));
  DECLARE @cin nvarchar(max)=(SELECT @dsl AS source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  BEGIN TRY
   INSERT @cr EXEC analysis.compile_capability_dsl @input=@cin,@estate_model_pk=@estate;
   SET @cres=(SELECT TOP (1) value FROM @cr);
   SELECT @cstatus=JSON_VALUE(@cres,'$.status'),@cdoc=JSON_VALUE(@cres,'$.documentDigest'),@ccap=JSON_VALUE(@cres,'$.document.capabilityId');
   INSERT @d(altitude,code,message) SELECT N'compile',ISNULL(JSON_VALUE(x.value,'$.code'),N'DSL_DIAGNOSTIC'),
     LEFT(ISNULL(N'line '+JSON_VALUE(x.value,'$.line')+N': ',N'')+ISNULL(JSON_VALUE(x.value,'$.message'),N''),2000)
    FROM OPENJSON(ISNULL(@cres,N'{}'),'$.diagnostics') x;
  END TRY
  BEGIN CATCH
   SET @cstatus=N'REFUSED';
   INSERT @d(altitude,code,message) VALUES(N'compile',N'DSL_COMPILE_FAILED',LEFT(ERROR_MESSAGE(),2000));
  END CATCH
  IF ISNULL(@cstatus,N'')<>N'COMPILED' AND NOT EXISTS(SELECT 1 FROM @d WHERE altitude=N'compile')
   INSERT @d(altitude,code,message) VALUES(N'compile',N'DSL_NOT_COMPILED',ISNULL(@cstatus,N'(no status)'));
  IF @cstatus=N'COMPILED' AND ISNULL(@ccap,N'')<>@cap
   INSERT @d(altitude,code,message) VALUES(N'compile',N'COMPILED_IDENTITY_MISMATCH',N'the compiled document declares '+ISNULL(@ccap,N'(none)'));
 END
 DECLARE @status nvarchar(20)=CASE WHEN EXISTS(SELECT 1 FROM @d) THEN N'REFUSED' ELSE N'COMPOSED' END;
 DECLARE @exists bit=CASE WHEN EXISTS(SELECT 1 FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
   JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk
   WHERE ec.estate_model_pk=@estate AND n.namespace_id=N'sidefx:capabilities' COLLATE Latin1_General_100_BIN2 AND c.capability_id=@cap COLLATE Latin1_General_100_BIN2) THEN 1 ELSE 0 END;
 SET @result=(SELECT N'capability-candidate.v1' AS contractId,@status AS status,@cap AS capabilityId,@exists AS capabilityExists,
   JSON_QUERY((SELECT a.altitude,a.status,a.digest FROM (VALUES
     (1,N'feature',JSON_VALUE(@rf,'$.status'),JSON_VALUE(@rf,'$.digest')),
     (2,N'contracts',JSON_VALUE(@rc,'$.status'),JSON_VALUE(@rc,'$.digest')),
     (3,N'scenario',CASE WHEN @scenario IS NOT NULL THEN N'COMPOSED' END,
      CASE WHEN @scenario IS NOT NULL THEN N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@scenario COLLATE Latin1_General_100_BIN2_UTF8))),2)) END),
     (4,N'binding',CASE WHEN @binding IS NOT NULL THEN N'COMPOSED' END,
      CASE WHEN @binding IS NOT NULL THEN N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@binding COLLATE Latin1_General_100_BIN2_UTF8))),2)) END),
     (5,N'mechanic',JSON_VALUE(@rm,'$.status'),JSON_VALUE(@rm,'$.digest')),
     (6,N'proof',JSON_VALUE(@rp,'$.status'),JSON_VALUE(@rp,'$.digest')),
     (7,N'compile',@cstatus,@cdoc)) a(o,altitude,status,digest) ORDER BY a.o FOR JSON PATH)) AS altitudes,
   N'sql-procedure-capability-scaffold.v1' AS scaffold,
   @dsl AS dsl,@dslDigest AS dslDigest,
   JSON_QUERY((SELECT @cstatus AS status,@cdoc AS documentDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [compile],
   JSON_QUERY((SELECT @pname AS name,JSON_VALUE(@rm,'$.mechanic.origin') AS origin,JSON_VALUE(@rm,'$.mechanic.sourceDigest') AS sourceDigest,
     (SELECT value FROM OPENJSON(ISNULL(@rm,N'{}'),'$.mechanic') WHERE [key]=N'source') AS source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [procedure],
   JSON_QUERY((SELECT JSON_QUERY(JSON_QUERY(@rp,'$.sample.sampleInput')) AS sampleInput,JSON_VALUE(@rp,'$.sample.expectPath') AS expectPath,
     JSON_VALUE(@rp,'$.sample.expectEquals') AS expectEquals,JSON_QUERY(JSON_QUERY(@rp,'$.proof.cases')) AS cases FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS proof,
   JSON_QUERY((SELECT JSON_VALUE(@rc,'$.contracts.input.contractId') AS [input],JSON_VALUE(@rc,'$.contracts.output.contractId') AS [output],
     JSON_QUERY(JSON_QUERY(@rc,'$.contracts.variants')) AS variants,JSON_VALUE(@rc,'$.contracts.discriminator') AS discriminator FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS contracts,
   JSON_QUERY(ISNULL((SELECT altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics,
   CASE WHEN @status=N'COMPOSED' THEN N'retain procedure.source as an engineering-revision artifact, preflight it, then record the capability draft with capability_composition_draft'
    ELSE N'correct the altitude each diagnostic names and assemble again; composed altitudes keep their digests' END AS [next]
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
