// Step 4 catalogue SQL generation. These functions produce declarations only; they never call a database.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { dependency, foundation, hash, proposal } from '../mapping.mjs';
import { kept } from '../compose.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../../');
const authorityId = foundation.addition.authority;
const legacyDigest = foundation.addition.basis.digest;
export const authorityJournalKey = `frontend-kernel:authority:${authorityId}:after:${legacyDigest}`;
const readerSql = readFileSync(join(root, 'docs/coding-agent/read-declaration/read-declaration.sql'), 'utf8')
  .replaceAll('\r\n', '\n').trimEnd();

const requireOnce = (source, marker, replacement, label) => {
  if (source.split(marker).length !== 2) throw Error(`Cannot locate ${label} in read-declaration SQL`);
  return source.replace(marker, () => replacement);
};

function selectedDefinition() {
  return proposal(kept().mechanics).definition;
}

/** The storage digest pinned by the revised reader is the digest of the finished declaration text. */
export function selectedAuthorityDigest() {
  return hash(selectedDefinition());
}

/** Generate the read-declaration SQL with immutable journal lookup and the activation-pinned authority. */
export function selectionSql() {
  const pinned = selectedAuthorityDigest();
  const journal = `
-- Frontend-kernel journal records are checked before semantic definitions. Their keys are not capability IDs.
DECLARE @selectedAuthorityDigest char(71) COLLATE Latin1_General_100_BIN2 = '${pinned}';
DECLARE @legacyAuthorityDigest char(71) COLLATE Latin1_General_100_BIN2 = '${legacyDigest}';
DECLARE @basisActive bit = CASE WHEN CONVERT(binary(32), SUBSTRING(@legacyAuthorityDigest, 8, 64), 2) = (
  SELECT TOP (1) d.definition_digest FROM model.semantic_object so
  JOIN model.identity_namespace ns ON ns.namespace_pk = so.namespace_pk
  JOIN model.semantic_object_definition d ON d.semantic_object_pk = so.semantic_object_pk
  JOIN model.estate_definition ed ON ed.semantic_object_definition_pk = d.semantic_object_definition_pk
  JOIN source.current_model cm ON cm.estate_model_pk = ed.estate_model_pk AND cm.singleton_id = 1
  WHERE so.object_kind = 'AUTHORITY' AND ns.namespace_id = N'sidefx:authorities' AND so.declared_id = N'${authorityId}'
  ORDER BY d.semantic_object_definition_pk DESC) THEN 1 ELSE 0 END;
DECLARE @journal TABLE (
    journal_key nvarchar(200) COLLATE Latin1_General_100_BIN2 NOT NULL,
    follows char(71) COLLATE Latin1_General_100_BIN2 NULL,
    document nvarchar(max) NOT NULL,
    ordinal bigint NOT NULL);
INSERT INTO @journal (journal_key, follows, document, ordinal)
SELECT TOP (1) capability_id, follows, document, ordinal
FROM model.declaration_document
WHERE digest = 'sha256:' + @hex COLLATE Latin1_General_100_BIN2
  AND capability_id COLLATE Latin1_General_100_BIN2 LIKE N'frontend-kernel:%'
  AND HASHBYTES('SHA2_256', CONVERT(varchar(max), document COLLATE Latin1_General_100_BIN2_UTF8)) = @digest
ORDER BY ordinal DESC;
IF EXISTS (SELECT 1 FROM @journal)
BEGIN
    DECLARE @journalKey nvarchar(200), @journalDocument nvarchar(max), @journalFollows char(71), @journalOrdinal bigint;
    SELECT @journalKey = journal_key, @journalDocument = document, @journalFollows = follows, @journalOrdinal = ordinal FROM @journal;
    DECLARE @journalKind varchar(64) = JSON_VALUE(@journalDocument, '$.address.kind');
    DECLARE @journalNamespace nvarchar(400) = JSON_VALUE(@journalDocument, '$.address.namespace');
    DECLARE @journalId nvarchar(400) = JSON_VALUE(@journalDocument, '$.address.id');
    DECLARE @journalRevision int = (SELECT COUNT(*) FROM model.declaration_document WHERE capability_id = @journalKey AND ordinal <= @journalOrdinal);
    DECLARE @journalRevisions int = (SELECT COUNT(*) FROM model.declaration_document WHERE capability_id = @journalKey);
    IF @journalKey = N'${authorityJournalKey}'
    BEGIN
      SET @journalRevision = ${foundation.addition.basis.revision} + @journalRevision;
      SET @journalRevisions = ${foundation.addition.basis.revision} + @journalRevisions;
      SET @journalFollows = @legacyAuthorityDigest;
    END;
    DECLARE @journalBytes bigint = DATALENGTH(CONVERT(varchar(max), @journalDocument COLLATE Latin1_General_100_BIN2_UTF8));
    DECLARE @selectedAuthorityDocument nvarchar(max) = (SELECT TOP (1) document FROM model.declaration_document
      WHERE capability_id = N'${authorityJournalKey}' AND digest = @selectedAuthorityDigest ORDER BY ordinal DESC);
    DECLARE @selectedDependencyDigest char(71) = JSON_VALUE(@selectedAuthorityDocument, '$.semantics.frontendParser.canonical');
    DECLARE @dependencyKey nvarchar(200) = N'frontend-kernel:dependency:${dependency.semantics.dependencyId}:declaration';
    DECLARE @selectedDependencyDocument nvarchar(max) = (SELECT TOP (1) document FROM model.declaration_document
      WHERE capability_id = @dependencyKey AND digest = @selectedDependencyDigest ORDER BY ordinal DESC);
    DECLARE @journalCurrent bit = CASE
      WHEN @basisActive = 0 THEN 0
      WHEN @journalKey = N'${authorityJournalKey}' AND 'sha256:' + @hex COLLATE Latin1_General_100_BIN2 = @selectedAuthorityDigest THEN 1
      WHEN @journalKey = @dependencyKey AND 'sha256:' + @hex COLLATE Latin1_General_100_BIN2 = @selectedDependencyDigest THEN 1
      WHEN @journalKind = 'DEPENDENCY_ARTIFACT' AND EXISTS (
        SELECT 1 FROM OPENJSON(@selectedDependencyDocument, '$.semantics.artifacts') WITH (
          archiveDigest char(71) '$.digest', memberDigest char(71) '$.member.digest') a
        WHERE a.archiveDigest = JSON_VALUE(@journalDocument, '$.content.digest')
           OR a.memberDigest = JSON_VALUE(@journalDocument, '$.content.digest')) THEN 1
      ELSE 0 END;
    SELECT (SELECT N'OK' AS status, @journalKind AS kind, @journalNamespace AS namespace, @journalId AS id,
        @journalRevision AS revision, @journalRevisions AS revisions, 'sha256:' + @hex AS digest,
        @journalFollows AS follows, @journalCurrent AS [current], @journalBytes AS bytes,
        JSON_QUERY(@journalDocument) AS declaration, CAST(NULL AS nvarchar(max)) AS [text]
      FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
    RETURN;
END;
`;
  let sql = requireOnce(readerSql, "DECLARE @digest binary(32) = CONVERT(binary(32), @hex, 2);",
    `DECLARE @digest binary(32) = CONVERT(binary(32), @hex, 2);\n${journal}`, 'digest binding');
  const legacyCurrent = `    END;\n-- The document's bytes are UTF-8:`;
  const legacyRetire = `    END;\n-- The activated reader pins this authority generation; its prior semantic generation is historical now.
IF @kind = 'AUTHORITY' AND @namespace = N'sidefx:authorities' AND @id = N'${authorityId}'
   AND @basisActive = 1 AND @digest = CONVERT(binary(32), SUBSTRING(@legacyAuthorityDigest, 8, 64), 2)
   AND EXISTS (SELECT 1 FROM model.declaration_document WHERE capability_id = N'${authorityJournalKey}'
       AND digest = @selectedAuthorityDigest AND HASHBYTES('SHA2_256', CONVERT(varchar(max), document COLLATE Latin1_General_100_BIN2_UTF8))
         = CONVERT(binary(32), SUBSTRING(@selectedAuthorityDigest, 8, 64), 2))
  BEGIN SET @current = 0; SET @revisions = @revisions + 1; END;
-- The document's bytes are UTF-8:`;
  sql = requireOnce(sql, legacyCurrent, legacyRetire, 'legacy authority current selection');
  return sql;
}

/** Replace only the prepared SQL on a published read-declaration step set. */
export function readDeclarationSteps(priorSteps) {
  if (!Array.isArray(priorSteps) || priorSteps.length === 0) throw Error('read-declaration steps are required');
  const steps = structuredClone(priorSteps);
  const prepared = steps.filter(step => step?.name === 'prepare');
  const invoked = steps.filter(step => step?.name === 'read');
  const answered = steps.filter(step => step?.name === 'answer');
  const statement = prepared[0]?.configuration?.expression?.fields?.dispatchRequest?.fields?.statement;
  const dataSource = prepared[0]?.configuration?.expression?.fields?.dispatchRequest?.fields?.dataSource?.value;
  if (prepared.length !== 1 || invoked.length !== 1 || answered.length !== 1
      || dataSource !== 'sfx-estate-database' || typeof statement?.value !== 'string')
    throw Error('Published read-declaration steps do not match the known catalogue shape');
  // Generation 57's statement is the minified estate read. An unseen revision
  // must be reviewed before the generator extends that read.
  if (hash(statement.value) !== 'sha256:821b1a2a6949d69e5cc4ff4a41408a03b85dec5771c4b14e6ae0ad27f4204f91')
    throw Error('Published read-declaration SQL changed');
  statement.value = selectionSql();
  return steps;
}

const bytesOf = value => {
  if (value instanceof Uint8Array) return Buffer.from(value);
  throw Error('Provider dependency artifacts must be supplied as byte arrays');
};
const digestBytes = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

/** Build passive storage rows after the caller supplies the exact admitted provider bytes. */
export function storageRecords(providerBytes) {
  const mapping = selectedDefinition();
  const artifacts = dependency.semantics.artifacts;
  const supplied = providerBytes instanceof Map ? providerBytes : new Map(Object.entries(providerBytes ?? {}));
  const artifactPath = item => new URL(item.url).pathname.split('/').at(-1);
  const expectedPaths = new Set(artifacts.flatMap(item => [artifactPath(item), item.member.path]));
  if (supplied.size !== expectedPaths.size || [...supplied.keys()].some(key => !expectedPaths.has(key)))
    throw Error('Supply exactly the declared JavaScript provider archive and module bytes');

  const records = [
    { key: authorityJournalKey, digest: selectedAuthorityDigest(), document: canonical(mapping) },
    { key: `frontend-kernel:dependency:${dependency.semantics.dependencyId}:declaration`,
      digest: hash(dependency), expectedDigest: null, document: canonical(dependency) },
  ];
  for (const artifact of artifacts) {
    const contents = [
      { path: artifactPath(artifact), bytes: artifact.bytes, digest: artifact.digest },
      { path: artifact.member.path, bytes: artifact.member.bytes, digest: artifact.member.digest },
    ];
    for (const expected of contents) {
      const bytes = bytesOf(supplied.get(expected.path));
      const digest = digestBytes(bytes);
      if (bytes.length !== expected.bytes || digest !== expected.digest)
        throw Error(`Provider artifact does not match its admitted digest: ${expected.path}`);
      const content = {
        address: { kind: 'DEPENDENCY_ARTIFACT', namespace: 'sidefx:dependencies', id: `${dependency.semantics.dependencyId}/${expected.path}` },
        format: 'sidefx-immutable-content.v1',
        content: { digest, bytes: bytes.length, encoding: 'base64', value: bytes.toString('base64') },
      };
      records.push({ key: `frontend-kernel:dependency:${dependency.semantics.dependencyId}:artifact:${expected.path}:${digest.slice(7)}`,
        digest: hash(content), expectedDigest: null, document: canonical(content) });
    }
  }
  return { expectedSelectedAuthorityDigest: legacyDigest, authorityId, records };
}

/** Check a catalogue result against every pinned declaration and byte envelope. */
export function verifyStorageReadback(providerBytes, answer) {
  const value = typeof answer === 'string' ? JSON.parse(answer) : answer;
  const expected = storageRecords(providerBytes).records;
  if (value?.status !== 'STORED' || !Array.isArray(value.records) || value.records.length !== expected.length)
    throw Error('Frontend-kernel declaration storage did not return every record');
  const observed = new Map(value.records.map(record => [record.key, record]));
  for (const record of expected) {
    const readback = observed.get(record.key);
    if (!readback || readback.digest !== record.digest || !['STORED', 'UNCHANGED'].includes(readback.outcome)
        || readback.stored !== record.document)
      throw Error(`Frontend-kernel declaration storage readback differs: ${record.key}`);
  }
  return { count: expected.length, authorityDigest: selectedAuthorityDigest() };
}

const sqlText = value => `N'${String(value).replaceAll("'", "''")}'`;
function sqlDocument(value) {
  const chunks = [];
  let chunk = '';
  let points = 0;
  for (const point of value) {
    chunk += point;
    points += 1;
    if (points === 1000) { chunks.push(chunk); chunk = ''; points = 0; }
  }
  if (chunk || chunks.length === 0) chunks.push(chunk);
  return `CONVERT(nvarchar(max), ${sqlText(chunks[0])})` + chunks.slice(1).map(part => ` + ${sqlText(part)}`).join('');
}

/** Render one passive store script with only locally derived and digest-checked payload literals. */
export function storageSql(providerBytes) {
  let sql = readFileSync(join(root, 'docs/frontend-kernel/authority/store.sql'), 'utf8').replaceAll('\r\n', '\n').trimEnd();
  const records = storageRecords(providerBytes).records;
  const inserts = records.map(record => `  INSERT INTO @records ([key], digest, document) VALUES (${sqlText(record.key)}, ${sqlText(record.digest)}, ${sqlDocument(record.document)});`).join('\n');
  sql = sql.replace("N'{{expected-selected-digest}}'", sqlText(legacyDigest));
  sql = sql.replace("N'{{authority-id}}'", sqlText(authorityId));
  sql = sql.replace("N'{{authority-journal-key}}'", sqlText(authorityJournalKey));
  if (!sql.includes('/* @generated-records */')) throw Error('Missing generated-records marker');
  return sql.replace('/* @generated-records */', () => inserts);
}

/** Return the passive estate-reader request for a catalogue command draft. */
export function storageRequest(providerBytes) {
  return {
    executionTarget: 'sql-database-reader',
    executionNamespace: 'sidefx:capabilities',
    executionScenario: 'sql-database-reader',
    inputType: 'json',
    dispatchRequest: {
      dataSource: 'sfx-estate-database',
      statement: storageSql(providerBytes),
      resultColumn: 'value',
      input: {},
    },
  };
}
