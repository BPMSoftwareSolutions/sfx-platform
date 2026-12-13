-- The reader and read-declaration share a generation pin. The current model
-- must still select the predecessor against which that generation was authored.
SET NOCOUNT ON;
IF JSON_VALUE(@input, '$.status') IS NULL OR JSON_VALUE(@input, '$.status') <> 'VERIFIED'
BEGIN SELECT @input AS value; RETURN; END;
DECLARE @mapping nvarchar(max), @prior binary(32);
SELECT TOP (1) @prior = d.definition_digest FROM model.semantic_object so
JOIN model.identity_namespace ns ON ns.namespace_pk = so.namespace_pk
JOIN model.semantic_object_definition d ON d.semantic_object_pk = so.semantic_object_pk
JOIN model.estate_definition ed ON ed.semantic_object_definition_pk = d.semantic_object_definition_pk
JOIN source.current_model cm ON cm.estate_model_pk = ed.estate_model_pk AND cm.singleton_id = 1
WHERE so.object_kind = 'AUTHORITY' AND ns.namespace_id = N'sidefx:authorities' AND so.declared_id = N'{{authority}}'
ORDER BY d.semantic_object_definition_pk DESC;
SELECT @mapping = document FROM model.declaration_document
WHERE capability_id = N'{{authorityKey}}' AND digest = '{{authorityDigest}}'
  AND HASHBYTES('SHA2_256', CONVERT(varchar(max), document COLLATE Latin1_General_100_BIN2_UTF8)) = 0x{{authorityHash}}
  AND @prior = 0x{{priorHash}}
  AND JSON_VALUE(document, '$.semantics.frontendParser.canonical') = '{{dependencyDigest}}';
IF JSON_QUERY(@mapping, '$.semantics.frontend') IS NULL
BEGIN SELECT N'{"status":"MAPPINGS_NOT_DECLARED"}' AS value; RETURN; END;
DECLARE @authority nvarchar(max) = (SELECT JSON_VALUE(@mapping, '$.address.id') AS id,
    {{revision}} AS revision, '{{authorityDigest}}' AS canonical FOR JSON PATH, WITHOUT_ARRAY_WRAPPER);
SELECT JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@input, '$.status', 'READY'),
  '$.mapping', JSON_QUERY(@mapping, '$.semantics.frontend')), '$.authority', JSON_QUERY(@authority)) AS value;
