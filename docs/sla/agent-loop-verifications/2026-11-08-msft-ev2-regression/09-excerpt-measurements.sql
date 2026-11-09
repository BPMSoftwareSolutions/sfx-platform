SET NOCOUNT ON; SET LOCK_TIMEOUT 5000;
SELECT (SELECT a.artifact_kind retainedRef,CONVERT(varchar(64),c.content_digest,2) contentDigest,
LEN(x.t) recordCharacters,LEN(LEFT(x.t,12000)) selectedExcerptCharacters,
CASE WHEN CHARINDEX(N'admissibleChoices',LEFT(x.t,12000))>0 THEN 1 ELSE 0 END repeatsChoicesInExcerpt
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(t)
WHERE a.artifact_kind IN(N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#30',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#31',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#32',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#33',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#34',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#35',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#36',N'objective-pursuit:c70a85e0-72a4-4980-8cb7-f5f74b7fb640#37') AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
ORDER BY a.content_artifact_pk FOR JSON PATH) value;
