SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT a.content_artifact_pk artifactPk,a.artifact_kind retainedRef,CONVERT(varchar(64),c.content_digest,2) contentDigest,
JSON_QUERY(CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) record
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
WHERE a.artifact_kind IN(N'objective-pursuit:ebe3c841-bff1-40c8-92df-66f5a3bd3bf0#1',N'objective-pursuit:ebe3c841-bff1-40c8-92df-66f5a3bd3bf0#2',N'objective-dispatch:ebe3c841-bff1-40c8-92df-66f5a3bd3bf0#1')
AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest ORDER BY a.content_artifact_pk FOR JSON PATH) value;
