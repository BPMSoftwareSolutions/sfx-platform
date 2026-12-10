// The API catalogue's New command form for read-declaration (Declare the steps), as the Consumers view's Make opens it and
// the published agent reads write theirs: prepare the estate read, the declared sql-database-reader through the generic
// capability invocation, and answer. A line that pins an object opens onto its declaration at the pinned revision, read by
// that revision's digest (docs/request-coding-agent-backends-2026-12-08.md, 6).
//   node form.mjs > form.json
import { estateRead } from '../estate-read.mjs';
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
const ports = estateRead(statement, ['digest'], {
  contractId: 'agent-declaration.v1', kind: 'kind', namespace: 'namespace', id: 'id', revision: 'revision',
  revisions: 'revisions', digest: 'digest', follows: 'follows', current: 'current', bytes: 'bytes', declaration: 'declaration', text: 'text',
}, [['NOT_FOUND', 404, 'DECLARATION_NOT_FOUND'], ['INVALID', 400, 'DECLARATION_DIGEST_INVALID']], 'DECLARATION_UNAVAILABLE');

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
