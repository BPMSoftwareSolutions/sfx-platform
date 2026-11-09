SET NOCOUNT ON;
SELECT (SELECT TOP(30) a.content_artifact_pk artifactPk,a.artifact_kind retainedRef,a.registered_date registeredAt,
CONVERT(varchar(64),c.content_digest,2) contentDigest,
JSON_QUERY(CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) record
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
WHERE a.artifact_kind IN(
N'objective-pursuit:49530db9-9c38-43ec-a62a-d1c04ebb4c43',
N'objective-pursuit:554e1c60-4ea6-4719-b713-6e1c7ec59adc',
N'objective-pursuit:ebe3c841-bff1-40c8-92df-66f5a3bd3bf0')
AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
ORDER BY a.content_artifact_pk DESC FOR JSON PATH) value;
