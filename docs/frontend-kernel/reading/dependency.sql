-- Check both members of the admission receipt against their actual stored bytes.
SET NOCOUNT ON;
IF JSON_VALUE(@input, '$.status') IS NULL OR JSON_VALUE(@input, '$.status') <> 'MEASURED'
BEGIN SELECT @input AS value; RETURN; END;
DECLARE @declaration nvarchar(max), @archive varchar(max), @module varchar(max);
SELECT @declaration = document FROM model.declaration_document
WHERE capability_id = N'{{dependencyKey}}' AND digest = '{{dependencyDigest}}'
  AND HASHBYTES('SHA2_256', CONVERT(varchar(max), document COLLATE Latin1_General_100_BIN2_UTF8)) = 0x{{dependencyHash}};
SELECT @archive = v.content FROM model.declaration_document d
CROSS APPLY OPENJSON(d.document, '$.content') WITH (content varchar(max) '$.value') v
WHERE d.capability_id = N'{{archiveKey}}' AND d.digest = '{{archiveEnvelope}}';
SELECT @module = v.content FROM model.declaration_document d
CROSS APPLY OPENJSON(d.document, '$.content') WITH (content varchar(max) '$.value') v
WHERE d.capability_id = N'{{memberKey}}' AND d.digest = '{{memberEnvelope}}';
DECLARE @packageBytes varbinary(max), @moduleBytes varbinary(max);
IF @archive IS NOT NULL AND @module IS NOT NULL
BEGIN
  SET @packageBytes = CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@archive"))','varbinary(max)');
  SET @moduleBytes = CAST(N'' AS xml).value('xs:base64Binary(sql:variable("@module"))','varbinary(max)');
END;
DECLARE @packageDigest varchar(71) = 'sha256:' + LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', @packageBytes), 2));
DECLARE @moduleDigest varchar(71) = 'sha256:' + LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', @moduleBytes), 2));
IF @packageDigest = JSON_VALUE(@declaration, '$.semantics.artifacts[0].digest')
 AND @moduleDigest = JSON_VALUE(@declaration, '$.semantics.artifacts[0].member.digest')
 AND JSON_VALUE(@declaration, '$.semantics.realization.providerProfileId') = N'{{profile}}'
BEGIN
  SELECT JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@input, '$.status', 'VERIFIED'),
    '$.archiveDigest', @packageDigest), '$.memberDigest', @moduleDigest) AS value;
  RETURN;
END;
SELECT N'{"status":"DEPENDENCY_NOT_REALIZED","dependency":"{{dependency}}"}' AS value;
