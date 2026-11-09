/* 04 — Independently install analysis.objective_loop_canonical_json_v1
Estate database [sidefx]. Execute this file separately; do not wrap the packet
in an outer transaction. Previously committed altitudes remain intact on failure.
Candidate ov3-typed-loop-20261108.1. No consumer, API host, kernel or identity schema changes.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_REPAIR_REQUIRES_SIDEFX_ESTATE_DATABASE',1;
IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_ALTITUDE_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_REPAIR_CURRENT_ESTATE_REQUIRED',1;
DECLARE @cap nvarchar(400)=N'request-capability-from-objective-v3',@candidate nvarchar(200)=N'ov3-typed-loop-20261108.1';
DECLARE @candidateNs nvarchar(400)=N'sidefx:objective-control-candidates';
DECLARE @featureHex varchar(64)='06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6',@dslHex varchar(64)='6e6bbae1b204e51924dd097f13381ac37215d6bf59f63f4e636a11758475b6fb';
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'LOOP_ALTITUDE_WRITER_BUSY_RETRY_THIS_FILE',1;

DECLARE @compiled nvarchar(max),@compiledRef nvarchar(71);
SELECT @compiledRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.compiled' COLLATE Latin1_General_100_BIN2;
SELECT @compiled=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@compiledRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @compiled IS NULL THROW 51000,N'LOOP_ALTITUDE_COMPILED_NOT_RETAINED_RUN_ITS_SCRIPT',1;

IF ISNULL(JSON_VALUE(@compiled,'$.status'),N'')<>N'COMPILED' OR ISNULL(JSON_VALUE(@compiled,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@compiled,'$.document.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@compiled,'$.document.feature.digest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_REVISION_DIFFERS',1;
DECLARE @expectedDocument varchar(64)=SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64);
IF @expectedDocument IS NULL OR LEN(@expectedDocument)<>64 OR TRY_CONVERT(binary(32),@expectedDocument,2) IS NULL
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_DIGEST_MISSING',1;

DECLARE @module nvarchar(400)=N'analysis.objective_loop_canonical_json_v1',@kind nvarchar(20)=N'FUNCTION';
DECLARE @body nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'CREATE OR ALTER FUNCTION analysis.objective_loop_canonical_json_v1(@json nvarchar(max),@depth int)'
 +NCHAR(10)
 +N'RETURNS nvarchar(max)'
 +NCHAR(10)
 +N'AS'
 +NCHAR(10)
 +N'BEGIN'
 +NCHAR(10)
 +N' -- Identity comparison only. Native invocation still enforces the complete input schema.'
 +NCHAR(10)
 +N' IF @depth>24 OR ISJSON(@json)<>1 RETURN NULL;'
 +NCHAR(10)
 +N' DECLARE @object bit=IIF(LEFT(LTRIM(@json),1)=N''{'',1,0),@out nvarchar(max);'
 +NCHAR(10)
 +N' IF @object=1 AND EXISTS(SELECT [key] COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@json)'
 +NCHAR(10)
 +N'   GROUP BY [key] COLLATE Latin1_General_100_BIN2 HAVING COUNT(*)>1) RETURN NULL;'
 +NCHAR(10)
 +N' DECLARE @parts TABLE(k nvarchar(4000) COLLATE Latin1_General_100_BIN2,ordinal int,v nvarchar(max) COLLATE Latin1_General_100_BIN2);'
 +NCHAR(10)
 +N' INSERT @parts'
 +NCHAR(10)
 +N' SELECT [key],TRY_CONVERT(int,[key]),'
 +NCHAR(10)
 +N'  CASE type WHEN 0 THEN N''null'' WHEN 1 THEN N''"''+STRING_ESCAPE(value,''json'')+N''"'''
 +NCHAR(10)
 +N'   WHEN 4 THEN analysis.objective_loop_canonical_json_v1(value,@depth+1)'
 +NCHAR(10)
 +N'   WHEN 5 THEN analysis.objective_loop_canonical_json_v1(value,@depth+1) ELSE value END'
 +NCHAR(10)
 +N' FROM OPENJSON(@json);'
 +NCHAR(10)
 +N' IF EXISTS(SELECT 1 FROM @parts WHERE v IS NULL) RETURN NULL;'
 +NCHAR(10)
 +N' IF @object=1 SELECT @out=N''{''+ISNULL(STRING_AGG(CONVERT(nvarchar(max),N''"''+STRING_ESCAPE(k,''json'')+N''":''+v),N'','')'
 +NCHAR(10)
 +N'   WITHIN GROUP(ORDER BY k),N'''')+N''}'' FROM @parts;'
 +NCHAR(10)
 +N' ELSE SELECT @out=N''[''+ISNULL(STRING_AGG(CONVERT(nvarchar(max),v),N'','') WITHIN GROUP(ORDER BY ordinal),N'''')+N'']'' FROM @parts;'
 +NCHAR(10)
 +N' RETURN @out;'
 +NCHAR(10)
 +N'END;'
 +NCHAR(10);
DECLARE @sourceExpected binary(32)=0xfaeb3befbb397a9392132e30c8e3696fe333eb43f4ee946217e89c4b0fff5b8f,@expected binary(32)=0x7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536;
DECLARE @before nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>@sourceExpected THROW 51000,N'LOOP_REPAIR_EMBEDDED_MODULE_BYTES_CHANGED',1;
IF OBJECT_ID(@module) IS NOT NULL AND (@before IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@before))<>@expected)
 THROW 51000,N'LOOP_REPAIR_HELPER_REVISION_DIFFERS_PRESERVE_CURRENT_WORK',1;

DECLARE @bodyBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@body COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @bodyHash binary(32)=HASHBYTES('SHA2_256',@bodyBytes);
IF @bodyHash<>0xec66c55092882ee53237e6ee2d801af8a362b4f8550b51e1ecfcbc50e67ecabf THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash AND content_bytes<>@bodyBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@bodyHash,@bodyBytes,DATALENGTH(@bodyBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@bodyHash AND content_bytes=@bodyBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

IF @before IS NULL
BEGIN
 EXEC sys.sp_executesql @body;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',@bodyHash,N'Independent authoring altitude; workflow activation is separate.',@module,@kind,@expected,@cap,N'writer',@candidate,SYSUTCDATETIME());
END;
DECLARE @after nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF @after IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after))<>@expected
BEGIN SELECT @module module_name,CONVERT(varchar(64),@expected,2) expected_sha256_utf16le,CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after)),2) actual_sha256_utf16le;
 THROW 51000,N'LOOP_REPAIR_MODULE_READBACK_MISMATCH',1; END;
DECLARE @grantee sysname,@grantState char(1),@grantSql nvarchar(max);
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;

SELECT CASE WHEN @before IS NULL THEN N'MODULE_COMMITTED' ELSE N'MODULE_ALREADY_PRESENT_VERIFIED' END status,@module module_name,N'sha256:'+CONVERT(varchar(64),@expected,2) definition_digest_utf16le,
 N'04b-install-controller.sql' next_script;
