// project-store's own steps (need `store`), as the code reader reads them into SEJ by rule (compile.mjs). The owner's decision of
// 2026-12-23: every project document (the Build manifest, features, SEJ, fixtures, layouts and Transform's
// projects/{project}/{kind}/{digest}.json documents) is kept and read by its digest in the identity database, through declared
// commands; never in the catalogue's own bucket (docs/sla/capability-catalogue.md keeps that for the catalogue's objects).
//
//   prepare   the identity database's keep or read, for the signed-in caller, through sql-database-reader
//   store     the generic capability invocation (no step of the form: the catalogue's own port)
//   answer    project-document.v1, every digest the one identity recomputed from the bytes it holds
//
// The bytes are hashed where they are kept: identity's procedures (identity.sql) take the text, keep its UTF-8 bytes only where
// none are kept under the same caller, project, kind and digest, read them back and answer the digest of what they read.
// A form is read by rule, so it holds only what the reader writes purely: no regular expression, no `+` on values whose type it
// can't know, no sort, no Object.keys.

/** The identity read or keep for the command's input: { principalId, request: { operation, project, kind, contract, digest, text } }. */
export function prepare(given) {
  const request = given.request ?? null;
  const reading = request !== null && request.operation === 'read';
  return {
    executionTarget: 'sql-database-reader', executionNamespace: 'sidefx:capabilities', executionScenario: 'sql-database-reader', inputType: 'json',
    dispatchRequest: {
      dataSource: 'sfx-identity-database',
      statement: reading ? 'EXEC evidence.read_project_document @input = @input;' : 'EXEC evidence.keep_project_document @input = @input;',
      resultColumn: 'value',
      input: { principalId: given.principalId ?? null, request },
    },
  };
}

/** What identity answered, as project-document.v1. Kept, reused or found only where the digest identity read back is the one asked for. */
export function answer(given, store) {
  const request = given.request ?? null;
  const operation = request !== null && request.operation === 'read' ? 'read' : 'keep';
  const value = store.result === null ? null : store.result.value;
  const page = typeof value === 'string' ? JSON.parse(value) : null;
  const status = page === null ? null : page.status;
  const asked = request === null ? null : request.digest;
  const held = page !== null && page.read === asked && page.digest === asked && page.project === request.project && page.kind === request.kind;
  const kept = { contractId: 'project-document.v1', operation, project: request === null ? null : request.project, kind: request === null ? null : request.kind };
  if (held && operation === 'keep' && (status === 'KEPT' || status === 'REUSED')) {
    return { ...kept, status, contract: page.contract, digest: page.digest, at: page.at, bytes: page.bytes };
  }
  if (held && operation === 'read' && status === 'FOUND' && typeof page.text === 'string') {
    return { ...kept, status, contract: page.contract, digest: page.digest, at: page.at, bytes: page.bytes, text: page.text };
  }
  const code = status === 'INVALID' ? 'PROJECT_DOCUMENT_INVALID'
    : status === 'ABSENT' ? 'PROJECT_DOCUMENT_ABSENT'
      : status === 'CONFLICT' ? 'PROJECT_DOCUMENT_CONFLICT'
        : status === 'MISMATCH' || (page !== null && (status === 'KEPT' || status === 'REUSED' || status === 'FOUND')) ? 'PROJECT_DOCUMENT_DIGEST_MISMATCH'
          : 'PROJECT_STORE_UNAVAILABLE';
  return { ...kept, status: 'REFUSED', code };
}
