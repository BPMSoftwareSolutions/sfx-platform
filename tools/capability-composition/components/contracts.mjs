// Contract altitude: analysis.capability_composition_contracts (procedures/02-contracts.sql).
// capability-contracts-request.v1 {capabilityId, contracts:{input:{contractId?, schema}, output:{contractId?, schema},
// variants?:[{variantId, classification}]}} → capability-contracts.v1: both contracts, the outcome variants and the
// discriminator property that identifies them, the DSL contract lines and their digest, COMPOSED or REFUSED.
import {
  DEFAULT_CI, JSON_TYPE, allDistinct, diagnosticsOf, embed, fitColumn, forJson, isJson, isRequestObject, jsonQuery,
  jsonValue, nullIfEmpty, openJson, requestText, sha256, sqlEquals, toInt, truncate, uniqueBy,
} from './sql-json.mjs';
import {capabilityIdOf} from './feature.mjs';

/** Lowercase letters, digits, dots and hyphens, ending .v<n>, not sda-. */
export function validContractId(id) {
  if (id === null) return false;
  if (/[^.a-z0-9-]/.test(id) || !/^[a-z0-9][\s\S]*\.v[0-9]/.test(id) || id.slice(0, 4).toLowerCase() === 'sda-' || !/[0-9]$/.test(id)) return false;
  // SUBSTRING(id, LEN(id) - CHARINDEX('v.', REVERSE(id)) + 2, 400): the version after the last ".v".
  const p = [...id].reverse().join('').toLowerCase().indexOf('v.') + 1;
  const version = p === 0 ? '' : id.slice(id.length - p + 1, id.length - p + 401);
  return !/[^0-9]/.test(version);
}

function objectSchema(schema) {
  return schema !== null && isJson(schema) && schema[0] === '{' && sqlEquals(jsonValue(schema, '$.type') ?? '', 'object', DEFAULT_CI);
}

function closed(schema) {
  return sqlEquals(jsonValue(schema, '$.additionalProperties') ?? '', 'false', DEFAULT_CI);
}

// The outcome property whose const or enum holds every variant id: required properties first, then by name.
function discriminatorOf(outSchema, variants) {
  const required = openJson(outSchema, '$.required').map(r => r.value);
  const isRequired = key => required.some(r => sqlEquals(r, key));
  const covers = p => variants.every(v => v.id === null
    || sqlEquals(jsonValue(p.value, '$.const') ?? '', v.id)
    || openJson(p.value, '$.enum').some(e => e.type === JSON_TYPE.string && sqlEquals(e.value, v.id)));
  const candidates = openJson(outSchema, '$.properties').filter(p => p.type === JSON_TYPE.object && covers(p));
  candidates.sort((a, b) => (isRequired(a.key) ? 0 : 1) - (isRequired(b.key) ? 0 : 1) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return {discriminator: candidates[0]?.key ?? null, isRequired};
}

export function composeContracts(input) {
  const text = requestText(input);
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['CONTRACTS_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  if (ok && cap === null) d.push(['CONTRACTS_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);
  const c = ok ? jsonQuery(text, '$.contracts') : null;
  if (ok && c === null) d.push(['CONTRACTS_REQUIRED', 'contracts is required as an object']);

  const inId = truncate(nullIfEmpty(jsonValue(c, '$.input.contractId')) ?? (cap === null ? null : cap + '-request.v1'), 400);
  const outId = truncate(nullIfEmpty(jsonValue(c, '$.output.contractId')) ?? (cap === null ? null : cap + '.v1'), 400);
  // Raw CR, LF and TAB are insignificant whitespace in JSON text; removing them gives a one-line schema.
  const oneLine = s => (s === null ? null : s.replace(/[\r\n\t]/g, ''));
  const inSchema = oneLine(jsonQuery(c, '$.input.schema'));
  const outSchema = oneLine(jsonQuery(c, '$.output.schema'));
  if (c !== null) {
    for (const id of [inId, outId]) {
      if (!validContractId(id)) {
        d.push(['CONTRACTS_ID_INVALID', id === null ? null : `contract id ${id} is lowercase letters, digits, dots and hyphens ending .v<n>, not sda-`]);
      }
    }
    if (sqlEquals(inId, outId, DEFAULT_CI)) d.push(['CONTRACTS_ID_NOT_DISTINCT', 'the input and outcome contracts need different ids']);
    if (!objectSchema(inSchema)) d.push(['CONTRACTS_INPUT_SCHEMA_INVALID', 'input.schema is a JSON schema object of type object']);
    else if (!closed(inSchema)) d.push(['CONTRACTS_INPUT_NOT_CLOSED', 'input.schema declares additionalProperties false, so admission refuses undeclared members']);
    if (!objectSchema(outSchema)) d.push(['CONTRACTS_OUTPUT_SCHEMA_INVALID', 'output.schema is a JSON schema object of type object']);
  }

  const variants = uniqueBy(openJson(c ?? '{}', '$.variants').map(r => ({
    n: toInt(r.key),
    id: fitColumn(jsonValue(r.value, '$.variantId'), 200, 'variant_id'),
    classification: fitColumn(jsonValue(r.value, '$.classification'), 20, 'classification'),
  })), 'n', '@v');
  let discriminator = null;
  if (variants.length) {
    const success = v => sqlEquals(v.classification, 'success', DEFAULT_CI);
    if (variants.some(v => v.id === null || /[^A-Za-z0-9_-]/.test(v.id) || !/^[A-Za-z0-9]/.test(v.id)
        || !(success(v) || sqlEquals(v.classification ?? '', 'failure', DEFAULT_CI)))) {
      d.push(['CONTRACTS_VARIANT_INVALID', 'each variant is {variantId: letters, digits, _ or -, classification: success or failure}']);
    }
    if (!allDistinct(variants.map(v => v.id))) d.push(['CONTRACTS_VARIANT_NOT_DISTINCT', 'variant ids must be distinct']);
    if (!variants.some(success)) d.push(['CONTRACTS_VARIANT_SUCCESS_MISSING', 'at least one variant is classified success']);
    let isRequired = () => false;
    if (isJson(outSchema)) ({discriminator, isRequired} = discriminatorOf(outSchema, variants));
    if (discriminator === null) d.push(['CONTRACTS_VARIANT_DISCRIMINATOR_MISSING', 'no outcome schema property declares every variant id in its enum or const']);
    else if (!isRequired(discriminator)) d.push(['CONTRACTS_VARIANT_DISCRIMINATOR_OPTIONAL', 'the outcome schema must require its discriminator ' + discriminator]);
  }
  const named = variants.filter(v => v.id !== null && v.classification !== null);
  const variantsLine = named.length ? 'variants: ' + named.map(v => v.id + ':' + v.classification).join(', ') : null;

  let lines = null, digest = null;
  if (d.length === 0) {
    lines = `input contract ${inId} ${inSchema}\noutput contract ${outId} ${outSchema}`;
    digest = sha256(lines + (variantsLine === null ? '' : '\n' + variantsLine));
  }
  return forJson([
    ['contractId', 'capability-contracts.v1'],
    ['status', d.length ? 'REFUSED' : 'COMPOSED'],
    ['capabilityId', cap],
    ['contracts', forJson([
      ['input', forJson([['contractId', inId], ['schema', isJson(inSchema) ? embed(inSchema) : null]])],
      ['output', forJson([['contractId', outId], ['schema', isJson(outSchema) ? embed(outSchema) : null]])],
      ['variants', variants.length ? variants.map(v => forJson([['variantId', v.id], ['classification', v.classification]])) : null],
      ['discriminator', discriminator],
      ['successVariant', variants.find(v => sqlEquals(v.classification, 'success', DEFAULT_CI))?.id ?? null],
    ])],
    ['dsl', forJson([['contracts', lines], ['variants', variantsLine]])],
    ['digest', digest],
    ['diagnostics', diagnosticsOf('contracts', d)],
  ]);
}

/** The raw text of the composed input contract, as JSON_QUERY(@rc, '$.contracts.input') hands it on. */
export function contractTextOf(contractsOutcome, which) {
  const part = contractsOutcome.contracts?.[which];
  return part === undefined ? null : JSON.stringify(part);
}
