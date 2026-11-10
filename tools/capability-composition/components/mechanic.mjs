// Execution altitude: analysis.capability_composition_mechanic (procedures/03-mechanic.sql).
// capability-mechanic-request.v1 {capabilityId, outcome:{contractId, discriminator?, successVariant?},
// mechanic:{procedureName?, source?, from?:{procedureName, renames:[{from, to, kind: kebab|sql}]}}}
// → capability-mechanic.v1: the procedure source (given, cloned with identity renames, or the executable scaffold),
// normalized to CREATE OR ALTER and checked as the run-statement port executes it and the engineering-change
// writer accepts it.
import {
  DEFAULT_CI, JSON_TYPE, diagnosticsOf, fitColumn, forJson, isRequestObject, jsonQuery, jsonValue, nullIfEmpty,
  openJson, requestText, sha256, single, sqlEquals, toInt, truncate, uniqueBy,
} from './sql-json.mjs';
import {capabilityIdOf} from './feature.mjs';
import {engineeringChangeObjects} from './engineering-change-objects.mjs';

/** Tokens the engineering-change writer refuses, matched case-insensitively. */
export const REFUSED_TOKENS = Object.freeze(['xp_cmd' + 'shell', 'sp_con' + 'figure', 'create lo' + 'gin', 'create us' + 'er',
  'gra' + 'nt ', 'de' + 'ny ', 'drop data' + 'base', 'alter ser' + 'ver', 'back' + 'up ', 'rest' + 'ore ', 'db' + 'cc ', 'ms' + 'db',
  'invoke-from-trans' + 'action']);
/** The largest source the engineering-change writer accepts. */
export const WRITER_SOURCE_LIMIT = 131072;

const IDENTIFIER = {kebab: {before: /[a-z0-9-]/, after: /[a-z0-9]/}, sql: {before: /[A-Za-z0-9_@#$]/, after: /[A-Za-z0-9_@#$]/}};

/** An occurrence of `from` that is not part of a longer identifier becomes `to`. */
export function renameIdentifiers(source, renames) {
  let src = source, renamed = 0;
  for (const r of renames) {
    const chars = IDENTIFIER[sqlEquals(r.kind, 'kebab', DEFAULT_CI) ? 'kebab' : 'sql'];
    let out = '', pos = 0;
    for (;;) {
      const hit = src.indexOf(r.from, pos);
      if (hit < 0) break;
      const before = hit > 0 ? src[hit - 1] : null, after = hit + r.from.length < src.length ? src[hit + r.from.length] : null;
      const inside = (before !== null && chars.before.test(before)) || (after !== null && chars.after.test(after));
      if (inside) out += src.slice(pos, hit + r.from.length);
      else { out += src.slice(pos, hit) + r.to; renamed += 1; }
      pos = hit + r.from.length;
    }
    src = out + src.slice(pos);
  }
  return {source: src, renamed};
}

/** The executable scaffold: a procedure that returns the declared outcome contract and echoes the admitted input. */
export function scaffoldSource({procedureName, capabilityId, contractId, discriminator, successVariant}) {
  if (procedureName === null || contractId === null) return null;
  const variant = discriminator !== null && successVariant !== null ? `N'${successVariant.replaceAll("'", "''")}' AS [${discriminator}],` : '';
  return `CREATE OR ALTER PROCEDURE ${procedureName}\n @input nvarchar(max),@estate_model_pk bigint\nWITH EXECUTE AS OWNER\nAS\nBEGIN\n SET NOCOUNT ON;\n`
    + ` -- Executable scaffold of ${capabilityId ?? ''}, composed by capability-composition. It returns the declared outcome\n`
    + ' -- contract and echoes the admitted input. Replace this body with the capability logic and keep the outcome envelope.\n'
    + ` SELECT (SELECT N'${contractId}' AS contractId,${variant}`
    + "JSON_QUERY(CASE WHEN ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN @input END) AS [input]"
    + ' FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;\nEND;';
}

/** CRLF to LF, outer spaces trimmed, and the first CREATE PROCEDURE made CREATE OR ALTER PROCEDURE. */
export function normalizeSource(source) {
  let src = source.replaceAll('\r\n', '\n').replace(/^ +| +$/g, '');
  const p = src.search(/create/i);
  if (p >= 0) {
    let q = p + 6;
    while (q < src.length && ' \t\n\r'.includes(src[q])) q += 1;
    if (src.slice(q, q + 9).toUpperCase() === 'PROCEDURE') src = src.slice(0, p) + 'CREATE OR ALTER PROCEDURE' + src.slice(q + 9);
  }
  return src;
}

/** The checks the run-statement port and the engineering-change writer apply to a mechanic source. */
export function writerDiagnostics(src, {procedureName, contractId}, objectsOf = engineeringChangeObjects) {
  const d = [];
  if (/[^\t\n\r -~]/.test(src)) d.push(['MECHANIC_NOT_ASCII', 'the procedure source holds characters outside printable ASCII']);
  if (src.length > WRITER_SOURCE_LIMIT) d.push(['MECHANIC_OVERSIZED', `the source exceeds the ${WRITER_SOURCE_LIMIT} characters the engineering-change writer accepts`]);
  const lower = src.toLowerCase();
  for (const token of REFUSED_TOKENS) {
    if (lower.includes(token)) d.push(['MECHANIC_TOKEN_REFUSED', `the engineering-change writer refuses the token "${token.replace(/ +$/, '')}"`]);
  }
  const objects = objectsOf(src);
  if (objects.length !== 1 || !objects.some(o => o.objectType === 'PROCEDURE' && sqlEquals(o.objectName, procedureName, DEFAULT_CI))) {
    d.push(['MECHANIC_OBJECT_MISMATCH', `the source must create exactly one procedure, ${procedureName ?? '(none)'}; it creates: `
      + (objects.length ? objects.map(o => o.objectType + ' ' + o.objectName).join(', ') : 'nothing')]);
  }
  if (!lower.includes('@input nvarchar(max)') || !lower.includes('@estate_model_pk bigint')) {
    d.push(['MECHANIC_SIGNATURE_INVALID', 'the procedure takes @input nvarchar(max) and @estate_model_pk bigint, as the run-statement port executes it']);
  }
  if (contractId !== null && !lower.includes(`'${contractId.toLowerCase()}'`)) {
    d.push(['MECHANIC_OUTCOME_CONTRACT_NOT_RETURNED', `the source never names its outcome contract ${contractId}; the outcome carries it as contractId`]);
  }
  return d;
}

/**
 * @param input the request (object or JSON text)
 * @param estate {procedureDefinition(name): string|null} for mechanic.from, as OBJECT_DEFINITION reads it
 * @param objectsOf the writer's object reader; defaults to the component's own
 */
export function composeMechanic(input, {estate = null, objectsOf = engineeringChangeObjects} = {}) {
  const text = requestText(input);
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['MECHANIC_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  if (ok && cap === null) d.push(['MECHANIC_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);
  const m = ok ? jsonQuery(text, '$.mechanic') ?? '{}' : null;
  const outId = ok ? truncate(nullIfEmpty(jsonValue(text, '$.outcome.contractId')), 400) : null;
  const disc = ok ? truncate(nullIfEmpty(jsonValue(text, '$.outcome.discriminator')), 400) : null;
  const succ = ok ? truncate(nullIfEmpty(jsonValue(text, '$.outcome.successVariant')), 400) : null;
  if (ok && outId === null) d.push(['MECHANIC_OUTCOME_CONTRACT_REQUIRED', 'outcome.contractId is required: the mechanic returns it']);
  if ((disc !== null && /[^A-Za-z0-9_]/.test(disc)) || (succ !== null && /[^A-Za-z0-9_-]/.test(succ))) {
    d.push(['MECHANIC_DISCRIMINATOR_UNSUPPORTED', 'the scaffold names its discriminator property with letters, digits and _ and its variant with letters, digits, _ and -']);
  }
  const pname = truncate(nullIfEmpty(jsonValue(m, '$.procedureName')) ?? (cap === null ? null : 'analysis.' + cap.replaceAll('-', '_')), 400);
  if (pname !== null && (!/^analysis\.[a-z]/.test(pname) || /[^a-z0-9_]/.test(pname.slice(9, 409)) || pname.length > 137)) {
    d.push(['MECHANIC_PROCEDURE_NAME_INVALID', 'procedureName is analysis.<lowercase snake_case name>: ' + pname]);
  }

  let src = single(openJson(m ?? '{}').filter(r => sqlEquals(r.key, 'source') && r.type === JSON_TYPE.string), 'mechanic.source')?.value ?? null;
  const fromName = truncate(nullIfEmpty(jsonValue(m, '$.from.procedureName')), 400);
  let origin = null, renamed = 0;
  if (src !== null) origin = 'source';
  else if (fromName !== null) {
    origin = 'clone';
    if (!estate) throw new Error('mechanic.from reads an installed procedure: pass the estate port');
    src = estate.procedureDefinition(fromName);
    if (src === null) d.push(['MECHANIC_FROM_NOT_INSTALLED', 'no installed procedure ' + fromName]);
    else {
      const renames = uniqueBy(openJson(m, '$.from.renames').map(r => ({
        n: toInt(r.key),
        from: fitColumn(jsonValue(r.value, '$.from'), 400, 'f'),
        to: fitColumn(jsonValue(r.value, '$.to'), 400, 't'),
        kind: fitColumn(jsonValue(r.value, '$.kind') ?? 'kebab', 10, 'kind'),
      })), 'n', '@rn');
      if (renames.some(r => (r.from ?? '').replace(/ +$/, '') === '' || r.to === null || !['kebab', 'sql'].some(k => sqlEquals(r.kind, k, DEFAULT_CI)))) {
        d.push(['MECHANIC_RENAME_INVALID', 'each rename is {from, to, kind: kebab or sql}']);
      } else ({source: src, renamed} = renameIdentifiers(src, renames));
    }
  } else if (ok && outId !== null) {
    origin = 'scaffold';
    src = scaffoldSource({procedureName: pname, capabilityId: cap, contractId: outId, discriminator: disc, successVariant: succ});
  }

  if (src !== null) {
    src = normalizeSource(src);
    d.push(...writerDiagnostics(src, {procedureName: pname, contractId: outId}, objectsOf));
  } else if (d.length === 0) {
    d.push(['MECHANIC_SOURCE_REQUIRED', 'give mechanic.source, mechanic.from or an outcome contract for the scaffold']);
  }
  const digest = src === null ? null : sha256(src);
  return forJson([
    ['contractId', 'capability-mechanic.v1'],
    ['status', d.length ? 'REFUSED' : 'COMPOSED'],
    ['capabilityId', cap],
    ['mechanic', forJson([['procedureName', pname], ['origin', origin], ['clonedFrom', fromName],
      ['renamedIdentifiers', origin === 'clone' ? renamed : null], ['source', src], ['sourceDigest', digest]])],
    ['digest', digest],
    ['diagnostics', diagnosticsOf('mechanic', d)],
  ]);
}
