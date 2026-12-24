// project-store, read from its form by rule and run as the kernel runs a command's ports (compile.mjs runPorts). What its SEJ answers is
// held to what the form's own JavaScript answers on the same values, and each fixture of its twin ends in the success it is for.
// node --import ./tools/frontend-kernel/register.mjs --test docs/coding-agent/project-store/project-store.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { commandsOf, fixtureCases, identityAnswer, envelopeOf, CALLER, ID, TWIN } from './command.mjs';
import { runPorts, catalogueDocumentOf } from './compile.mjs';
import { prepare, answer } from './form.mjs';

const [command, twin] = await commandsOf();
const hex = (/** @type {string} */ t) => createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex');
/** The form's own JavaScript, run as the command runs: prepare, identity's answer, answer. @param {any} input @param {any} kept */
const original = (input, kept) => answer(input, envelopeOf(identityAnswer(prepare(input).dispatchRequest.input, kept)));
/** The command's SEJ on the same values, identity answering as its procedures do. @param {any} input @param {any} kept */
const lowered = (input, kept) => runPorts(command, input, (d) => {
  assert.deepEqual([d.executionTarget, d.dispatchRequest.dataSource, d.dispatchRequest.resultColumn], ['sql-database-reader', 'sfx-identity-database', 'value']);
  return envelopeOf(identityAnswer(d.dispatchRequest.input, kept)).result;
});

test('the form is read into SEJ by rule, each own step one transformation port, and its store the generic invocation', () => {
  assert.deepEqual(command.ports.map((/** @type {any} */ p) => [p.name, p.platform]), [
    ['prepare', 'sda-authority-transformation-port.v1'], ['store', 'generic-capability-invocation.v1'], ['answer', 'sda-authority-transformation-port.v1']]);
  assert.deepEqual(twin.ports.map((/** @type {any} */ p) => p.name), ['prepare', 'store', 'answer']);
  // The twin is the command but its store: the same steps, by value.
  assert.deepEqual([twin.ports[0], twin.ports[2]], [command.ports[0], command.ports[2]]);
  assert.equal(twin.ports[1].platform, 'sda-embodiment-plan-port.v1');
  assert.deepEqual(command.invokes, []);
});

test('the statement is a procedure the draft declares, with the caller and the request bound as @input and nothing interpolated', () => {
  const { cases } = fixtureCases();
  for (const c of cases) {
    const d = runPorts({ ports: [command.ports[0]] }, c.input).dispatchRequest;
    assert.equal(d.statement, c.input.request.operation === 'read' ? 'EXEC evidence.read_project_document @input = @input;' : 'EXEC evidence.keep_project_document @input = @input;');
    assert.deepEqual(d.input, { principalId: CALLER, request: c.input.request });
  }
});

test('its SEJ answers what its JavaScript answers, for every outcome identity can give', () => {
  const { kept, cases } = fixtureCases();
  const [keepNew, keepKept, readKept] = cases.map((c) => c.input);
  const other = { ...keepNew, request: { ...keepNew.request, digest: 'sha256:' + hex(keepNew.request.text + ' ') } };
  const absent = { ...readKept, request: { ...readKept.request, digest: keepNew.request.digest } };
  const conflict = { ...keepKept, request: { ...keepKept.request, contract: 'feature-spec' } };
  const invalid = { principalId: CALLER, request: null };
  const rows = [keepNew, keepKept, readKept, other, absent, conflict, invalid];
  for (const input of rows) assert.deepEqual(lowered(input, kept), original(input, kept), JSON.stringify(input.request).slice(0, 120));
  assert.deepEqual(rows.map((x) => lowered(x, kept).status), ['KEPT', 'REUSED', 'FOUND', 'REFUSED', 'REFUSED', 'REFUSED', 'REFUSED']);
  assert.deepEqual(rows.slice(3).map((x) => lowered(x, kept).code), ['PROJECT_DOCUMENT_DIGEST_MISMATCH', 'PROJECT_DOCUMENT_ABSENT', 'PROJECT_DOCUMENT_CONFLICT', 'PROJECT_DOCUMENT_INVALID']);
});

test('nothing is answered kept or found unless the digest identity read back is the one asked for', () => {
  const { kept, cases } = fixtureCases();
  for (const c of cases) {
    const page = identityAnswer(c.input, kept);
    for (const changed of [{ read: 'sha256:' + hex('other') }, { digest: 'sha256:' + hex('other') }, { project: 'another' }]) {
      const got = runPorts(command, c.input, () => envelopeOf({ ...page, ...changed }).result);
      assert.deepEqual([got.status, got.code], ['REFUSED', 'PROJECT_DOCUMENT_DIGEST_MISMATCH'], c.id + ' ' + JSON.stringify(changed));
      assert.deepEqual(got, original(c.input, kept) && answer(c.input, envelopeOf({ ...page, ...changed })));
    }
    // No answer at all is the store being unavailable, never a pass.
    assert.equal(runPorts(command, c.input, () => null).code, 'PROJECT_STORE_UNAVAILABLE');
  }
});

test('each fixture of the twin runs with only identity\'s answer mocked and ends in its success: kept, reused, read back', () => {
  const { cases } = fixtureCases();
  assert.deepEqual(twin.fixtures.map((/** @type {any} */ f) => f.expected.status), ['KEPT', 'REUSED', 'FOUND']);
  twin.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    assert.deepEqual(runPorts(twin, f.input), f.expected);
    assert.deepEqual(f.input, cases[i].input);
    const asked = f.input.request;
    assert.equal(f.expected.digest, asked.digest);
    assert.equal(f.expected.at, `projects/${asked.project}/${asked.kind}/${asked.digest.slice(7)}.json`);
    if (asked.operation === 'read') assert.equal('sha256:' + hex(f.expected.text), asked.digest);
    else assert.equal(f.expected.bytes, Buffer.byteLength(asked.text, 'utf8'));
  });
});

test('both declarations compile as the API catalogue\'s page composes them', () => {
  for (const c of [command, twin]) {
    const { document, digest } = catalogueDocumentOf(c);
    assert.equal(document.capabilityId, c.id);
    assert.match(digest, /^sha256:[0-9a-f]{64}$/);
  }
  assert.deepEqual([command.id, twin.id], [ID, TWIN]);
});

// identity.sql, the identity database's objects the store runs, held as text to what the review of 2026-12-23 asked of it
// (docs/coding-agent/build-round-validation-2026-12-23.md, identity.sql). Nothing here applies it to any database.
const SQL = readFileSync(new URL('./identity.sql', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
/** Each batch between GO lines, as execute-estate-sql runs it, its comment lines left out. */
const batches = SQL.split(/^GO[ \t]*$/m).map((b) => b.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n').trim()).filter(Boolean);
const esc = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The procedures the form's statements run, keep's and read's. */
const procedures = ['keep', 'read'].map((operation) => /^EXEC (\S+) @input = @input;$/.exec(prepare({ principalId: CALLER, request: { operation } }).dispatchRequest.statement)?.[1] ?? null);
/** The database role the identity reader holds: sfx-api grants it EXECUTE on the identity procedures its reader runs. */
const RUNNER = 'sfx_evidence_runtime';

test('identity.sql applies again cleanly: its table is created only where absent, each procedure created or altered, and nothing dropped', () => {
  assert.deepEqual(procedures, ['evidence.keep_project_document', 'evidence.read_project_document']);
  const creates = batches.flatMap((b) => [...b.matchAll(/\bCREATE\s+(OR\s+ALTER\s+)?(\w+)\s+([\w.]+)/gi)].map((m) => ({ b, alter: !!m[1], kind: m[2].toUpperCase(), name: m[3] })));
  assert.deepEqual(creates.map((c) => [c.kind, c.name]), [['TABLE', 'evidence.project_document'], ...procedures.map((p) => ['PROCEDURE', p])]);
  for (const c of creates) {
    if (c.kind === 'TABLE') assert.match(c.b, new RegExp(`^IF OBJECT_ID\\(N'${esc(c.name)}', N'U'\\) IS NULL\\s+BEGIN\\s+CREATE TABLE ${esc(c.name)} \\(`), `${c.name} is created only where it is absent`);
    // A procedure is created or altered, and opens its own batch, as SQL Server asks of it.
    else assert.ok(c.alter && c.b.startsWith(`CREATE OR ALTER PROCEDURE ${c.name} `), `${c.name} would fail on a second apply`);
  }
  assert.doesNotMatch(batches.join('\n'), /\bDROP\b|\bTRUNCATE\b/i, 'applying it again keeps every document already kept');
});

test('identity.sql refuses SHA256: before anything is written: every test of a request\'s words is case-exact', () => {
  const body = batches.join('\n');
  const prefix = [...body.matchAll(/LEFT\(digest, 7\)(.{0,48})/g)].map((m) => m[1]);
  assert.equal(prefix.length, 2, 'keep and read each test the prefix');
  for (const p of prefix) assert.match(p, /^ COLLATE Latin1_General_100_BIN2 = N'sha256:'/, 'the database default, CI_AS, takes SHA256: for sha256:');
  const operations = [...body.matchAll(/WHERE operation(.{0,48})/g)].map((m) => m[1]);
  assert.deepEqual(operations.map((o) => /^ COLLATE Latin1_General_100_BIN2 = N'(keep|read)'/.exec(o)?.[1] ?? o), ['keep', 'read']);
  // In keep the prefix is tested in the read of the request, so a request that fails it answers INVALID before the INSERT; the digest
  // asked for is then compared with the text's own, case-exact too.
  const keep = batches.find((b) => b.startsWith(`CREATE OR ALTER PROCEDURE ${procedures[0]} `)) ?? '';
  assert.ok(keep.indexOf('LEFT(digest, 7) COLLATE') > 0 && keep.indexOf('LEFT(digest, 7) COLLATE') < keep.indexOf('INSERT evidence.project_document'));
  assert.match(keep, /IF N'sha256:' \+ @hex <> @asked COLLATE Latin1_General_100_BIN2\n/);
});

test('identity.sql grants both procedures to the role the identity reader holds, and its read-back tests that role, never who applied it', () => {
  const body = batches.join('\n');
  assert.doesNotMatch(body, /HAS_PERMS_BY_NAME|fn_my_permissions/i, 'a test of the session applying the script says nothing of the reader');
  const grants = batches.findIndex((b) => b.startsWith('GRANT EXECUTE'));
  for (const p of procedures) {
    assert.match(batches[grants], new RegExp(`^GRANT EXECUTE ON OBJECT::${esc(String(p))} TO ${RUNNER};$`, 'm'), `${p} is granted to ${RUNNER}`);
    assert.ok(batches.findIndex((b) => b.startsWith(`CREATE OR ALTER PROCEDURE ${p} `)) < grants, `${p} exists before it is granted`);
  }
  const readBack = batches.at(-1) ?? '';
  assert.equal(batches.indexOf(readBack), grants + 1, 'the read-back follows the grants');
  assert.match(readBack, new RegExp(`DATABASE_PRINCIPAL_ID\\(N'${RUNNER}'\\) AS id\\) r`));
  for (const state of ["p.state IN ('G', 'W')", "p.state = 'D'"]) assert.ok(readBack.includes(`p.grantee_principal_id = r.id AND p.permission_name = N'EXECUTE' AND ${state}`), state);
  assert.match(readBack, /sys\.database_role_members rm[\s\S]*rm\.role_principal_id = r\.id\) AS runner_members/);
});

test('identity is modelled answering INVALID wherever its procedures do: each word case-exact, each shape whole, a caller by GUID', () => {
  const text = '{"a":1}', digest = 'sha256:' + hex(text), keep = { operation: 'keep', project: 'p-1', kind: 'workspace-layout.v1', contract: 'workspace-layout.v1', digest, text };
  const read = { operation: 'read', project: 'p-1', kind: 'workspace-layout.v1', digest };
  const kept = new Map([[`${CALLER}/p-1/workspace-layout.v1/${hex(text)}`, { contract: 'workspace-layout.v1', text }]]);
  assert.equal(identityAnswer({ principalId: CALLER, request: keep }, new Map()).status, 'KEPT');
  assert.equal(identityAnswer({ principalId: CALLER, request: read }, kept).status, 'FOUND');
  const refused = [
    ['an upper-case prefix', { ...keep, digest: 'SHA256:' + hex(text) }], ['an upper-case prefix on a read', { ...read, digest: 'SHA256:' + hex(text) }],
    ['upper-case hex', { ...read, digest: 'sha256:' + hex(text).toUpperCase() }], ['a short digest', { ...read, digest: digest.slice(0, 70) }],
    ['an operation in another case', { ...keep, operation: 'Keep' }], ['a project with another character', { ...keep, project: 'p 1' }],
    ['a kind in upper case', { ...keep, kind: 'Workspace-layout.v1' }], ['a contract with another character', { ...keep, contract: 'layout/v1' }],
    ['a keep with no text', { ...keep, text: undefined }], ['a project longer than 80', { ...read, project: 'p'.repeat(81) }],
  ];
  for (const [why, request] of refused) assert.deepEqual(identityAnswer({ principalId: CALLER, request }, kept), { status: 'INVALID' }, why);
  assert.deepEqual(identityAnswer({ principalId: 'not-a-guid', request: read }, kept), { status: 'INVALID' }, 'a caller that is no GUID');
});
