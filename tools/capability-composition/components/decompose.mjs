// Decomposition: analysis.capability_composition_decompose (procedures/06-decompose.sql).
// capability-decompose-request.v1 {capabilityId, includeSource?} → capability-composition.v1: the capability's newest
// retained DSL compiled and projected onto the altitudes (feature, contracts, mechanic by reference), the scenario
// and binding checked against the invariant scaffold, and lineage: the committed capability-from-dsl change that
// declared this DSL and the installed procedure's definition digest. The output is a request assemble accepts.
import {capabilityIdOf} from './feature.mjs';
import {SCAFFOLD_ID, scaffoldPorts} from './scaffold-ports.mjs';
import {
  DEFAULT_CI, ciIndexOf, compilerText, embed, fitColumn, forJson, forJsonText, isRequestObject, jsonQuery, jsonValue,
  openJson, requestText, sha256, single, sqlEquals, toInt, truncate,
} from './sql-json.mjs';

const differs = (a, b) => !sqlEquals(a, b, DEFAULT_CI);
const RUN_SUFFIX = ' @input=@input,@estate_model_pk=@estate_model_pk;';
/** The statement the scaffold's compute port runs, with real line breaks as the compiled document holds them. */
export const runStatement = procedureName =>
  'SET ARITHABORT ON;\nDECLARE @estate_model_pk bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\nEXEC '
  + procedureName + RUN_SUFFIX;

function expectedScaffold(cap) {
  const ports = scaffoldPorts(null);
  const op = (suffix, n) => fitColumn(cap + suffix, 400, n);
  return [
    {o: 0, op: op('.vault', 'op'), port: op('-vault', 'port'), platformId: ports[0].platformId, config: ports[0].config},
    {o: 1, op: op('.credential', 'op'), port: op('-credential', 'port'), platformId: ports[1].platformId, config: ports[1].config},
    {o: 2, op: op('.open', 'op'), port: op('-open', 'port'), platformId: ports[2].platformId, config: ports[2].config},
    {o: 3, op: op('.compute', 'op'), port: op('-port', 'port'), platformId: ports[3].platformId, config: null},
  ];
}

/**
 * The decomposition with the texts clone maps: {outcome, featureText, contractsText}.
 * @param ports {estate: {currentModel, retainedDsl(capabilityId), objectDefinition(name), declaration(capabilityId,
 *   dslDigest, documentDigest)}, compiler, estateModel?}
 */
export async function decompose(input, {estate, compiler, estateModel = null}) {
  const text = requestText(input);
  const model = estateModel ?? await estate.currentModel();
  const d = [], dev = [];
  const ok = isRequestObject(text);
  if (!ok) d.push(['source', 'DECOMPOSE_REQUEST_INVALID', 'the request is not a JSON object']);
  const cap = ok ? capabilityIdOf(text) : null;
  const include = ok && sqlEquals(jsonValue(text, '$.includeSource'), 'true', DEFAULT_CI);
  if (ok && cap === null) d.push(['source', 'DECOMPOSE_CAPABILITY_ID_REQUIRED', 'capabilityId is required']);

  const retained = cap === null ? null : await estate.retainedDsl(cap);
  const dsl = retained?.dsl ?? null;
  if (cap !== null && dsl === null) d.push(['source', 'DECOMPOSE_SOURCE_DSL_NOT_RETAINED', 'no retained DSL source for ' + cap]);

  let cstatus = null, cdoc = null, doc = null;
  if (dsl !== null) {
    try {
      const cres = compilerText(await compiler.compile(dsl.replaceAll('\r\n', '\n'), model));
      cstatus = truncate(jsonValue(cres, '$.status'), 40);
      cdoc = truncate(jsonValue(cres, '$.documentDigest'), 80);
      doc = jsonQuery(cres, '$.document');
    } catch (error) {
      cstatus = 'REFUSED';
      d.push(['source', 'DECOMPOSE_SOURCE_NOT_COMPILED', String(error?.message ?? error).slice(0, 2000)]);
    }
    if (cstatus !== null && differs(cstatus, 'COMPILED') && d.length === 0) {
      d.push(['source', 'DECOMPOSE_SOURCE_NOT_COMPILED', 'the retained DSL compiles ' + cstatus]);
    }
  }

  let sc = null, inId = null, outId = null, pname = null, object = null, contracts = [];
  if (doc !== null) {
    if (openJson(doc, '$.scenarios').length !== 1) dev.push(['scenario', 'the scaffold has exactly one scenario']);
    sc = jsonQuery(doc, '$.scenarios[0]');
    inId = truncate(jsonValue(sc, '$.inputContract'), 400);
    outId = truncate(jsonValue(sc, '$.outcomeContract'), 400);
    if (differs(jsonValue(sc, '$.scenarioId') ?? '', cap) || differs(jsonValue(sc, '$.root') ?? '', 'true') || differs(jsonValue(sc, '$.terminal') ?? '', 'true')) {
      dev.push(['scenario', 'the scenario is named after the capability, root and terminal']);
    }
    const expected = expectedScaffold(cap);
    const operations = openJson(sc, '$.operations').map(r => ({n: toInt(r.key), value: r.value}));
    const operationOff = e => {
      const found = operations.filter(r => r.n === e.o).map(r => r.value);
      return (found.length ? found : [null]).some(v => differs(jsonValue(v, '$.operationId') ?? '', e.op)
        || differs(jsonValue(v, '$.portId') ?? '', e.port) || differs(jsonValue(v, '$.kind') ?? '', 'invoke-port'));
    };
    if (operations.length !== 4 || expected.some(operationOff)) {
      dev.push(['scenario', 'the scenario runs .vault, .credential, .open and .compute in that order, each invoke-port on <id>-vault, -credential, -open and -port']);
    }
    const bindings = openJson(sc, '$.portBindings');
    const bindingOff = e => {
      const found = bindings.filter(b => sqlEquals(jsonValue(b.value, '$.portId'), e.port)).map(b => b.value);
      return (found.length ? found : [null]).some(v => differs(jsonValue(v, '$.platformCapabilityId') ?? '', e.platformId)
        || (e.config !== null && differs(jsonQuery(v, '$.configuration') ?? '', e.config)));
    };
    if (bindings.length !== 4 || expected.some(bindingOff)) {
      dev.push(['binding', 'the vault, credential and open ports bind the scaffold platforms with the scaffold configuration, and the compute port binds sfx-estate-run-statement-port.v1']);
    }
    const compute = bindings.filter(b => sqlEquals(jsonValue(b.value, '$.portId'), cap + '-port')).map(b => b.value);
    const stmt = compute.length ? jsonValue(compute.at(-1), '$.configuration.statement') : null;
    const e1 = ciIndexOf(stmt ?? '', 'EXEC '), e2 = ciIndexOf(stmt ?? '', RUN_SUFFIX);
    if (e1 >= 0 && e2 > e1) pname = truncate(stmt.slice(e1 + 5, e2), 400);
    const resultColumn = single(compute, 'resultColumn');
    if (pname === null || differs(stmt, runStatement(pname)) || differs(jsonValue(resultColumn, '$.configuration.resultColumn') ?? '', 'value')) {
      dev.push(['binding', 'the compute port runs the scaffold statement that executes one analysis procedure and reads its value column']);
    }
    if (pname !== null) {
      object = await estate.objectDefinition(pname);
      if (!object.exists) d.push(['mechanic', 'DECOMPOSE_MECHANIC_NOT_INSTALLED', `the binding executes ${pname}, which is not installed`]);
    }
    contracts = openJson(doc, '$.contracts');
    const declared = id => contracts.some(c => sqlEquals(jsonValue(c.value, '$.id'), id));
    if (!declared(inId) || !declared(outId)) d.push(['contracts', 'DECOMPOSE_ROOT_CONTRACT_UNDECLARED', 'the document declares its root input and outcome contracts']);
  }

  const declaration = cap !== null && cdoc !== null ? await estate.declaration(cap, retained?.dslDigest ?? null, cdoc) : null;
  const definitionDigest = object?.exists && object.definition !== null ? sha256(object.definition) : null;
  const schemaOf = id => {
    const found = contracts.find(c => sqlEquals(jsonValue(c.value, '$.id'), id));
    return found ? jsonQuery(found.value, '$.schema') : null;
  };
  const featureText = doc === null ? null : forJsonText([
    ['intent', jsonValue(doc, '$.meaning.intent')], ['outcome', jsonValue(doc, '$.meaning.outcome')],
    ['inquiries', {json: jsonQuery(doc, '$.inquiries')}],
    ['given', jsonValue(sc, '$.given')], ['when', jsonValue(sc, '$.when')], ['then', jsonValue(sc, '$.then')],
  ]);
  const contractsText = doc === null ? null : forJsonText([
    ['input', {json: forJsonText([['contractId', inId], ['schema', {json: schemaOf(inId)}]])}],
    ['output', {json: forJsonText([['contractId', outId], ['schema', {json: schemaOf(outId)}]])}],
    ['variants', {json: jsonQuery(sc, '$.variants')}],
  ]);
  const outcome = forJson([
    ['contractId', 'capability-composition.v1'],
    ['status', d.length ? 'REFUSED' : 'DECOMPOSED'],
    ['capabilityId', cap],
    ['feature', embed(featureText)],
    ['contracts', embed(contractsText)],
    ['mechanic', forJson([['procedureName', pname], ['from', forJson([['procedureName', pname], ['renames', []]])],
      ['installedDefinition', include && pname !== null ? object?.definition ?? null : null]])],
    ['proof', {cases: []}],
    ['source', forJson([['dslDigest', truncate(retained?.dslDigest ?? null, 80)], ['sourceKind', truncate(retained?.sourceKind ?? null, 100)],
      ['recordedDate', truncate(retained?.recordedDate ?? null, 40)], ['documentDigest', cdoc],
      ['declaredFromRetainedDsl', declaration !== null], ['declaration', declaration],
      ['procedureName', pname], ['definitionDigest', definitionDigest], ['dsl', include ? dsl : null]])],
    ['scaffold', forJson([['id', SCAFFOLD_ID], ['conformant', doc !== null && dev.length === 0],
      ['deviations', dev.map(([altitude, deviation]) => ({altitude, deviation}))]])],
    ['diagnostics', d.map(([altitude, code, message]) => forJson([['altitude', altitude], ['code', code], ['message', message]]))],
  ]);
  return {outcome, featureText, contractsText};
}

export async function decomposeCapability(input, ports) {
  return (await decompose(input, ports)).outcome;
}
