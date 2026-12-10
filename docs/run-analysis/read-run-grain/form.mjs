// The API catalogue's New command form for read-run-grain (Declare the steps), as follow-agent-conversations declares its read:
// prepare the identity read, the declared sql-database-reader through the generic capability invocation, and answer. The answer is
// the grain's answer (run-analysis/contracts/grain-answer.schema.json) as an api-response.v1 of application/json.
//
// The command's data is Run analysis's own: grains.json's columns and SQL, its time field and its digests' runs, and look.json's
// zones, written into the statement whole. Revising them is a republish of this command.
//   node form.mjs > form.json            the form, as the page's New command form takes it
//   node form.mjs --sql > statement.sql  the statement with its data, unpacked, for a LocalDB check
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const data = join(here, '../../../live-circuit/circuit/run-analysis/data');
const grains = JSON.parse(readFileSync(join(data, 'grains.json'), 'utf8'));
const look = JSON.parse(readFileSync(join(data, 'look.json'), 'utf8'));

// What the statement reads of the data: each grain's columns (id, kind, expression), the SQL it reads FROM (its select from the FROM
// line on), its unique key, the column its ids are searched in, the condition for the person's own, its time fields, the expressions its
// words are searched in, the objects a need makes and the fields a need makes; and each zone's name on the database's clock.
const fromOf = (select) => {
  const at = select.findIndex((line) => /^FROM\b/.test(line.trim()));
  if (at < 0) throw Error('a grain names no FROM');
  return select.slice(at).join('\n');
};
const DATA = {
  timeField: grains.timeField,
  digestRuns: grains.digestRuns,
  zones: Object.fromEntries(Object.entries(look.zones).map(([id, z]) => [id, z.sql])),
  grains: Object.fromEntries(grains.order.map((id) => {
    const g = grains.grains[id];
    return [id, {
      columns: g.columns.map((c) => ({ id: c.id, kind: c.kind, sql: c.sql })),
      from: fromOf(g.sql.select),
      unique: g.sql.unique ?? [g.sql.key],
      idColumn: g.sql.idColumn,
      ...(g.sql.mine ? { mine: g.sql.mine } : {}),
      ...(g.sql.times ? { times: g.sql.times } : {}),
      text: g.sql.text,
      ...(g.sql.reads ? { reads: g.sql.reads } : {}),
      ...(g.sql.needs ? { needs: g.sql.needs } : {}),
    }];
  })),
};
if (Object.values(DATA.zones).some((z) => !z)) throw Error('a zone names no database time zone');

const source = readFileSync(join(here, 'read-run-grain.sql'), 'utf8').replace(/\r\n/g, '\n');
if (source.split('@@DATA@@').length !== 2) throw Error('the statement must name its data once');
const SQL = source.replace('@@DATA@@', JSON.stringify(DATA).replace(/'/g, "''"));
if (process.argv.includes('--sql')) { process.stdout.write(SQL); process.exit(0); }

// Declared without its comments and its spare white space: outside its literals (the even pieces between single quotes) each run of
// white space becomes one space, and none is kept beside punctuation. No line of it starts a comment inside a literal.
const compact = SQL.split('\n').filter((line) => !line.trimStart().startsWith('--')).join('\n')
  .split("'").map((piece, i) => (i % 2 ? piece : piece.replace(/\s+/g, ' ').replace(/ ?([,()=;<>+*/]) ?/g, '$1'))).join("'").trim();
// Only the fixed statement is compressed. SQL Server decodes its UTF-16LE bytes, and the caller, grain and query are bound together as
// one separate parameter: no request value is written into executable SQL.
const packed = gzipSync(Buffer.from(compact, 'utf16le'), { level: 9 }).toString('base64');
const statement = `DECLARE @z varchar(max)='${packed}';DECLARE @s nvarchar(max)=CONVERT(nvarchar(max),DECOMPRESS(CAST('' AS xml).value('xs:base64Binary(sql:variable("@z"))','varbinary(max)')));EXEC sys.sp_executesql @s,N'@input nvarchar(max)',@input=@input;`;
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
    statement: lit(statement),
    resultColumn: lit('value'),
    input: obj({ principalId: ref('principalId'), grain: ref('grain'), query: ref('query') }),
  }),
});
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
const value = ref('result.value');
const page = (path) => ref(path, 'page');
const json = lit({ 'content-type': 'application/json; charset=utf-8' });
const refusal = (status, code, extra = {}) => obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(status), headers: json,
  body: obj({ error: obj({ code: lit(code), ...extra }) }) });
const answer = let_(
  when(eq(page('status'), lit('OK')),
    obj({ contractId: lit('api-response.v1'), disposition: lit('RESPONDED'), status: lit(200), headers: json, body: page('body') }),
    when(eq(page('status'), lit('INVALID')),
      refusal(400, 'RUN_GRAIN_QUERY_INVALID'),
      when(eq(page('status'), lit('UNHELD')),
        refusal(404, 'RUN_GRAIN_NOT_HELD', { need: page('need') }),
        when(eq(page('status'), lit('FAILED')),
          refusal(422, 'RUN_GRAIN_QUERY_FAILED', { number: page('number'), message: page('message') }),
          obj({ code: lit('RUN_GRAINS_UNAVAILABLE'), message: lit('RUN_GRAINS_UNAVAILABLE') }))))),
  { page: when(isKind(value, 'string'), lookup({ op: 'try-parse-json', value, stripBom: true }, lit('value')), value) });

const ports = [
  { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: prepare } },
  { name: 'read', platform: 'generic-capability-invocation.v1', configuration: INVOKE },
  { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: answer } },
];
const form = {
  template: 'ports',
  id: 'read-run-grain',
  method: 'GET',
  path: '/run-grains/{grain}',
  callers: ['user'],
  meaning: 'List one page of a grain of the identity database, with its exact count and the statement it ran.',
  output: 'read-run-grain-result.v1',
  routeMeaning: 'One page of the grain the path names, for the query the query parameter carries.',
  telemetry: 'run-analysis.grain.read',
  routeInput: JSON.stringify({ principalId: '$caller.principalId', grain: '$path.grain', query: '$query.query' }),
  ports: JSON.stringify(ports),
};
process.stdout.write(JSON.stringify(form, null, 1) + '\n');
