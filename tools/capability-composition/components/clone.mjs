// Clone: analysis.capability_composition_clone (procedures/07-clone.sql).
// capability-clone-composition-request.v1 {sourceCapabilityId, targetCapabilityId, procedureName?, proof:{cases}}
// → capability-candidate.v1 with a clone member. The source is decomposed; its identity is mapped at every altitude
// (the procedure name at SQL identifier boundaries, then the capability id wherever it is not part of a longer
// identifier); the target is assembled from the mapped feature and contracts and a renamed copy of the installed
// procedure. Fidelity is computed: the mapped source DSL and the target DSL are compiled and their documents compared
// section by section. COMPOSED needs a composed candidate and no difference.
import {assembleCandidate} from './assemble.mjs';
import {decompose} from './decompose.mjs';
import {renameIdentifiers} from './mechanic.mjs';
import {
  DEFAULT_CI, ciIndexOf, compilerText, embed, forJson, forJsonText, isRequestObject, jsonModifyString, jsonQuery, jsonValue,
  nullIfEmpty, queryOf, requestText, sha256, sqlEquals, sqlTrim, truncate, valueOf,
} from './sql-json.mjs';

const identityOf = (text, path) => truncate(nullIfEmpty(sqlTrim(jsonValue(text, path))), 400);

// The compared sections of a compiled document; CONCAT reads a missing member as empty.
const SECTIONS = [
  ['feature', doc => [jsonQuery(doc, '$.meaning'), jsonQuery(doc, '$.inquiries'), jsonValue(doc, '$.scenarios[0].given'), '|',
    jsonValue(doc, '$.scenarios[0].when'), '|', jsonValue(doc, '$.scenarios[0].then')].map(x => x ?? '').join('')],
  ['contracts', doc => [jsonQuery(doc, '$.contracts'), jsonQuery(doc, '$.scenarios[0].variants'), jsonQuery(doc, '$.cli')].map(x => x ?? '').join('')],
  ['scenario', doc => [jsonValue(doc, '$.scenarios[0].scenarioId'), jsonValue(doc, '$.scenarios[0].root'), jsonValue(doc, '$.scenarios[0].terminal'),
    jsonQuery(doc, '$.scenarios[0].operations')].map(x => x ?? '').join('')],
  ['binding', doc => jsonQuery(doc, '$.scenarios[0].portBindings')],
  ['document', doc => doc],
];

/** The procedure name the target gets: the source's with its snake identity replaced, or analysis.<target_snake>. */
export function targetProcedureName(sourceProcedure, source, target) {
  const ssnake = source.replaceAll('-', '_'), tsnake = target.replaceAll('-', '_');
  const at = ciIndexOf(sourceProcedure, ssnake);
  return truncate(at >= 0 ? sourceProcedure.slice(0, at) + tsnake + sourceProcedure.slice(at + ssnake.length) : 'analysis.' + tsnake, 400);
}

/**
 * @param input the clone request (object or JSON text)
 * @param ports {estate, compiler, estateModel?}: the reads of decompose and assemble, and the compiler
 */
export async function composeClone(input, {estate, compiler, estateModel = null}) {
  const text = requestText(input);
  const model = estateModel ?? await estate.currentModel();
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['clone', 'CLONE_REQUEST_INVALID', 'the request is not a JSON object']);
  const src = ok ? identityOf(text, '$.sourceCapabilityId') : null;
  const tgt = ok ? identityOf(text, '$.targetCapabilityId') : null;
  if (ok && (src === null || tgt === null)) d.push(['clone', 'CLONE_IDENTITY_REQUIRED', 'sourceCapabilityId and targetCapabilityId are required']);
  if (src !== null && sqlEquals(src, tgt, DEFAULT_CI)) d.push(['clone', 'CLONE_IDENTITY_NOT_DISTINCT', 'the target identity must differ from the source']);

  let dec = null;
  if (d.length === 0) {
    dec = await decompose(forJsonText([['capabilityId', src], ['includeSource', {json: 'true'}]]), {estate, compiler, estateModel: model});
    for (const x of dec.outcome.diagnostics) d.push([x.altitude ?? null, x.code ?? null, x.message ?? null]);
    if (d.length === 0 && !sqlEquals(valueOf(dec.outcome, '$.scaffold.conformant') ?? 'false', 'true', DEFAULT_CI)) {
      for (const x of dec.outcome.scaffold.deviations) d.push(['clone', 'CLONE_SOURCE_NOT_SCAFFOLD_CONFORMANT', x.altitude + ': ' + x.deviation]);
    }
  }
  const decoded = dec?.outcome ?? null;
  const p = truncate(valueOf(decoded, '$.source.procedureName'), 400);
  let p2 = ok ? truncate(nullIfEmpty(jsonValue(text, '$.procedureName')), 400) : null;
  if (p2 === null && p !== null) p2 = targetProcedureName(p, src, tgt);

  // The identity map, applied in order: the procedure name, then the capability id.
  const identityMap = [];
  if (p !== null && p2 !== null) identityMap.push({from: p, to: p2, kind: 'sql'});
  if (src !== null && tgt !== null) identityMap.push({from: src, to: tgt, kind: 'kebab'});
  const mapped = new Map();
  if (d.length === 0) {
    for (const [k, v] of [['contracts', dec.contractsText], ['feature', dec.featureText], ['sourceDsl', decoded.source?.dsl ?? null]]) {
      mapped.set(k, v === null ? null : renameIdentifiers(v, identityMap).source);
    }
  }

  let cand = null;
  if (d.length === 0) {
    const renames = identityMap.length ? '[' + identityMap.map(r => forJsonText([['from', r.from], ['to', r.to], ['kind', r.kind]])).join(',') + ']' : null;
    const request = forJsonText([
      ['capabilityId', tgt],
      ['feature', {json: mapped.get('feature')}],
      ['contracts', {json: mapped.get('contracts')}],
      ['mechanic', {json: forJsonText([['procedureName', p2], ['from', {json: forJsonText([['procedureName', p], ['renames', {json: renames}]])}]])}],
      ['proof', {json: jsonQuery(text, '$.proof') ?? '{}'}],
    ]);
    cand = await assembleCandidate(request, {estate, compiler, estateModel: model});
  }

  // Fidelity: compile the identity-mapped source DSL and the target DSL and compare the documents. The compiler
  // derives each scenario's display name from its id, so that one derived member is aligned first.
  let mdoc = null, tdoc = null;
  if (cand !== null && sqlEquals(cand.status, 'COMPOSED', DEFAULT_CI)) {
    try {
      const sourceDsl = mapped.get('sourceDsl');
      const mres = compilerText(await compiler.compile(sourceDsl === null ? null : sourceDsl.replaceAll('\r\n', '\n'), model));
      const tres = compilerText(await compiler.compile(cand.dsl ?? null, model));
      mdoc = jsonQuery(mres, '$.document');
      tdoc = jsonQuery(tres, '$.document');
      mdoc = mdoc === null ? null : jsonModifyString(mdoc, '$.scenarios[0].name', jsonValue(tdoc, '$.scenarios[0].name'));
    } catch (error) {
      d.push(['clone', 'CLONE_FIDELITY_NOT_COMPILED', String(error?.message ?? error).slice(0, 2000)]);
    }
  }
  const fidelity = mdoc !== null && tdoc !== null
    ? SECTIONS.map(([altitude, section], i) => ({n: i + 1, altitude, mapped: section(mdoc), target: section(tdoc)})) : [];
  for (const f of fidelity) {
    if (!sqlEquals(f.mapped, f.target)) d.push([f.altitude, 'CLONE_NOT_EQUIVALENT', `the target ${f.altitude} differs from the identity-mapped source`]);
  }
  for (const x of cand?.diagnostics ?? []) d.push([x.altitude ?? null, x.code ?? null, x.message ?? null]);
  const status = d.length === 0 && sqlEquals(cand?.status ?? null, 'COMPOSED', DEFAULT_CI) ? 'COMPOSED' : 'REFUSED';

  const source = path => valueOf(decoded, '$.source.' + path);
  const clone = forJson([
    ['sourceCapabilityId', src],
    ['targetCapabilityId', tgt],
    ['identityMap', identityMap.length ? identityMap.map(r => ({...r})) : null],
    ['source', forJson([['dslDigest', source('dslDigest')], ['documentDigest', source('documentDigest')],
      ['procedureName', source('procedureName')], ['definitionDigest', source('definitionDigest')],
      ['declaredFromRetainedDsl', sqlEquals(source('declaredFromRetainedDsl'), 'true', DEFAULT_CI)],
      ['declaration', embed(queryOf(decoded, '$.source.declaration'))]])],
    ['fidelity', fidelity.length ? fidelity.map(f => forJson([['n', f.n], ['altitude', f.altitude],
      ['verdict', sqlEquals(f.mapped, f.target) ? 'EQUIVALENT' : 'DIFFERENT'], ['targetDigest', f.target === null ? null : sha256(f.target)]])) : null],
  ]);
  const base = cand ?? forJson([['contractId', 'capability-candidate.v1'], ['capabilityId', tgt]]);
  return {...base, status,
    diagnostics: d.map(([altitude, code, message]) => forJson([['altitude', altitude], ['code', code], ['message', message]])), clone};
}
