// Evidence altitude: analysis.capability_composition_proof (procedures/04-proof.sql).
// capability-proof-request.v1 {capabilityId, inputContract?:{contractId, schema}, proof:{cases:[{name?, input,
// expectPath, expectEquals}]}} → capability-proof.v1: the normalized first-call cases, the first as the draft sample,
// their digest, COMPOSED or REFUSED. Inputs are checked as review-flight-plan admits a step against the input contract.
import {
  DEFAULT_CI, JSON_TYPE, allDistinct, diagnosticsOf, embed, fitColumn, forJson, isJson, isRequestObject, jsonQuery,
  jsonValue, nullIfEmpty, openJson, requestText, sha256, single, sqlEquals, stringEscapeJson, toInt, truncate, uniqueBy,
} from './sql-json.mjs';
import {capabilityIdOf} from './feature.mjs';

function caseRow(s) {
  const n = toInt(s.key);
  const member = key => single(openJson(s.value).filter(j => sqlEquals(j.key, key)), key);
  const input = member('input'), expected = member('expectEquals');
  return {
    n,
    name: fitColumn(nullIfEmpty(jsonValue(s.value, '$.name')) ?? 'case-' + (n + 1), 200, 'name'),
    input: input?.value ?? null,
    inputType: input?.type ?? null,
    path: fitColumn(jsonValue(s.value, '$.expectPath'), 400, 'path'),
    expected: fitColumn(expected?.value ?? null, 4000, 'eq'),
    expectedType: expected?.type ?? null,
  };
}

// expectEquals keeps its JSON type, so each case is written as JSON text; the digest covers that text.
function caseText(k) {
  const expected = k.expectedType === JSON_TYPE.null ? 'null'
    : k.expectedType === JSON_TYPE.string ? '"' + stringEscapeJson(k.expected) + '"'
    : k.expectedType === JSON_TYPE.number || k.expectedType === JSON_TYPE.boolean ? k.expected : 'null';
  return `{"name":"${stringEscapeJson(k.name)}","input":${k.inputType === JSON_TYPE.object ? k.input : 'null'}`
    + `,"expectPath":"${stringEscapeJson(k.path ?? '')}","expectEquals":${expected}}`;
}

export function composeProof(input) {
  const text = requestText(input);
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['PROOF_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  if (ok && cap === null) d.push(['PROOF_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);
  const schema = ok ? jsonQuery(text, '$.inputContract.schema') : null;
  const cases = uniqueBy(openJson(ok ? jsonQuery(text, '$.proof.cases') ?? '[]' : '[]').map(caseRow), 'n', '@c');

  if (ok && cases.length === 0) d.push(['PROOF_CASES_REQUIRED', 'proof.cases holds at least one case']);
  if (cases.length > 20) d.push(['PROOF_CASES_TOO_MANY', 'proof.cases holds at most 20 cases']);
  if (!allDistinct(cases.map(k => k.name), DEFAULT_CI)) d.push(['PROOF_CASE_NAME_NOT_DISTINCT', 'case names must be distinct']);
  for (const k of cases) if ((k.inputType ?? 0) !== JSON_TYPE.object) d.push(['PROOF_INPUT_NOT_OBJECT', k.name + ': input is a JSON object']);
  for (const k of cases) if (!(k.path ?? '').startsWith('$')) d.push(['PROOF_EXPECT_PATH_INVALID', k.name + ': expectPath starts with $']);
  for (const k of cases) {
    if (k.expectedType === null || k.expectedType === JSON_TYPE.array || k.expectedType === JSON_TYPE.object) {
      d.push(['PROOF_EXPECT_NOT_SCALAR', k.name + ': expectEquals is a string, number, boolean or null']);
    }
  }
  if (schema !== null && isJson(schema)) {
    const objects = cases.filter(k => k.inputType === JSON_TYPE.object);
    for (const k of objects) {
      const keys = openJson(k.input).map(m => m.key);
      for (const r of openJson(schema, '$.required')) {
        const name = truncate(r.value, 400);
        if (!keys.some(key => sqlEquals(key, name))) {
          d.push(['PROOF_INPUT_CONTRACT_MISMATCH', name === null ? null : `${k.name}: missing required member ${name}`]);
        }
      }
    }
    if (sqlEquals(jsonValue(schema, '$.additionalProperties'), 'false', DEFAULT_CI)) {
      const declared = openJson(schema, '$.properties').map(p => p.key);
      for (const k of objects) {
        for (const m of openJson(k.input)) {
          if (!declared.some(p => sqlEquals(p, m.key))) d.push(['PROOF_INPUT_CONTRACT_MISMATCH', `${k.name}: member not declared by the input contract: ${m.key}`]);
        }
      }
    }
  }

  const casesText = '[' + cases.map(caseText).join(',') + ']';
  const first = cases[0];
  const sample = first && first.inputType === JSON_TYPE.object
    ? forJson([['sampleInput', embed(first.input)], ['expectPath', first.path],
      ['expectEquals', first.expectedType === JSON_TYPE.null ? 'null' : first.expected]])
    : null;
  return forJson([
    ['contractId', 'capability-proof.v1'],
    ['status', d.length ? 'REFUSED' : 'COMPOSED'],
    ['capabilityId', cap],
    ['proof', {cases: JSON.parse(casesText)}],
    ['sample', sample],
    ['digest', sha256(casesText)],
    ['diagnostics', diagnosticsOf('proof', d)],
  ]);
}
