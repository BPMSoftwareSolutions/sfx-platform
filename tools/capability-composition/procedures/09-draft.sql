CREATE OR ALTER PROCEDURE analysis.capability_composition_draft
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, draft record. Input capability-composition-draft-request.v1:
 -- {ownerPrincipalId, candidate (capability-candidate.v1), preflight (the engineering-revision preflight receipt of
 --  candidate.procedure.source: engineering-change-receipt.v1, or the declared-change receipt that carries it)}.
 -- Produces the capability-draft.v1 document that plan-capability-flight builds from, with the same members and
 -- readiness rule as draft-capability-from-spec: compiled, no diagnostic, and the procedure preflighted
 -- APPLIED_AND_ROLLED_BACK with the definition digest it would install. Composition makes no inference, so the
 -- draft names no model provider. The procedure source must be retained by digest (the engineering-revision
 -- artifact) before the build flight can install it. Output capability-composition-draft.v1: status RECORDABLE or
 -- REFUSED, the draft document, and the artifact-change members to retain it as the owner's capability-draft.
 -- Reads the estate; writes nothing.
 DECLARE @estate bigint=COALESCE(@estate_model_pk,(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1));
 DECLARE @d TABLE(i int IDENTITY(1,1) PRIMARY KEY,altitude nvarchar(20),code nvarchar(80),message nvarchar(2000));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 IF @ok=0 INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_REQUEST_INVALID',N'the request is not a JSON object');
 DECLARE @owner nvarchar(36)=CASE WHEN @ok=1 THEN LOWER(JSON_VALUE(@input,'$.ownerPrincipalId')) END;
 IF @ok=1 AND TRY_CONVERT(uniqueidentifier,@owner) IS NULL INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_OWNER_REQUIRED',N'ownerPrincipalId is a principal UUID');
 DECLARE @c nvarchar(max)=CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.candidate') END;
 IF @ok=1 AND (@c IS NULL OR ISNULL(JSON_VALUE(@c,'$.contractId'),N'')<>N'capability-candidate.v1')
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_CANDIDATE_REQUIRED',N'candidate is a capability-candidate.v1 document');
 ELSE IF @ok=1 AND ISNULL(JSON_VALUE(@c,'$.status'),N'')<>N'COMPOSED'
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_CANDIDATE_NOT_COMPOSED',N'the candidate status is '+ISNULL(JSON_VALUE(@c,'$.status'),N'(none)'));
 DECLARE @cap nvarchar(400)=JSON_VALUE(@c,'$.capabilityId'),@pname nvarchar(400)=JSON_VALUE(@c,'$.procedure.name'),
  @psrc nvarchar(80)=JSON_VALUE(@c,'$.procedure.sourceDigest'),@dsl nvarchar(max)=(SELECT value FROM OPENJSON(ISNULL(@c,N'{}')) WHERE [key]=N'dsl' AND type=1),
  @src nvarchar(max)=(SELECT value FROM OPENJSON(ISNULL(@c,N'{}'),'$.procedure') WHERE [key]=N'source' AND type=1);
 -- The candidate must still be what it claims: its DSL and procedure source hash to the digests it carries.
 IF @c IS NOT NULL AND (@dsl IS NULL OR ISNULL(JSON_VALUE(@c,'$.dslDigest'),N'')<>N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@dsl COLLATE Latin1_General_100_BIN2_UTF8))),2)))
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_DSL_DIGEST_MISMATCH',N'the candidate DSL does not hash to its dslDigest');
 IF @c IS NOT NULL AND (@src IS NULL OR ISNULL(@psrc,N'')<>N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@src COLLATE Latin1_General_100_BIN2_UTF8))),2)))
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_PROCEDURE_DIGEST_MISMATCH',N'the candidate procedure source does not hash to its sourceDigest');
 IF @psrc IS NOT NULL AND NOT EXISTS(SELECT 1 FROM source.content_object co WHERE co.content_digest=TRY_CONVERT(binary(32),SUBSTRING(@psrc,8,64),2))
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_PROCEDURE_SOURCE_NOT_RETAINED',N'retain the procedure source as an engineering-revision artifact first: '+@psrc);
 DECLARE @pf nvarchar(max)=CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.preflight') END;
 IF JSON_VALUE(@pf,'$.contractId')<>N'engineering-change-receipt.v1' AND ISJSON(JSON_VALUE(@pf,'$.result[0][0].value'))=1
  SET @pf=JSON_VALUE(@pf,'$.result[0][0].value');
 DECLARE @pdisp nvarchar(80)=JSON_VALUE(@pf,'$.disposition'),@pafter nvarchar(80)=NULL;
 SELECT TOP (1) @pafter=JSON_VALUE(o.value,'$.afterDigest') FROM OPENJSON(ISNULL(@pf,N'{}'),'$.ledger.objects') o
 WHERE JSON_VALUE(o.value,'$.objectName')=@pname COLLATE Latin1_General_100_CI_AS;
 IF @ok=1 AND @c IS NOT NULL AND (ISNULL(@pdisp,N'')<>N'APPLIED_AND_ROLLED_BACK' OR ISNULL(JSON_VALUE(@pf,'$.sourceDigest'),N'')<>ISNULL(@psrc,N'(none)')
   OR ISNULL(JSON_VALUE(@pf,'$.mode'),N'')<>N'preflight' OR @pafter IS NULL OR (SELECT COUNT(*) FROM OPENJSON(ISNULL(@pf,N'{}'),'$.ledger.objects'))<>1)
  INSERT @d(altitude,code,message) VALUES(N'draft',N'DRAFT_PREFLIGHT_NOT_PROVEN',N'the preflight receipt must be APPLIED_AND_ROLLED_BACK for '+ISNULL(@psrc,N'(no source)')
   +N' with one ledger object '+ISNULL(@pname,N'(no procedure)')+N' and its after digest; it is '+ISNULL(@pdisp,N'(none)'));
 DECLARE @ready bit=CASE WHEN NOT EXISTS(SELECT 1 FROM @d) THEN 1 ELSE 0 END;
 DECLARE @draftId nvarchar(36)=LOWER(CONVERT(nvarchar(36),NEWID())),@now nvarchar(40)=CONVERT(nvarchar(40),SYSUTCDATETIME(),127)+N'Z';
 DECLARE @exists bit=CASE WHEN EXISTS(SELECT 1 FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk
   WHERE ec.estate_model_pk=@estate AND c.capability_id=@cap COLLATE Latin1_General_100_BIN2) THEN 1 ELSE 0 END;
 DECLARE @doc nvarchar(max)=NULL;
 IF @c IS NOT NULL
  SET @doc=(SELECT N'capability-draft.v1' AS contractId,@draftId AS draftId,@owner AS ownerPrincipalId,@cap AS capabilityId,@exists AS capabilityExists,
    @ready AS ready,CAST(NULL AS nvarchar(36)) AS previousDraftArtifactId,@dsl AS dsl,JSON_VALUE(@c,'$.dslDigest') AS dslDigest,JSON_QUERY(@c,'$.compile') AS [compile],
    JSON_QUERY((SELECT @pname AS name,@psrc AS sourceDigest,@pdisp AS preflightDisposition,@pafter AS installedDigestAfterPreflight FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS [procedure],
    JSON_QUERY((SELECT JSON_QUERY(JSON_QUERY(@c,'$.proof.sampleInput')) AS sampleInput,JSON_VALUE(@c,'$.proof.expectPath') AS expectPath,
      JSON_VALUE(@c,'$.proof.expectEquals') AS expectEquals FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS proof,
    N'Composed by capability-composition without inference ('+ISNULL(JSON_VALUE(@c,'$.procedure.origin'),N'source')+N' mechanic, '
     +ISNULL(JSON_VALUE(@c,'$.scaffold'),N'')+N').' AS notes,
    JSON_QUERY(ISNULL((SELECT code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics,
    N'none: deterministic composition' AS modelProvider,
    JSON_QUERY((SELECT JSON_QUERY(JSON_QUERY(@c,'$.altitudes')) AS altitudes,JSON_QUERY(JSON_QUERY(@c,'$.proof.cases')) AS cases,
      JSON_QUERY(JSON_QUERY(@c,'$.clone')) AS clone FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS composition,
    @now AS startedAt,@now AS recordedAt
   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SET @result=(SELECT N'capability-composition-draft.v1' AS contractId,CASE WHEN @ready=1 THEN N'RECORDABLE' ELSE N'REFUSED' END AS status,
   @cap AS capabilityId,@draftId AS draftId,@ready AS ready,JSON_QUERY(@doc) AS draft,
   JSON_QUERY((SELECT @owner AS ownerPrincipalId,N'principal' AS scope,N'capability-draft' AS artifactKind,ISNULL(@cap,N'capability')+N'-draft.json' AS name,
     N'application/json' AS mediaType,@draftId AS collectionId,N'01-draft' AS collectionKey,N'compose-capability-draft' AS capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS retention,
   JSON_QUERY(ISNULL((SELECT altitude,code,message FROM @d ORDER BY i FOR JSON PATH),N'[]')) AS diagnostics,
   CASE WHEN @ready=1 THEN N'retain draft as the text of an artifact-change with these retention members, then plan-capability-flight with its artifact id'
    ELSE N'correct the named problem and record again' END AS [next]
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @emit=1 SELECT @result AS value;
END;
