-- Q08 Declared contracts at the OV3 invariant boundaries, with their resolved JSON schemas.
-- Database: estate copy. Primary: sidefx-v75-working. Contrast: sidefx-v76-broken.
-- A contract id that is used at a boundary (see README section 6) but absent here has no
-- declaration. schema_verified = 1 when SHA-256(content) equals the declared schema digest.
-- Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
DECLARE @wanted TABLE (contract_id nvarchar(400) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
INSERT @wanted VALUES
 (N'objective-pursuit-request.v1'), (N'objective-pursuit.v1'), (N'objective-pursuit-record.v1'),
 (N'objective-capability-result.v1'), (N'agent-objective-request.v1'),
 (N'system-one-answers.v1'), (N'system-one-request.v1'), (N'system-one-questions.v1'),
 (N'model-ask-request.v1'), (N'model-ask-evidence.v1'), (N'governed-model-response-evidence.v1'),
 (N'objective-agent-decision.v1'), (N'objective-agent-turn.v1'),
 (N'semantic-value.v1'), (N'declared-change.v1'), (N'declared-change-receipt.v1'), (N'content-artifact-change.v1'),
 (N'read-dsl-authoring-fingerprint-result.v1'), (N'flight-execution.v1'),
 (N'live-equity-price-request.v1'), (N'equity-market-price-evidence.v1'), (N'retained-artifact.v1'),
 (N'structured-objective.v1'), (N'objective-verification.v1');
SELECT w.contract_id,
       CASE WHEN v.declared_id IS NULL THEN 0 ELSE 1 END AS declared,
       v.namespace_id,
       v.semantic_object_definition_pk AS definition_pk,
       JSON_VALUE(v.definition_json, '$.semantics.schema_digest') AS schema_digest,
       CASE WHEN c.content_object_pk IS NULL THEN NULL WHEN HASHBYTES('SHA2_256', c.content_bytes) = c.content_digest THEN 1 ELSE 0 END AS schema_verified,
       CONVERT(nvarchar(max), CONVERT(varchar(max), c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS schema_text
FROM @wanted w
LEFT JOIN analysis.v_selected_semantic_definition v
  ON v.estate_model_pk = @estate AND v.object_kind = N'CONTRACT'
 AND v.declared_id = w.contract_id
LEFT JOIN source.content_object c
  ON c.content_digest = TRY_CONVERT(binary(32), JSON_VALUE(v.definition_json, '$.semantics.schema_digest'), 2)
ORDER BY w.contract_id, v.namespace_id;
