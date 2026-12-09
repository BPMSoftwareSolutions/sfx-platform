// The API catalogue's New command form for follow-agent-conversations (Declare the steps), as the published agent reads write
// theirs (sfx-api tools/build-agent-catalog.py): prepare the identity read, the declared sql-database-reader through the
// generic capability invocation, and answer. The answer is the event stream itself: an api-response.v1 of text/event-stream,
// which the API host writes as it stands (sfx-api-ingress compose-response: "a text body as it is").
//   node form.mjs > form.json
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
// The statement is declared without its comments and its spare white space: a publication carries every command's whole
// document, and staging's API host stops answering a publication past about 400 KB (2026-12-09). Outside its literals (the
// even pieces between single quotes) each run of white space becomes one space, and none is kept beside punctuation. No
// line of it starts a comment inside a literal, so it reads the same.
const SQL = readFileSync(join(here, 'follow-agent-conversations.sql'), 'utf8').replace(/\r\n/g, '\n')
  .split('\n').filter((line) => !line.trimStart().startsWith('--')).join('\n')
  .split("'").map((piece, i) => i % 2 ? piece : piece.replace(/\s+/g, ' ').replace(/ ?([,()=;<>+*/]) ?/g, '$1')).join("'").trim();
const NAMESPACE = 'sidefx:capabilities';

const lit = (value) => ({ op: 'literal', value });
const ref = (path = '', from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const obj = (fields) => ({ op: 'object', fields });
const eq = (left, right) => ({ op: 'structural-equals', left, right });
const when = (test, yes, no) => ({ op: 'if', when: test, then: yes, else: no });
const kind = (value) => ({ op: 'type', value });
const isKind = (value, name) => eq(kind(value), lit(name));
const lookup = (value, path) => ({ op: 'lookup', value, path });
const let_ = (value, bindings) => ({ op: 'let', bindings, value });

const prepare = obj({
  executionTarget: lit('sql-database-reader'), executionNamespace: lit(NAMESPACE), executionScenario: lit('sql-database-reader'), inputType: lit('json'),
  dispatchRequest: obj({
    dataSource: lit('sfx-identity-database'),
    statement: lit(SQL),
    resultColumn: lit('value'),
    input: obj({ principalId: ref('principalId'), conversationId: ref('conversationId'), after: ref('after') }),
  }),
});
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
const value = ref('result.value');
const page = (path) => ref(path, 'page');
const json = lit({ 'content-type': 'application/json; charset=utf-8' });
const answer = let_(
  when(eq(page('status'), lit('OK')),
    obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(200), headers: lit({ 'content-type': 'text/event-stream; charset=utf-8' }), body: page('body') }),
    when(eq(page('status'), lit('INVALID')),
      obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(400), headers: json, body: lit({ error: { code: 'AGENT_CONVERSATION_STREAM_INVALID' } }) }),
      obj({ code: lit('AGENT_CONVERSATIONS_UNAVAILABLE'), message: lit('AGENT_CONVERSATIONS_UNAVAILABLE') }))),
  { page: when(isKind(value, 'string'), lookup({ op: 'try-parse-json', value, stripBom: true }, lit('value')), value) });

const ports = [
  { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: prepare } },
  { name: 'read', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
  { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } },
];
const form = {
  template: 'ports',
  id: 'follow-agent-conversations',
  method: 'GET',
  path: '/conversation-events',
  callers: ['user'],
  meaning: "Follow the caller's coding agent conversations live: every occurrence of the open conversation and each change to the others, as the caller's own agent commands kept them in the identity database, after the stream's cursor.",
  output: 'follow-agent-conversations-result.v1',
  routeMeaning: "The caller's coding agent conversations as server-sent events: a turn of the open conversation (?conversation=<id>) with each of its lines, each conversation an occurrence changed, then live with the ID the stream resumes after (?after=<id>). The stream names its reconnection time and closes; a client follows it again after the last ID, as server-sent events do. An unreadable request answers 400 AGENT_CONVERSATION_STREAM_INVALID.",
  telemetry: 'agent.conversations.follow',
  routeInput: JSON.stringify({ principalId: '$caller.principalId', conversationId: '$query.conversation', after: '$query.after' }),
  ports: JSON.stringify(ports),
};
process.stdout.write(JSON.stringify(form, null, 1) + '\n');
