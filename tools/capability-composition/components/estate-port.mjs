// The estate port: every estate read the components make, as direct statements over estate tables and the catalog.
// No stored procedure is called. The runtime kernel's Node provider supplies `query(sql, params) → rows` over the
// estate connection its profile opens; this repository holds no client, connection string or credential.
export const STATEMENTS = Object.freeze({
  currentModel: 'SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1;',
  capabilityDeclared: `SELECT CASE WHEN EXISTS (
  SELECT 1 FROM model.capability c
  JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk
  JOIN model.estate_capability ec ON ec.capability_pk = c.capability_pk AND ec.estate_model_pk = @estate_model_pk
  WHERE n.namespace_id = @namespace_id COLLATE Latin1_General_100_BIN2
    AND c.capability_id = @capability_id COLLATE Latin1_General_100_BIN2) THEN 1 ELSE 0 END AS declared;`,
  capabilityIsTechnicalDebt: `SELECT CASE WHEN EXISTS (
  SELECT 1 FROM model.capability c
  WHERE c.capability_id = @capability_id COLLATE Latin1_General_100_BIN2 AND c.is_technical_debt = 1) THEN 1 ELSE 0 END AS debt;`,
  procedureDefinition: 'SELECT OBJECT_DEFINITION(OBJECT_ID(@procedure_name)) AS definition;',
  contentRetained: `SELECT CASE WHEN EXISTS (
  SELECT 1 FROM source.content_object co
  WHERE co.content_digest = TRY_CONVERT(binary(32), SUBSTRING(@content_digest, 8, 64), 2)) THEN 1 ELSE 0 END AS retained;`,
  retainedDsl: `SELECT TOP (1)
  CONVERT(nvarchar(max), CONVERT(varchar(max), co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) AS dsl,
  N'sha256:' + LOWER(CONVERT(varchar(64), s.content_digest, 2)) AS dsl_digest,
  s.source_kind, CONVERT(nvarchar(33), s.recorded_date, 126) AS recorded_date
FROM model.capability_dsl_source s JOIN source.content_object co ON co.content_digest = s.content_digest
WHERE s.capability_id = @capability_id COLLATE Latin1_General_100_BIN2
ORDER BY s.recorded_date DESC, s.capability_dsl_source_pk DESC;`,
  objectDefinition: `SELECT CASE WHEN OBJECT_ID(@object_name) IS NULL THEN 0 ELSE 1 END AS present,
  OBJECT_DEFINITION(OBJECT_ID(@object_name)) AS definition;`,
  declaration: `SELECT TOP (1) LOWER(CONVERT(nvarchar(36), e.change_id)) AS change_id, CONVERT(nvarchar(33), e.changed_at, 126) AS changed_at
FROM model.engineering_change e
WHERE e.change_kind = N'capability-from-dsl' AND e.mode = N'commit' AND e.disposition = N'COMMITTED'
  AND e.object_name = @capability_id COLLATE Latin1_General_100_BIN2
  AND (e.source_digest = TRY_CONVERT(binary(32), SUBSTRING(@dsl_digest, 8, 64), 2)
    OR e.after_digest = TRY_CONVERT(binary(32), SUBSTRING(@document_digest, 8, 64), 2))
ORDER BY e.changed_at DESC, e.engineering_change_pk DESC;`,
  capabilityInModel: `SELECT CASE WHEN EXISTS (
  SELECT 1 FROM model.estate_capability ec JOIN model.capability c ON c.capability_pk = ec.capability_pk
  WHERE ec.estate_model_pk = @estate_model_pk AND c.capability_id = @capability_id COLLATE Latin1_General_100_BIN2) THEN 1 ELSE 0 END AS present;`,
});

/** The estate reads over a query function; the provider binds `query` to its estate connection. */
export function estateReads(query) {
  const one = async (sql, params) => (await query(sql, params))[0] ?? null;
  return {
    currentModel: async () => Number((await one(STATEMENTS.currentModel, {}))?.estate_model_pk),
    capabilityDeclared: async (namespaceId, capabilityId, estateModel) =>
      Boolean((await one(STATEMENTS.capabilityDeclared, {namespace_id: namespaceId, capability_id: capabilityId, estate_model_pk: estateModel}))?.declared),
    capabilityIsTechnicalDebt: async capabilityId =>
      Boolean((await one(STATEMENTS.capabilityIsTechnicalDebt, {capability_id: capabilityId}))?.debt),
    procedureDefinition: async procedureName =>
      (await one(STATEMENTS.procedureDefinition, {procedure_name: procedureName}))?.definition ?? null,
    contentRetained: async contentDigest =>
      Boolean((await one(STATEMENTS.contentRetained, {content_digest: contentDigest}))?.retained),
    capabilityInModel: async (capabilityId, estateModel) =>
      Boolean((await one(STATEMENTS.capabilityInModel, {capability_id: capabilityId, estate_model_pk: estateModel}))?.present),
    retainedDsl: async capabilityId => {
      const row = await one(STATEMENTS.retainedDsl, {capability_id: capabilityId});
      return row && {dsl: row.dsl ?? null, dslDigest: row.dsl_digest ?? null, sourceKind: row.source_kind ?? null, recordedDate: row.recorded_date ?? null};
    },
    objectDefinition: async objectName => {
      const row = await one(STATEMENTS.objectDefinition, {object_name: objectName});
      return {exists: Boolean(row?.present), definition: row?.definition ?? null};
    },
    declaration: async (capabilityId, dslDigest, documentDigest) => {
      const row = await one(STATEMENTS.declaration, {capability_id: capabilityId, dsl_digest: dslDigest, document_digest: documentDigest});
      return row && {changeId: row.change_id, changedAt: row.changed_at};
    },
  };
}
