// Draft: analysis.capability_composition_draft (procedures/09-draft.sql).
// capability-composition-draft-request.v1 {ownerPrincipalId, candidate (capability-candidate.v1), preflight (the
// engineering-revision preflight receipt of candidate.procedure.source, or the declared-change receipt carrying it)}
// → capability-composition-draft.v1: RECORDABLE or REFUSED, the capability-draft.v1 document plan-capability-flight
// builds from, and the retention members that record it as the owner's capability-draft.
import {
  DEFAULT_CI, JSON_TYPE, embed, forJson, isJson, isRequestObject, jsonQuery, jsonValue, openJson, requestText, sha256,
  single, sqlEquals, truncate,
} from './sql-json.mjs';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const differs = (a, b) => !sqlEquals(a, b, DEFAULT_CI);

/** The engineering-change receipt itself, unwrapped from a declared-change receipt when it carries one. */
export function preflightReceipt(pf) {
  const contractId = jsonValue(pf, '$.contractId');
  const carried = contractId === null ? null : jsonValue(pf, '$.result[0][0].value');
  return contractId !== null && differs(contractId, 'engineering-change-receipt.v1') && isJson(carried) ? carried : pf;
}

/**
 * @param input the draft request (object or JSON text)
 * @param ports {estate: {currentModel, contentRetained(sha256Digest), capabilityInModel(capabilityId, estateModel)},
 *   estateModel?, newId?: () => string, now?: () => string}
 */
export async function composeDraft(input, {estate, estateModel = null,
  newId = () => crypto.randomUUID(), now = () => new Date().toISOString()}) {
  const text = requestText(input);
  const model = estateModel ?? await estate.currentModel();
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['DRAFT_REQUEST_INVALID', 'the request is not a JSON object']);
  const owner = ok ? truncate(jsonValue(text, '$.ownerPrincipalId')?.toLowerCase() ?? null, 36) : null;
  if (ok && (owner === null || !GUID.test(owner))) d.push(['DRAFT_OWNER_REQUIRED', 'ownerPrincipalId is a principal UUID']);
  const c = ok ? jsonQuery(text, '$.candidate') : null;
  if (ok && (c === null || differs(jsonValue(c, '$.contractId') ?? '', 'capability-candidate.v1'))) {
    d.push(['DRAFT_CANDIDATE_REQUIRED', 'candidate is a capability-candidate.v1 document']);
  } else if (ok && differs(jsonValue(c, '$.status') ?? '', 'COMPOSED')) {
    d.push(['DRAFT_CANDIDATE_NOT_COMPOSED', 'the candidate status is ' + (jsonValue(c, '$.status') ?? '(none)')]);
  }

  const cap = truncate(jsonValue(c, '$.capabilityId'), 400);
  const pname = truncate(jsonValue(c, '$.procedure.name'), 400);
  const psrc = truncate(jsonValue(c, '$.procedure.sourceDigest'), 80);
  const stringMember = (path, key) => single(openJson(c ?? '{}', path).filter(r => sqlEquals(r.key, key) && r.type === JSON_TYPE.string), key)?.value ?? null;
  const dsl = stringMember('$', 'dsl');
  const src = stringMember('$.procedure', 'source');
  // The candidate must still be what it claims: its DSL and procedure source hash to the digests it carries.
  if (c !== null && (dsl === null || differs(jsonValue(c, '$.dslDigest') ?? '', sha256(dsl)))) {
    d.push(['DRAFT_DSL_DIGEST_MISMATCH', 'the candidate DSL does not hash to its dslDigest']);
  }
  if (c !== null && (src === null || differs(psrc ?? '', sha256(src)))) {
    d.push(['DRAFT_PROCEDURE_DIGEST_MISMATCH', 'the candidate procedure source does not hash to its sourceDigest']);
  }
  if (psrc !== null && !await estate.contentRetained(psrc)) {
    d.push(['DRAFT_PROCEDURE_SOURCE_NOT_RETAINED', 'retain the procedure source as an engineering-revision artifact first: ' + psrc]);
  }

  const pf = preflightReceipt(ok ? jsonQuery(text, '$.preflight') : null);
  const disposition = truncate(jsonValue(pf, '$.disposition'), 80);
  const ledger = openJson(pf ?? '{}', '$.ledger.objects');
  const after = truncate(jsonValue(ledger.find(o => sqlEquals(jsonValue(o.value, '$.objectName'), pname, DEFAULT_CI))?.value ?? null, '$.afterDigest'), 80);
  if (ok && c !== null && (differs(disposition ?? '', 'APPLIED_AND_ROLLED_BACK') || differs(jsonValue(pf, '$.sourceDigest') ?? '', psrc ?? '(none)')
      || differs(jsonValue(pf, '$.mode') ?? '', 'preflight') || after === null || ledger.length !== 1)) {
    d.push(['DRAFT_PREFLIGHT_NOT_PROVEN', `the preflight receipt must be APPLIED_AND_ROLLED_BACK for ${psrc ?? '(no source)'}`
      + ` with one ledger object ${pname ?? '(no procedure)'} and its after digest; it is ${disposition ?? '(none)'}`]);
  }

  const ready = d.length === 0;
  const draftId = newId().toLowerCase();
  const at = now();
  const exists = cap === null ? false : await estate.capabilityInModel(cap, model);
  const draft = c === null ? null : forJson([
    ['contractId', 'capability-draft.v1'], ['draftId', draftId], ['ownerPrincipalId', owner], ['capabilityId', cap],
    ['capabilityExists', exists], ['ready', ready], ['dsl', dsl], ['dslDigest', jsonValue(c, '$.dslDigest')],
    ['compile', embed(jsonQuery(c, '$.compile'))],
    ['procedure', forJson([['name', pname], ['sourceDigest', psrc], ['preflightDisposition', disposition], ['installedDigestAfterPreflight', after]])],
    ['proof', forJson([['sampleInput', embed(jsonQuery(c, '$.proof.sampleInput'))], ['expectPath', jsonValue(c, '$.proof.expectPath')],
      ['expectEquals', jsonValue(c, '$.proof.expectEquals')]])],
    ['notes', `Composed by capability-composition without inference (${jsonValue(c, '$.procedure.origin') ?? 'source'} mechanic, ${jsonValue(c, '$.scaffold') ?? ''}).`],
    ['diagnostics', d.map(([code, message]) => forJson([['code', code], ['message', message]]))],
    ['modelProvider', 'none: deterministic composition'],
    ['composition', forJson([['altitudes', embed(jsonQuery(c, '$.altitudes'))], ['cases', embed(jsonQuery(c, '$.proof.cases'))],
      ['clone', embed(jsonQuery(c, '$.clone'))]])],
    ['startedAt', at], ['recordedAt', at],
  ]);
  return forJson([
    ['contractId', 'capability-composition-draft.v1'],
    ['status', ready ? 'RECORDABLE' : 'REFUSED'],
    ['capabilityId', cap], ['draftId', draftId], ['ready', ready], ['draft', draft],
    ['retention', forJson([['ownerPrincipalId', owner], ['scope', 'principal'], ['artifactKind', 'capability-draft'],
      ['name', (cap ?? 'capability') + '-draft.json'], ['mediaType', 'application/json'], ['collectionId', draftId],
      ['collectionKey', '01-draft'], ['capabilityId', 'compose-capability-draft']])],
    ['diagnostics', d.map(([code, message]) => forJson([['altitude', 'draft'], ['code', code], ['message', message]]))],
    ['next', ready ? 'retain draft as the text of an artifact-change with these retention members, then plan-capability-flight with its artifact id'
      : 'correct the named problem and record again'],
  ]);
}
