-- Q01 Selected estate declarations, one row per (kind, namespace, id).
-- Database: estate copy. Run against sidefx-v75-working and sidefx-v76-broken.
-- Same selection rule as analysis.v_selected_semantic_definition (newest definition per
-- semantic object in the current estate model), without decoding definition bodies.
-- Read-only.
SET NOCOUNT ON;
SELECT cm.estate_model_pk,
       d.object_kind,
       n.namespace_id,
       s.declared_id,
       d.semantic_object_definition_pk AS definition_pk,
       LOWER(CONVERT(varchar(64), d.definition_digest, 2)) AS definition_digest
FROM source.current_model cm
JOIN model.estate_definition ed ON ed.estate_model_pk = cm.estate_model_pk
JOIN model.semantic_object_definition d ON d.semantic_object_definition_pk = ed.semantic_object_definition_pk
JOIN model.semantic_object s ON s.semantic_object_pk = d.semantic_object_pk
JOIN model.identity_namespace n ON n.namespace_pk = s.namespace_pk
WHERE cm.singleton_id = 1
  AND d.semantic_object_definition_pk = (
      SELECT MAX(d2.semantic_object_definition_pk)
      FROM model.estate_definition ed2
      JOIN model.semantic_object_definition d2 ON d2.semantic_object_definition_pk = ed2.semantic_object_definition_pk
      WHERE ed2.estate_model_pk = ed.estate_model_pk AND d2.semantic_object_pk = d.semantic_object_pk)
ORDER BY d.object_kind, n.namespace_id, s.declared_id;
