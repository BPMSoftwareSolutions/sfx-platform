// keep-workspace-layout: its form run as the command runs it, project-store and identity answering as their own steps and procedures
// do, each answer held to workspace-layout.v1; and its form read into SEJ by rule, its SEJ answering what its JavaScript answers.
// node --import ./tools/frontend-kernel/register.mjs --test docs/coding-agent/keep-workspace-layout/keep-workspace-layout.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import LAYOUT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/workspace-layout.v1.schema.json' with { type: 'json' };
import ARRANGEMENT from '../../../live-circuit/circuit/agent/frontend/contracts/flow/workspace-arrangement.v1.schema.json' with { type: 'json' };
import WINDOWS from '../../../live-circuit/circuit/sej/contracts/windows.schema.json' with { type: 'json' };
import { hold, answer } from './form.mjs';
import { fixtureCases, storeEnvelope, arrangementOf, listedOf, commandsOf, ID, TWIN } from './command.mjs';
import { readForm, runPorts, catalogueDocumentOf } from '../project-store/compile.mjs';
import { CALLER } from '../project-store/command.mjs';

const layout = inlined(LAYOUT, [WINDOWS]), arrangement = inlined(ARRANGEMENT, [WINDOWS]);
/** The form's own JavaScript, run as the command runs: hold, project-store, answer. @param {any} input @param {Map<string, any>} kept */
const original = (input, kept) => answer(input, storeEnvelope(hold(input), kept));
const OTHER = '0b9e8d7c-6a5f-4e3d-9c2b-1a0f9e8d7c6b';

test('a layout saved is kept by the digest of its canonical JSON, no window maximized, and held to workspace-layout.v1', () => {
  const { kept, cases } = fixtureCases();
  for (const c of cases) if (c.input.request.contractId === 'workspace-arrangement.v1') assert.deepEqual(problems(arrangement, c.input.request), [], c.id);
  const [fresh, again, applied] = cases.map((c) => original(c.input, kept));
  for (const got of [fresh, again, applied]) assert.deepEqual(problems(layout, got), []);
  const text = canonical({ ...cases[0].input.request.arrangement, maxed: null });
  assert.equal(fresh.digest, sha256(text));
  assert.equal(fresh.at, `projects/tiny-svg-editor/workspace-layout.v1/${sha256(text).slice(7)}.json`);
  assert.equal(fresh.arrangement.maxed, null);
  assert.notEqual(cases[0].input.request.arrangement.maxed, null);
  assert.deepEqual([fresh.name, fresh.mode, fresh.key], ['Building wide', 'build', 'Ctrl+Alt+1']);
  // Saved again, it is the one kept already, by the same digest.
  assert.equal(again.digest, cases[2].input.request.digest);
});

test('applying a layout hands back the arrangement its digest names, exactly as it was saved', () => {
  const { kept, cases } = fixtureCases();
  const saved = cases[1].input.request, applied = original(cases[2].input, kept);
  assert.deepEqual(applied.arrangement, { ...saved.arrangement, maxed: null });
  assert.equal(canonical(applied.arrangement), [...kept.values()][0].text);
  assert.equal(sha256(canonical(applied.arrangement)), applied.digest);
});

test('the same arrangement keeps the same digest, whatever order its members are written in', () => {
  const { kept } = fixtureCases();
  const saved = arrangementOf('assembly', 'Assembly', 'Ctrl+Alt+3');
  const reversed = (/** @type {any} */ x) => Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, reversed(v)])) : x;
  const a = original({ principalId: CALLER, request: saved }, kept), b = original({ principalId: CALLER, request: { ...saved, arrangement: reversed(saved.arrangement) } }, kept);
  assert.equal(a.digest, b.digest);
  assert.equal(a.digest, listedOf(saved).digest);
});

test('a layout is kept and read only under the signed-in caller: never another engineer\'s, never one the request names', () => {
  const { kept, cases } = fixtureCases();
  const apply = cases[2].input;
  // Another caller asks for the same digest: nothing is kept under that caller.
  const theirs = new Map([...kept].map(([k, v]) => [k, v]));
  const asOther = answer({ ...apply, principalId: OTHER }, storeEnvelope(hold({ ...apply, principalId: OTHER }), new Map()));
  assert.equal(asOther.code, 'WORKSPACE_LAYOUT_ABSENT');
  // A principal written into the request body is never the one the store is asked for.
  const d = hold({ principalId: CALLER, request: { ...apply.request, principalId: OTHER } });
  assert.equal(d.dispatchRequest.principalId, CALLER);
  assert.equal(original({ principalId: CALLER, request: apply.request }, theirs).contractId, 'workspace-layout.v1');
});

test('nothing but the document asked for is handed back as a layout', () => {
  const { kept, cases } = fixtureCases();
  const apply = cases[2].input, env = storeEnvelope(hold(apply), kept);
  for (const changed of [{ digest: 'sha256:' + '0'.repeat(64) }, { project: 'another' }, { kind: 'feature' }, { contractId: 'other.v1' }, { status: 'REFUSED', code: 'PROJECT_STORE_UNAVAILABLE' }]) {
    assert.equal(answer(apply, { ...env, result: { ...env.result, ...changed } }).code, 'WORKSPACE_LAYOUT_UNAVAILABLE', JSON.stringify(changed));
  }
  assert.equal(answer(apply, { executionTarget: 'project-store', result: null }).code, 'WORKSPACE_LAYOUT_UNAVAILABLE');
  assert.equal(original({ principalId: CALLER, request: { contractId: 'other.v1' } }, kept).code, 'WORKSPACE_LAYOUT_INVALID');
});

// The code reader writes neither the engine's canonical nor its sha256: each is a hole until the reader's rules map them to the
// kernel's json-canonical and sha256 operators. Red until then, by rule; never written by hand.
const RULE = 'node-module-mappings: a call of sej/js/declaration.js canonical(x) writes json-canonical, and sha256(t) writes "sha256:" + the sha256 operator';
const form = await readForm(new URL('./form.mjs', import.meta.url));
test('the form is read into SEJ by rule, with no hole', { todo: form.holes.length ? RULE : false }, () => {
  assert.deepEqual(form.holes, []);
});
test('its SEJ answers what its JavaScript answers, and each twin fixture ends in the layout kept or handed back', { todo: form.holes.length ? RULE : false }, async () => {
  const [command, twin] = await commandsOf();
  const { kept, cases } = fixtureCases();
  for (const c of cases) assert.deepEqual(runPorts(command, c.input, (d) => storeEnvelope(d, kept).result), original(c.input, kept), c.id);
  for (const f of twin.fixtures) assert.deepEqual([runPorts(twin, f.input), f.expected.contractId], [f.expected, 'workspace-layout.v1']);
  assert.deepEqual([command.id, twin.id, command.invokes], [ID, TWIN, ['project-store']]);
  for (const c of [twin]) catalogueDocumentOf(c);
});
