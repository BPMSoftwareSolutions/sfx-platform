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
  };
}
