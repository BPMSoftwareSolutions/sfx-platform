// Catalogue declaration data for a fixed, parameterized estate read.
const NAMESPACE = 'sidefx:capabilities';

const lit = (value) => ({ op: 'literal', value });
const ref = (path = '', from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const obj = (fields) => ({ op: 'object', fields });
const eq = (left, right) => ({ op: 'structural-equals', left, right });
const when = (test, yes, no) => ({ op: 'if', when: test, then: yes, else: no });
const isKind = (value, name) => eq({ op: 'type', value }, lit(name));
const lookup = (value, path) => ({ op: 'lookup', value, path });
const let_ = (value, bindings) => ({ op: 'let', bindings, value });

const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
const value = ref('result.value');
const page = (path) => ref(path, 'page');
const json = lit({ 'content-type': 'application/json; charset=utf-8' });
const response = (status, body) => obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(status), headers: json, body });

export function estateRead(statement, fields, success, errors, unavailable) {
  return databaseRead('sfx-estate-database', statement, fields, success, errors, unavailable);
}

export function databaseRead(dataSource, statement, fields, success, errors, unavailable) {
  const input = obj(Object.fromEntries(fields.map(key => [key, ref(key)])));
  const prepare = obj({
    executionTarget: lit('sql-database-reader'), executionNamespace: lit(NAMESPACE), executionScenario: lit('sql-database-reader'), inputType: lit('json'),
    dispatchRequest: obj({ dataSource: lit(dataSource), statement: lit(statement), resultColumn: lit('value'), input }),
  });
  let result = obj({ code: lit(unavailable), message: lit(unavailable) });
  for (const [status, http, code] of errors.slice().reverse()) {
    result = when(eq(page('status'), lit(status)), response(http, lit({ error: { code } })), result);
  }
  const body = obj(Object.fromEntries(Object.entries(success).map(([key, value]) =>
    [key, key === 'contractId' ? lit(value) : page(value)])));
  const answer = let_(when(eq(page('status'), lit('OK')), response(200, body), result),
    { page: when(isKind(value, 'string'), lookup({ op: 'try-parse-json', value, stripBom: true }, lit('value')), value) });
  return [
    { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: prepare } },
    { name: 'read', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
    { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } },
  ];
}
