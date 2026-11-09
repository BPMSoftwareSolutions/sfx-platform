CREATE PROCEDURE analysis.objective_outcome_contract_v1
 @phase nvarchar(20),@candidate nvarchar(max),@binding nvarchar(max) OUTPUT,
 @result nvarchar(max)=NULL,@disposition nvarchar(40)=NULL,
 @receipt nvarchar(max)=NULL OUTPUT,@reason nvarchar(200)=NULL OUTPUT
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON; SET @reason=NULL; SET @receipt=NULL;
 DECLARE @version bigint=TRY_CONVERT(bigint,JSON_VALUE(@candidate,'$.capabilityVersionPk')),
  @scenario bigint,@contractVersion bigint,@contract nvarchar(400),@schema nvarchar(max),
  @schemaDigest binary(32),@variants nvarchar(max),@roots int;
 IF @phase=N'bind'
 BEGIN
  SELECT @roots=COUNT(*),@scenario=MAX(cs.scenario_version_pk)
   FROM model.capability_root_scenario r JOIN model.capability_scenario cs
    ON cs.capability_version_pk=r.capability_version_pk AND cs.scenario_pk=r.scenario_pk
   WHERE r.capability_version_pk=@version;
  IF @roots<>1 BEGIN SET @reason=N'OUTCOME_ROOT_CONTRACT_NOT_UNIQUE'; RETURN; END;
  SELECT @roots=COUNT(*),@contractVersion=MAX(contract_version_pk)
   FROM model.scenario_outcome_contract WHERE scenario_version_pk=@scenario;
  IF @roots<>1 BEGIN SET @reason=N'OUTCOME_CONTRACT_NOT_UNIQUE'; RETURN; END;
  SELECT @contract=c.contract_id,@schemaDigest=TRY_CONVERT(binary(32),JSON_VALUE(dj.j,'$.semantics.schema_digest'),2)
   FROM model.contract_version cv JOIN model.contract c ON c.contract_pk=cv.contract_pk
   JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=cv.semantic_object_definition_pk
   JOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk
   CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) dj(j)
   WHERE cv.contract_version_pk=@contractVersion AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest;
  SELECT @variants=(SELECT variant_id variantId,classification FROM model.outcome_variant
   WHERE scenario_version_pk=@scenario ORDER BY variant_id FOR JSON PATH);
  IF @contract IS NULL
   BEGIN SET @reason=N'OUTCOME_DECLARATION_INCOMPLETE'; RETURN; END;
  SET @binding=(SELECT JSON_VALUE(@candidate,'$.capabilityId') capabilityId,@version capabilityVersionPk,
   @scenario scenarioVersionPk,@contractVersion contractVersionPk,@contract contractId,
   N'sha256:'+LOWER(CONVERT(varchar(64),@schemaDigest,2)) schemaDigest,
   JSON_QUERY(@variants) variants FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 END
 ELSE IF @phase<>N'assess' THROW 51000,N'OUTCOME_PHASE_UNKNOWN',1;
 IF @binding IS NULL OR ISNULL(JSON_VALUE(@binding,'$.capabilityId'),N'')<>ISNULL(JSON_VALUE(@candidate,'$.capabilityId'),N'') COLLATE Latin1_General_100_BIN2
  OR ISNULL(TRY_CONVERT(bigint,JSON_VALUE(@binding,'$.capabilityVersionPk')),-1)<>ISNULL(@version,-2)
  BEGIN SET @reason=N'OUTCOME_BINDING_MISMATCH'; RETURN; END;
 SET @schemaDigest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(@binding,'$.schemaDigest'),8,64),2);
 SELECT @schema=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
  FROM source.content_object WHERE content_digest=@schemaDigest AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
 IF @phase=N'bind' RETURN;
 IF ISNULL(@disposition,N'')<>N'terminated' BEGIN SET @reason=N'CAPABILITY_INVOCATION_NOT_TERMINATED'; RETURN; END;
 IF ISJSON(@result)<>1 OR @result IS NULL OR ISNULL(JSON_VALUE(@result,'$.contractId'),N'')<>JSON_VALUE(@binding,'$.contractId') COLLATE Latin1_General_100_BIN2
  BEGIN SET @reason=N'OUTCOME_CONTRACT_ID_MISMATCH'; RETURN; END;
 -- A single declared outcome has no variant discriminator. Returning that exact
 -- contract is its success condition; do not invent a new variant requirement.
 IF NOT EXISTS(SELECT 1 FROM OPENJSON(@binding,'$.variants'))
 BEGIN
  SET @receipt=(SELECT N'capability-outcome-receipt.v1' receiptContractId,
   JSON_QUERY(@binding) binding,N'success' classification,N'SINGLE_OUTCOME' outcomeForm,
   N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@result)),2)) resultDigest,
   N'OUTCOME_CONTRACT' successAuthority FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  RETURN;
 END;
 IF ISJSON(@schema)<>1 OR @schema IS NULL BEGIN SET @reason=N'OUTCOME_DISCRIMINATOR_SCHEMA_UNAVAILABLE'; RETURN; END;
 -- Native invocation owns schema conformance. These boundary checks bind its actual
 -- declared discriminator to the exact scenario variant; no success-name heuristic.
 IF EXISTS(SELECT 1 FROM OPENJSON(@schema,'$.required') req
  WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@result) r WHERE r.[key]=req.value COLLATE Latin1_General_100_BIN2))
  BEGIN SET @reason=N'OUTCOME_REQUIRED_FIELD_MISSING'; RETURN; END;
 DECLARE @matched TABLE(variant nvarchar(400),classification nvarchar(40),field nvarchar(400));
 INSERT @matched
 SELECT DISTINCT JSON_VALUE(v.value,'$.variantId'),JSON_VALUE(v.value,'$.classification'),p.[key]
  FROM OPENJSON(@binding,'$.variants') v
  CROSS APPLY OPENJSON(@schema,'$.properties') p
  JOIN OPENJSON(@result) r ON r.[key]=p.[key] COLLATE Latin1_General_100_BIN2
   AND r.type=1 AND r.value=JSON_VALUE(v.value,'$.variantId') COLLATE Latin1_General_100_BIN2
  WHERE JSON_VALUE(p.value,'$.const')=r.value COLLATE Latin1_General_100_BIN2
   OR EXISTS(SELECT 1 FROM OPENJSON(p.value,'$.enum') e WHERE e.value=r.value COLLATE Latin1_General_100_BIN2);
 IF (SELECT COUNT(*) FROM @matched)<>1 BEGIN SET @reason=N'OUTCOME_VARIANT_NOT_UNIQUE_OR_UNDECLARED'; RETURN; END;
 DECLARE @variant nvarchar(400),@classification nvarchar(40),@field nvarchar(400);
 SELECT @variant=variant,@classification=classification,@field=field FROM @matched;
 SET @receipt=(SELECT N'capability-outcome-receipt.v1' receiptContractId,
  JSON_QUERY(@binding) binding,@variant variant,@classification classification,@field discriminator,
  N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@result)),2)) resultDigest,
  N'OUTCOME_CONTRACT' successAuthority FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @classification<>N'success' OR @classification IS NULL SET @reason=N'CAPABILITY_OUTCOME_NOT_SUCCESS';
END;
