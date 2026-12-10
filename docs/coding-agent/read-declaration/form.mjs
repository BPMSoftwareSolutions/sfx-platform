// The API catalogue's New command form for read-declaration (Declare the steps), as the Consumers view's Make opens it and
// the published agent reads write theirs: prepare the estate read, the declared sql-database-reader through the generic
// capability invocation, and answer. A line that pins an object opens onto its declaration at the pinned revision, read by
// that revision's digest (docs/request-coding-agent-backends-2026-12-08.md, 6).
//   node form.mjs > form.json
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
// The statement is declared without its comments and its spare white space. Outside its literals (the even pieces between
// single quotes) each run of white space becomes one space, and none is kept beside punctuation. No line of it starts a
// comment inside a literal, so it reads the same. The digest is bound as @input; no request value is put into the SQL.
const statement = readFileSync(join(here, 'read-declaration.sql'), 'utf8').replace(/\r\n/g, '\n')
  .split('\n').filter((line) => !line.trimStart().startsWith('--')).join('\n')
  .split("'").map((piece, i) => i % 2 ? piece : piece.replace(/\s+/g, ' ').replace(/ ?([,()=;<>+*/]) ?/g, '$1')).join("'").trim();
const NAMESPACE = 'sidefx:capabilities';

const lit = (value) => ({ op: 'literal', value });
const ref = (path = '', from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const obj = (fields) => ({ op: 'object', fields });
const eq = (left, right) => ({ op: 'structural-equals', left, right });
const when = (test, yes, no) => ({ op: 'if', when: test, then: yes, else: no });
const isKind = (value, name) => eq({ op: 'type', value }, lit(name));
const lookup = (value, path) => ({ op: 'lookup', value, path });
const let_ = (value, bindings) => ({ op: 'let', bindings, value });

const prepare = obj({
  executionTarget: lit('sql-database-reader'), executionNamespace: lit(NAMESPACE), executionScenario: lit('sql-database-reader'), inputType: lit('json'),
  dispatchRequest: obj({ dataSource: lit('sfx-estate-database'), statement: lit(statement), resultColumn: lit('value'), input: obj({ digest: ref('digest') }) }),
});
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
const value = ref('result.value');
const page = (path) => ref(path, 'page');
const json = lit({ 'content-type': 'application/json; charset=utf-8' });
const response = (status, body) => obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(status), headers: json, body });
const declaration = obj({
  contractId: lit('agent-declaration.v1'), kind: page('kind'), namespace: page('namespace'), id: page('id'), revision: page('revision'),
  revisions: page('revisions'), digest: page('digest'), follows: page('follows'), current: page('current'), bytes: page('bytes'),
  declaration: page('declaration'), text: page('text'),
});
const answer = let_(
  when(eq(page('status'), lit('OK')), response(200, declaration),
    when(eq(page('status'), lit('NOT_FOUND')), response(404, lit({ error: { code: 'DECLARATION_NOT_FOUND' } })),
      when(eq(page('status'), lit('INVALID')), response(400, lit({ error: { code: 'DECLARATION_DIGEST_INVALID' } })),
        obj({ code: lit('DECLARATION_UNAVAILABLE'), message: lit('DECLARATION_UNAVAILABLE') })))),
  { page: when(isKind(value, 'string'), lookup({ op: 'try-parse-json', value, stripBom: true }, lit('value')), value) });

const ports = [
  { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: prepare } },
  { name: 'read', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
  { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } },
];
const form = {
  template: 'ports',
  id: 'read-declaration',
  method: 'GET',
  path: '/declarations/{digest}',
  callers: ['user', 'machine'],
  meaning: 'Read one declaration by its digest: the generation of a declared object the estate keeps under that digest, with its revision, the revision before it, whether the current model selects it, and its document.',
  output: 'read-declaration-result.v1',
  routeMeaning: 'Opens a declaration by its digest, so a line that pinned one still opens onto what it showed after later edits.',
  telemetry: 'agent.declaration.read',
  routeInput: JSON.stringify({ digest: '$path.digest' }),
  ports: JSON.stringify(ports),
};
process.stdout.write(JSON.stringify(form, null, 1) + '\n');
