// Assembly: analysis.capability_composition_assemble (procedures/05-assemble.sql).
// capability-composition.v1 {capabilityId, feature, contracts, mechanic, proof} → capability-candidate.v1: each
// altitude composed by its own component, the invariant scaffold checked against the estate's declarations, the
// assembled DSL compiled, and diagnostics that name their altitude. Reads the estate through the port; writes nothing.
import {composeFeature, capabilityIdOf} from './feature.mjs';
import {composeContracts} from './contracts.mjs';
import {composeMechanic} from './mechanic.mjs';
import {composeProof} from './proof.mjs';
import {CAPABILITY_NAMESPACE, PLATFORM_NAMESPACE, SCAFFOLD_ID, bindingText, scaffoldPorts, scenarioText} from './scaffold-ports.mjs';
import {
  DEFAULT_CI, compilerText, embed, forJson, forJsonText, isRequestObject, jsonQuery, jsonValue, nullIfEmpty, openJson, queryOf,
  requestText, sha256, sqlEquals, truncate, valueOf,
} from './sql-json.mjs';

/**
 * @typedef {object} EstateReads
 * @property {() => Promise<number>} currentModel
 * @property {(namespaceId: string, capabilityId: string, estateModel: number) => Promise<boolean>} capabilityDeclared
 * @property {(capabilityId: string) => Promise<boolean>} capabilityIsTechnicalDebt
 * @property {(procedureName: string) => Promise<string|null>} procedureDefinition
 */
/**
 * @typedef {object} Compiler
 * @property {(source: string, estateModel: number) => Promise<string|object>} compile the compiler's value row as
 *   text: {status, documentDigest, document, diagnostics:[{code, line, message}]}; a throw is a failed compile.
 */

const member = (outcome, key) => openJson(outcome === null ? '{}' : JSON.stringify(outcome), '$.dsl').find(r => r.key === key)?.value ?? null;

/** Each altitude's request, built as the procedure builds it, so raw request text reaches each component unchanged. */
export function altitudeRequests(text, cap) {
  return {
    feature: forJsonText([['capabilityId', cap], ['feature', {json: jsonQuery(text, '$.feature')}]]),
    contracts: forJsonText([['capabilityId', cap], ['contracts', {json: jsonQuery(text, '$.contracts')}]]),
    mechanic: rc => forJsonText([['capabilityId', cap],
      ['outcome', {json: forJsonText([['contractId', valueOf(rc, '$.contracts.output.contractId') ?? cap + '.v1'],
        ['discriminator', valueOf(rc, '$.contracts.discriminator')], ['successVariant', valueOf(rc, '$.contracts.successVariant')]])}],
      ['mechanic', {json: jsonQuery(text, '$.mechanic') ?? '{}'}]]),
    proof: rc => forJsonText([['capabilityId', cap], ['inputContract', {json: queryOf(rc, '$.contracts.input')}],
      ['proof', {json: jsonQuery(text, '$.proof') ?? '{}'}]]),
  };
}

/**
 * @param input the capability-composition.v1 request (object or JSON text)
 * @param {{estate: EstateReads, compiler: Compiler, estateModel?: number, mechanicOptions?: object}} ports
 */
export async function assembleCandidate(input, {estate, compiler, estateModel = null, mechanicOptions = {}}) {
  const text = requestText(input);
  const model = estateModel ?? await estate.currentModel();
  const d = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['composition', 'COMPOSITION_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  if (ok && cap === null) d.push(['composition', 'COMPOSITION_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);

  let rf = null, rc = null, rm = null, rp = null;
  if (cap !== null) {
    const requests = altitudeRequests(text, cap);
    rf = composeFeature(requests.feature);
    rc = composeContracts(requests.contracts);
    // A cloned mechanic reads its installed definition here, so the mechanic composition itself stays pure.
    const fromName = truncate(nullIfEmpty(jsonValue(jsonQuery(text, '$.mechanic') ?? '{}', '$.from.procedureName')), 400);
    const definition = fromName === null ? null : await estate.procedureDefinition(fromName);
    rm = composeMechanic(requests.mechanic(rc), {estate: {procedureDefinition: () => definition}, ...mechanicOptions});
    rp = composeProof(requests.proof(rc));
    for (const doc of [rf, rc, rm, rp]) for (const x of doc.diagnostics) d.push([x.altitude, x.code, x.message ?? null]);
  }

  const procedureName = valueOf(rm, '$.mechanic.procedureName');
  const ports = scaffoldPorts(procedureName);
  const declared = await Promise.all(ports.map(p => estate.capabilityDeclared(PLATFORM_NAMESPACE, p.platformId, model)));
  ports.forEach((p, i) => { if (!declared[i]) d.push(['binding', 'BINDING_PLATFORM_UNDECLARED', `the scaffold binds ${p.platformId}, which the estate does not declare`]); });
  const debt = await Promise.all(ports.map(p => estate.capabilityIsTechnicalDebt(p.platformId)));
  ports.forEach((p, i) => { if (debt[i]) d.push(['binding', 'BINDING_TECHNICAL_DEBT', `the scaffold binds ${p.platformId}, which the estate marks as technical debt`]); });

  let scenario = null, binding = null, dsl = null, dslDigest = null, compiled = {status: null, documentDigest: null};
  if (d.length === 0) {
    const variants = valueOf(rc, '$.dsl.variants');
    scenario = scenarioText(cap, member(rf, 'scenario'), variants, ports);
    binding = bindingText(cap, ports);
    dsl = `${member(rf, 'header')}\n${member(rc, 'contracts')}\n${scenario}\n${binding}`;
    dslDigest = sha256(dsl);
    let cres = null;
    try {
      cres = compilerText(await compiler.compile(dsl, model));
      compiled = {status: truncate(jsonValue(cres, '$.status'), 40), documentDigest: truncate(jsonValue(cres, '$.documentDigest'), 80)};
      for (const x of openJson(cres ?? '{}', '$.diagnostics')) {
        const line = jsonValue(x.value, '$.line');
        d.push(['compile', jsonValue(x.value, '$.code') ?? 'DSL_DIAGNOSTIC', ((line === null ? '' : `line ${line}: `) + (jsonValue(x.value, '$.message') ?? '')).slice(0, 2000)]);
      }
    } catch (error) {
      compiled = {status: 'REFUSED', documentDigest: compiled.documentDigest};
      d.push(['compile', 'DSL_COMPILE_FAILED', String(error?.message ?? error).slice(0, 2000)]);
    }
    const isCompiled = sqlEquals(compiled.status, 'COMPILED', DEFAULT_CI);
    if (!isCompiled && !d.some(x => x[0] === 'compile')) d.push(['compile', 'DSL_NOT_COMPILED', compiled.status ?? '(no status)']);
    const compiledId = truncate(jsonValue(cres, '$.document.capabilityId'), 400);
    if (isCompiled && !sqlEquals(compiledId ?? '', cap, DEFAULT_CI)) {
      d.push(['compile', 'COMPILED_IDENTITY_MISMATCH', 'the compiled document declares ' + (compiledId ?? '(none)')]);
    }
  }

  const status = d.length ? 'REFUSED' : 'COMPOSED';
  const exists = cap === null ? false : await estate.capabilityDeclared(CAPABILITY_NAMESPACE, cap, model);
  const altitude = (name, s, digest) => forJson([['altitude', name], ['status', s], ['digest', digest]]);
  return forJson([
    ['contractId', 'capability-candidate.v1'],
    ['status', status],
    ['capabilityId', cap],
    ['capabilityExists', exists],
    ['altitudes', [
      altitude('feature', valueOf(rf, '$.status'), valueOf(rf, '$.digest')),
      altitude('contracts', valueOf(rc, '$.status'), valueOf(rc, '$.digest')),
      altitude('scenario', scenario === null ? null : 'COMPOSED', scenario === null ? null : sha256(scenario)),
      altitude('binding', binding === null ? null : 'COMPOSED', binding === null ? null : sha256(binding)),
      altitude('mechanic', valueOf(rm, '$.status'), valueOf(rm, '$.digest')),
      altitude('proof', valueOf(rp, '$.status'), valueOf(rp, '$.digest')),
      altitude('compile', compiled.status, compiled.documentDigest),
    ]],
    ['scaffold', SCAFFOLD_ID],
    ['dsl', dsl],
    ['dslDigest', dslDigest],
    ['compile', forJson([['status', compiled.status], ['documentDigest', compiled.documentDigest]])],
    ['procedure', forJson([['name', procedureName], ['origin', valueOf(rm, '$.mechanic.origin')],
      ['sourceDigest', valueOf(rm, '$.mechanic.sourceDigest')], ['source', rm?.mechanic?.source ?? null]])],
    ['proof', forJson([['sampleInput', embed(queryOf(rp, '$.sample.sampleInput'))], ['expectPath', valueOf(rp, '$.sample.expectPath')],
      ['expectEquals', valueOf(rp, '$.sample.expectEquals')], ['cases', embed(queryOf(rp, '$.proof.cases'))]])],
    ['contracts', forJson([['input', valueOf(rc, '$.contracts.input.contractId')], ['output', valueOf(rc, '$.contracts.output.contractId')],
      ['variants', embed(queryOf(rc, '$.contracts.variants'))], ['discriminator', valueOf(rc, '$.contracts.discriminator')]])],
    ['diagnostics', d.map(([altitudeName, code, message]) => forJson([['altitude', altitudeName], ['code', code], ['message', message]]))],
    ['next', status === 'COMPOSED'
      ? 'retain procedure.source as an engineering-revision artifact, preflight it, then record the capability draft with capability_composition_draft'
      : 'correct the altitude each diagnostic names and assemble again; composed altitudes keep their digests'],
  ]);
}
