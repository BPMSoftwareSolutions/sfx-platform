CREATE OR ALTER PROCEDURE analysis.capability_composition_clone
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, clone. Input capability-clone-composition-request.v1:
 -- {sourceCapabilityId, targetCapabilityId, procedureName?, proof:{cases}}.
 -- Decomposes the source (capability_composition_decompose), maps its identity at every altitude - the capability
 -- id and every identifier that continues it with - or . (scenario, operations, ports, contracts named after it),
 -- and its procedure name - and assembles the target from the mapped feature, contracts and a renamed copy of the
 -- installed procedure (capability_composition_assemble). Fidelity: the target's compiled authority document must
 -- equal the source's under the identity map, section by section (feature, contracts, scenario, binding).
 -- Output capability-candidate.v1 with a clone member: identity map, source lineage and fidelity per altitude.
 -- Status COMPOSED needs a composed candidate and an equivalent document. Reads the estate; writes nothing.
 DECLARE @lf nchar(1)=NCHAR(10),@estate bigint=COALESCE(@estate_model_pk,(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1));
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,altitude nvarchar(20),code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(altitude,code,message) VALUES(N'clone',N'CLONE_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @src nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.sourceCapabilityId'))),N'') END,
  @tgt nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.targetCapabilityId'))),N'') END;
 IF @ok=1 AND (@src IS NULL OR @tgt IS NULL) INSERT @d(altitude,code,message) VALUES(N'clone',N'CLONE_IDENTITY_REQUIRED',N'sourceCapabilityId and targetCapabilityId are required');
 IF @src IS NOT NULL AND @src=@tgt INSERT @d(altitude,code,message) VALUES(N'clone',N'CLONE_IDENTITY_NOT_DISTINCT',N'the target identity must differ from the source');
 DECLARE @dec nvarchar(max)=NULL,@req nvarchar(max)=NULL;
 IF NOT EXISTS(SELECT 1 FROM @d)
 BEGIN
  SET @req=(SELECT @src AS capabilityId,CONVERT(bit,1) AS includeSource FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_decompose @input=@req,@estate_model_pk=@estate,@result=@dec OUTPUT,@emit=0;
  INSERT @d(altitude,code,message) SELECT JSON_VALUE(x.value,'$.altitude'),JSON_VALUE(x.value,'$.code'),JSON_VALUE(x.value,'$.message')
  FROM OPENJSON(ISNULL(@dec,N'{}'),'$.diagnostics') x;
  IF NOT EXISTS(SELECT 1 FROM @d) AND ISNULL(JSON_VALUE(@dec,'$.scaffold.conformant'),N'false')<>N'true'
   INSERT @d(altitude,code,message) SELECT N'clone',N'CLONE_SOURCE_NOT_SCAFFOLD_CONFORMANT',JSON_VALUE(x.value,'$.altitude')+N': '+JSON_VALUE(x.value,'$.deviation')
   FROM OPENJSON(@dec,'$.scaffold.deviations') x;
 END
 DECLARE @p nvarchar(400)=JSON_VALUE(@dec,'$.source.procedureName'),@p2 nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(JSON_VALUE(@input,'$.procedureName'),N'') END;
 DECLARE @ssnake nvarchar(400)=REPLACE(@src,N'-',N'_'),@tsnake nvarchar(400)=REPLACE(@tgt,N'-',N'_');
 IF @p2 IS NULL AND @p IS NOT NULL
  SET @p2=CASE WHEN CHARINDEX(@ssnake,@p)>0 THEN STUFF(@p,CHARINDEX(@ssnake,@p),LEN(@ssnake),@tsnake) ELSE N'analysis.'+@tsnake END;
 -- Identity map, applied in order: the procedure name (sql identifier boundaries), then the capability id
 -- (an occurrence not preceded by [a-z0-9-] and not followed by [a-z0-9]).
 DECLARE @rn TABLE(n int PRIMARY KEY,f nvarchar(400),t nvarchar(400),kind nvarchar(10));
 INSERT @rn(n,f,t,kind) SELECT 1,@p,@p2,N'sql' WHERE @p IS NOT NULL AND @p2 IS NOT NULL;
 INSERT @rn(n,f,t,kind) SELECT 2,@src,@tgt,N'kebab' WHERE @src IS NOT NULL AND @tgt IS NOT NULL;
 DECLARE @tx TABLE(k nvarchar(40) PRIMARY KEY,v nvarchar(max),renamed int);
 DECLARE @sdsl nvarchar(max)=(SELECT value FROM OPENJSON(ISNULL(@dec,N'{}'),'$.source') WHERE [key]=N'dsl');
 IF NOT EXISTS(SELECT 1 FROM @d)
  INSERT @tx(k,v,renamed) VALUES(N'feature',JSON_QUERY(@dec,'$.feature'),0),(N'contracts',JSON_QUERY(@dec,'$.contracts'),0),(N'sourceDsl',@sdsl,0);
 DECLARE @k nvarchar(40)=(SELECT MIN(k) FROM @tx),@v nvarchar(max),@n int,@f nvarchar(400),@t nvarchar(400),@kind nvarchar(10),
  @out nvarchar(max),@pos int,@hit int,@flen int,@total int,@b nchar(1),@a nchar(1),@isb bit,@isa bit,@cnt int;
 WHILE @k IS NOT NULL
 BEGIN
  SELECT @v=v FROM @tx WHERE k=@k;
  SELECT @n=MIN(n),@cnt=0 FROM @rn;
  WHILE @n IS NOT NULL
  BEGIN
   SELECT @f=f,@t=t,@kind=kind FROM @rn WHERE n=@n;
   SELECT @out=N'',@pos=1,@flen=DATALENGTH(@f)/2,@total=DATALENGTH(@v)/2;
   WHILE 1=1
   BEGIN
    SET @hit=CHARINDEX(@f,@v COLLATE Latin1_General_100_BIN2,@pos);
    IF @hit=0 BREAK;
    SET @b=CASE WHEN @hit>1 THEN SUBSTRING(@v,@hit-1,1) END;
    SET @a=CASE WHEN @hit+@flen<=@total THEN SUBSTRING(@v,@hit+@flen,1) END;
    SET @isb=CASE WHEN @b IS NULL THEN 0 WHEN @kind=N'kebab' AND @b LIKE N'[a-z0-9-]' COLLATE Latin1_General_100_BIN2 THEN 1
     WHEN @kind=N'sql' AND @b LIKE N'[A-Za-z0-9_@#$]' COLLATE Latin1_General_100_BIN2 THEN 1 ELSE 0 END;
    SET @isa=CASE WHEN @a IS NULL THEN 0 WHEN @kind=N'kebab' AND @a LIKE N'[a-z0-9]' COLLATE Latin1_General_100_BIN2 THEN 1
     WHEN @kind=N'sql' AND @a LIKE N'[A-Za-z0-9_@#$]' COLLATE Latin1_General_100_BIN2 THEN 1 ELSE 0 END;
    IF @isb=0 AND @isa=0 BEGIN SET @out=@out+SUBSTRING(@v,@pos,@hit-@pos)+@t; SET @cnt+=1; END
    ELSE SET @out=@out+SUBSTRING(@v,@pos,@hit-@pos+@flen);
    SET @pos=@hit+@flen;
   END
   SET @v=@out+SUBSTRING(@v,@pos,@total-@pos+1);
   SET @n=(SELECT MIN(n) FROM @rn WHERE n>@n);
  END
  UPDATE @tx SET v=@v,renamed=@cnt WHERE k=@k;
  SET @k=(SELECT MIN(k) FROM @tx WHERE k>@k);
 END
 DECLARE @cand nvarchar(max)=NULL;
 IF NOT EXISTS(SELECT 1 FROM @d)
 BEGIN
  SET @req=(SELECT @tgt AS capabilityId,JSON_QUERY((SELECT v FROM @tx WHERE k=N'feature')) AS feature,JSON_QUERY((SELECT v FROM @tx WHERE k=N'contracts')) AS contracts,
    JSON_QUERY((SELECT @p2 AS procedureName,JSON_QUERY((SELECT @p AS procedureName,JSON_QUERY((SELECT f AS [from],t AS [to],kind FROM @rn ORDER BY n FOR JSON PATH)) AS renames
      FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [from] FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS mechanic,
    JSON_QUERY(ISNULL(JSON_QUERY(@input,'$.proof'),N'{}')) AS proof FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  EXEC analysis.capability_composition_assemble @input=@req,@estate_model_pk=@estate,@result=@cand OUTPUT,@emit=0;
 END
 -- Fidelity: compile the identity-mapped source DSL and the target DSL and compare the canonical documents.
 -- The compiler derives each scenario's display name from its id, so that one derived member is aligned first.
 DECLARE @mdoc nvarchar(max)=NULL,@tdoc nvarchar(max)=NULL;
 IF JSON_VALUE(@cand,'$.status')=N'COMPOSED'
 BEGIN
  DECLARE @cr TABLE(o int,value nvarchar(max));
  DECLARE @cin nvarchar(max)=(SELECT REPLACE((SELECT v FROM @tx WHERE k=N'sourceDsl'),NCHAR(13)+NCHAR(10),NCHAR(10)) AS source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  BEGIN TRY
   INSERT @cr(value) EXEC analysis.compile_capability_dsl @input=@cin,@estate_model_pk=@estate;
   UPDATE @cr SET o=1 WHERE o IS NULL;
   SET @cin=(SELECT (SELECT value FROM OPENJSON(@cand) WHERE [key]=N'dsl') AS source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   INSERT @cr(value) EXEC analysis.compile_capability_dsl @input=@cin,@estate_model_pk=@estate;
   UPDATE @cr SET o=2 WHERE o IS NULL;
   SET @mdoc=(SELECT JSON_QUERY(value,'$.document') FROM @cr WHERE o=1);
   SET @tdoc=(SELECT JSON_QUERY(value,'$.document') FROM @cr WHERE o=2);
   SET @mdoc=JSON_MODIFY(@mdoc,'$.scenarios[0].name',JSON_VALUE(@tdoc,'$.scenarios[0].name'));
  END TRY
  BEGIN CATCH
   INSERT @d(altitude,code,message) VALUES(N'clone',N'CLONE_FIDELITY_NOT_COMPILED',LEFT(ERROR_MESSAGE(),2000));
  END CATCH
 END
 DECLARE @fid TABLE(o int PRIMARY KEY,altitude nvarchar(20),mapped nvarchar(max),target nvarchar(max));
 IF @mdoc IS NOT NULL AND @tdoc IS NOT NULL
  INSERT @fid(o,altitude,mapped,target) VALUES
   (1,N'feature',CONCAT(JSON_QUERY(@mdoc,'$.meaning'),JSON_QUERY(@mdoc,'$.inquiries'),JSON_VALUE(@mdoc,'$.scenarios[0].given'),N'|',JSON_VALUE(@mdoc,'$.scenarios[0].when'),N'|',JSON_VALUE(@mdoc,'$.scenarios[0].then')),
              CONCAT(JSON_QUERY(@tdoc,'$.meaning'),JSON_QUERY(@tdoc,'$.inquiries'),JSON_VALUE(@tdoc,'$.scenarios[0].given'),N'|',JSON_VALUE(@tdoc,'$.scenarios[0].when'),N'|',JSON_VALUE(@tdoc,'$.scenarios[0].then'))),
   (2,N'contracts',CONCAT(JSON_QUERY(@mdoc,'$.contracts'),JSON_QUERY(@mdoc,'$.scenarios[0].variants'),JSON_QUERY(@mdoc,'$.cli')),
                   CONCAT(JSON_QUERY(@tdoc,'$.contracts'),JSON_QUERY(@tdoc,'$.scenarios[0].variants'),JSON_QUERY(@tdoc,'$.cli'))),
   (3,N'scenario',CONCAT(JSON_VALUE(@mdoc,'$.scenarios[0].scenarioId'),JSON_VALUE(@mdoc,'$.scenarios[0].root'),JSON_VALUE(@mdoc,'$.scenarios[0].terminal'),JSON_QUERY(@mdoc,'$.scenarios[0].operations')),
                  CONCAT(JSON_VALUE(@tdoc,'$.scenarios[0].scenarioId'),JSON_VALUE(@tdoc,'$.scenarios[0].root'),JSON_VALUE(@tdoc,'$.scenarios[0].terminal'),JSON_QUERY(@tdoc,'$.scenarios[0].operations'))),
   (4,N'binding',JSON_QUERY(@mdoc,'$.scenarios[0].portBindings'),JSON_QUERY(@tdoc,'$.scenarios[0].portBindings')),
   (5,N'document',@mdoc,@tdoc);
 INSERT @d(altitude,code,message) SELECT altitude,N'CLONE_NOT_EQUIVALENT',N'the target '+altitude+N' differs from the identity-mapped source'
 FROM @fid WHERE NOT (mapped=target COLLATE Latin1_General_100_BIN2) OR mapped IS NULL OR target IS NULL;
 INSERT @d(altitude,code,message) SELECT JSON_VALUE(x.value,'$.altitude'),JSON_VALUE(x.value,'$.code'),JSON_VALUE(x.value,'$.message')
 FROM OPENJSON(ISNULL(@cand,N'{}'),'$.diagnostics') x;
 DECLARE @status nvarchar(20)=CASE WHEN NOT EXISTS(SELECT 1 FROM @d) AND JSON_VALUE(@cand,'$.status')=N'COMPOSED' THEN N'COMPOSED' ELSE N'REFUSED' END;
 DECLARE @clone nvarchar(max)=(SELECT @src AS sourceCapabilityId,@tgt AS targetCapabilityId,
   JSON_QUERY((SELECT f AS [from],t AS [to],kind FROM @rn ORDER BY n FOR JSON PATH)) AS identityMap,
   JSON_QUERY((SELECT JSON_VALUE(@dec,'$.source.dslDigest') AS dslDigest,JSON_VALUE(@dec,'$.source.documentDigest') AS documentDigest,
     JSON_VALUE(@dec,'$.source.procedureName') AS procedureName,JSON_VALUE(@dec,'$.source.definitionDigest') AS definitionDigest,
     CASE WHEN JSON_VALUE(@dec,'$.source.declaredFromRetainedDsl')=N'true' THEN CONVERT(bit,1) ELSE CONVERT(bit,0) END AS declaredFromRetainedDsl,
     JSON_QUERY(JSON_QUERY(@dec,'$.source.declaration')) AS declaration FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [source],
   JSON_QUERY((SELECT o AS n,altitude,CASE WHEN mapped=target COLLATE Latin1_General_100_BIN2 THEN N'EQUIVALENT' ELSE N'DIFFERENT' END AS verdict,
     N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),target COLLATE Latin1_General_100_BIN2_UTF8))),2)) AS targetDigest
    FROM @fid ORDER BY o FOR JSON PATH)) AS fidelity
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @cand IS NULL
  SET @cand=(SELECT N'capability-candidate.v1' AS contractId,@tgt AS capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SET @cand=JSON_MODIFY(@cand,'$.status',@status);
 SET @cand=JSON_MODIFY(@cand,'$.diagnostics',JSON_QUERY(ISNULL((SELECT altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')));
 SET @result=JSON_MODIFY(@cand,'$.clone',JSON_QUERY(@clone));
 IF @emit=1 SELECT @result AS value;
END;
