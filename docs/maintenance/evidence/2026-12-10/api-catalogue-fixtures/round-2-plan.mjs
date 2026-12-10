// Round 2: the steps revisions that let a fixture hold, each checked against the page's own revisedOf, and their fixtures.
import fs from 'node:fs';
import { revisedOf, stepsOf, invokesOf } from 'file:///C:/lab/repos/sfx-platform/live-circuit/circuit/api-catalogue/js/declaration.js';
const a = JSON.parse(fs.readFileSync('active.json', 'utf8'));
const docOf = (id) => a.documents.find(x => x.document.capabilityId === id).document;
const plan = {};
const replaceOnce = (s, from, to) => { const i = s.indexOf(from); if (i < 0 || s.indexOf(from, i + 1) >= 0) throw Error('not once: ' + from.slice(0, 80)); return s.slice(0, i) + to + s.slice(i + from.length); };

// 1. The parsers answer source-syntax.v1 as the object it declares: the tree under `tree`.
const wrap = { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'object', fields: {
  contractId: { op: 'literal', value: 'source-syntax.v1' }, tree: { op: 'path', path: '' } } } } };
const pps = JSON.parse(fs.readFileSync('r-pps-1.json', 'utf8')).output;
const pns = JSON.parse(fs.readFileSync('plan-agent.json', 'utf8'))['parse-node-syntax'].fixtures[0];
plan['parse-python-syntax'] = { ports: [...stepsOf(docOf('parse-python-syntax')), wrap], fixtures: [{ input: { name: 'fixture.py', source: 'x = 1\n' }, expected: { contractId: 'source-syntax.v1', tree: pps } }] };
plan['parse-node-syntax'] = { ports: [...stepsOf(docOf('parse-node-syntax')), wrap], fixtures: [{ input: pns.input, expected: { contractId: 'source-syntax.v1', tree: pns.expected } }] };

// 2. read-code-into-circuit's observe step reads the tree from the parser's answer.
const rc = stepsOf(docOf('read-code-into-circuit')).map(s => s.name !== 'observe' ? s : { ...s, configuration: JSON.parse(replaceOnce(JSON.stringify(s.configuration),
  '"syntax":{"op":"path","path":"result"}', '"syntax":{"op":"path","path":"result.tree"}')) });
plan['read-code-into-circuit'] = { ports: rc, invokes: JSON.stringify(invokesOf(docOf('read-code-into-circuit'))), fixtures: [] };

// 3. execute-estate-sql: a refusal completed nothing on no database it serves, so it answers neither.
const ex = stepsOf(docOf('execute-estate-sql')).map(s => {
  let t = JSON.stringify(s.configuration);
  if (s.name === 'prepare') t = replaceOnce(t, String.raw`"SET NOCOUNT ON;\nSELECT (SELECT N'INVALID' AS status, CONVERT(varchar(27), SYSUTCDATETIME(), 126) + 'Z' AS at FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;"`,
    String.raw`"SET NOCOUNT ON;\nSELECT (SELECT N'INVALID' AS status FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;"`);
  if (s.name === 'answer') t = replaceOnce(t, '"database":{"op":"path","path":"database","from":"root"},"batches":{"op":"literal","value":[]},"completedAt":{"op":"path","path":"at","from":"page"}',
    '"database":{"op":"if","when":{"op":"includes","in":{"op":"literal","value":["estate","identity"]},"value":{"op":"path","path":"database","from":"root"}},"then":{"op":"path","path":"database","from":"root"},"else":{"op":"literal","value":null}},"batches":{"op":"literal","value":[]},"completedAt":{"op":"literal","value":null}');
  return { ...s, configuration: JSON.parse(t) };
});
plan['execute-estate-sql'] = { ports: ex, fixtures: [{ input: { database: 'master', batches: [] }, expected: { contractId: 'execute-estate-sql-result.v1', status: 'REFUSED', code: 'ENGINEERING_SQL_REQUEST_INVALID', database: null, batches: [], completedAt: null } }] };

// 4. read-api-estate-scopes: held to the estate's published model (estate:34) until the estate publishes another.
plan['read-api-estate-scopes'] = JSON.parse(fs.readFileSync('plan-content.json', 'utf8'))['read-api-estate-scopes'];

for (const [id, p] of Object.entries(plan)) {
  if (p.ports) {
    const doc = docOf(id), rev = revisedOf(doc, p.ports, p.invokes ? JSON.parse(p.invokes).map(x => ({ ...docOf(x).closure[0], minimum_depth: 1 })) : undefined);
    const before = stepsOf(doc), after = stepsOf(rev);
    const changed = after.map((s, i) => JSON.stringify(s) === JSON.stringify(before[i]) ? null : s.name).filter(Boolean);
    const keep = JSON.stringify({ ...doc, graphSource: { ...doc.graphSource, interfaceAuthority: null, executionAuthorities: null }, closure: doc.closure.slice(1) }) === JSON.stringify({ ...rev, graphSource: { ...rev.graphSource, interfaceAuthority: null, executionAuthorities: null }, closure: rev.closure.slice(1) });
    console.log(id, 'steps changed:', changed.join(', '), '· everything else as it stands:', keep);
    p.ports = JSON.stringify(p.ports);
  }
  console.log(' ', id, p.fixtures.length, 'fixtures');
}
fs.writeFileSync('plan-r2.json', JSON.stringify(plan, null, 1));
