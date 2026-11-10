// Feature altitude: analysis.capability_composition_feature (procedures/01-feature.sql).
// capability-feature-request.v1 {capabilityId, feature:{intent, outcome, inquiries[3], given, when, then}}
// → capability-feature.v1: the normalized feature, its DSL header and scenario lines, their digest, COMPOSED or REFUSED.
import {
  DEFAULT_CI, JSON_TYPE, allDistinct, diagnosticsOf, forJson, isRequestObject, jsonQuery, jsonValue, nullIfEmpty,
  openJson, requestText, sha256, single, sqlEquals, sqlTrim, toInt, truncate, uniqueBy,
} from './sql-json.mjs';

const LINES = ['intent', 'outcome', 'given', 'when', 'then'];
// The procedure keeps the lines in a table keyed by name, so its line checks report them in name order.
const LINE_CHECK_ORDER = [...LINES].sort();

/** Lowercase letters, digits and single hyphens, starting with a letter, at most 80 characters, not sda-. */
export function validCapabilityId(cap) {
  return /^[a-z]/.test(cap) && !/[^a-z0-9-]/.test(cap) && !cap.endsWith('-') && !cap.includes('--')
    && cap.length <= 80 && cap.slice(0, 4).toLowerCase() !== 'sda-';
}

/** The request's capabilityId as the procedures read it: trimmed, empty as null, held in nvarchar(400). */
export function capabilityIdOf(text) {
  return truncate(nullIfEmpty(sqlTrim(jsonValue(text, '$.capabilityId'))), 400);
}

export function composeFeature(input) {
  const text = requestText(input);
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['FEATURE_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  const f = ok ? jsonQuery(text, '$.feature') : null;
  if (ok && cap === null) d.push(['FEATURE_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);
  if (cap !== null && !validCapabilityId(cap)) {
    d.push(['FEATURE_CAPABILITY_ID_INVALID',
      'capabilityId is lowercase letters, digits and single hyphens, starts with a letter, at most 80 characters, not sda-: ' + cap]);
  }
  if (ok && f === null) d.push(['FEATURE_REQUIRED', 'feature is required as an object']);

  const members = openJson(f ?? '{}');
  const line = name => {
    const row = single(members.filter(m => sqlEquals(m.key, name) && m.type === JSON_TYPE.string), 'feature.' + name);
    return row ? sqlTrim(row.value) : null;
  };
  const value = Object.fromEntries(LINES.map(k => [k, line(k)]));
  if (f !== null) {
    for (const k of LINE_CHECK_ORDER) if ((value[k] ?? '') === '') d.push(['FEATURE_LINE_REQUIRED', k + ' is required as a non-empty string']);
    for (const k of LINE_CHECK_ORDER) if (value[k] !== null && /[\n\r]/.test(value[k])) d.push(['FEATURE_LINE_NOT_SINGLE', k + ' must be one line']);
    for (const k of LINE_CHECK_ORDER) if (value[k] !== null && value[k].length > 2000) d.push(['FEATURE_LINE_TOO_LONG', k + ' exceeds 2000 characters']);
  }

  const q = uniqueBy(openJson(f ?? '{}', '$.inquiries').map(r => ({n: toInt(r.key), v: sqlTrim(r.value), t: r.type})), 'n', '@q');
  if (f !== null) {
    if (q.length !== 3 || q.some(r => r.t !== JSON_TYPE.string || (r.v ?? '') === '')) {
      d.push(['FEATURE_INQUIRIES_INVALID', 'inquiries holds exactly three non-empty strings, the questions a person asks that this capability answers']);
    }
    if (!allDistinct(q.map(r => r.v), DEFAULT_CI)) d.push(['FEATURE_INQUIRIES_NOT_DISTINCT', 'the three inquiries must be distinct']);
    if (q.some(r => r.v !== null && /[\n\r]/.test(r.v))) d.push(['FEATURE_LINE_NOT_SINGLE', 'each inquiry must be one line']);
  }
  const inquiries = q.filter(r => r.v !== null).map(r => r.v);

  let header = null, scenario = null, digest = null;
  if (d.length === 0) {
    header = `capability ${cap}\nintent: ${value.intent}\noutcome: ${value.outcome}` + inquiries.map(v => '\ninquiry: ' + v).join('');
    scenario = `given: ${value.given}\nwhen: ${value.when}\nthen: ${value.then}`;
    digest = sha256(header + '\n' + scenario);
  }
  return forJson([
    ['contractId', 'capability-feature.v1'],
    ['status', d.length ? 'REFUSED' : 'COMPOSED'],
    ['capabilityId', cap],
    ['feature', forJson([['intent', value.intent], ['outcome', value.outcome], ['inquiries', inquiries],
      ['given', value.given], ['when', value.when], ['then', value.then]])],
    ['dsl', forJson([['header', header], ['scenario', scenario]])],
    ['digest', digest],
    ['diagnostics', diagnosticsOf('feature', d)],
  ]);
}
