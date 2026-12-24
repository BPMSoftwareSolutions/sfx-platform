// project-store and its fixture twin, as the API catalogue's New capability form takes them (Declare the steps), their own steps read
// from form.mjs by rule (compile.mjs). Nothing here is published or run: Publish and Activate are the owner's, in the app.
//
//   project-store           prepare · store (sql-database-reader on sfx-identity-database, through the generic invocation) · answer
//   project-store-fixture   the same steps, its store answered by a declared read holding what identity answers for each fixture's
//                           request, so each fixture runs on the kernel with only its data mocked and ends in its success
//
// identity.sql is the declaration draft its store runs: the table and the two procedures, applied once from the SQL view on the owner's word.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { canonical } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { portsOf, mockedStep, runPorts, INVOKE } from './compile.mjs';

export const ID = 'project-store', TWIN = `${ID}-fixture`, OUTPUT = 'project-document.v1', IDENTITY = 'sfx-identity-database';
/** The caller every fixture runs as: one signed-in principal, the only one a document is kept or read for. */
export const CALLER = '6f1d2a4e-3b5c-4d7e-8f90-a1b2c3d4e5f6';
const hex = (/** @type {string} */ text) => createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex');
const KEYS = ['$.dispatchRequest.input.request.operation', '$.dispatchRequest.input.request.digest'];

/** What identity's procedures answer a request, given what is kept: the page the store's value column holds (identity.sql).
 * @param {any} input the command's input @param {Map<string, { contract: string, text: string }>} kept by caller/project/kind/hex, as identity keys them */
export function identityAnswer(input, kept) {
  const r = input.request, at = (/** @type {string} */ h) => `projects/${r.project}/${r.kind}/${h}.json`;
  // INVALID wherever identity.sql's procedures answer it: a caller that is no GUID, and each word of the request tested case-exactly
  // (COLLATE Latin1_General_100_BIN2), a keep with its text and contract.
  const word = (/** @type {any} */ v, /** @type {RegExp} */ shape) => typeof v === 'string' && shape.test(v);
  const named = /^[-.a-z0-9]{1,80}$/, whole = !!r && typeof r === 'object' && word(input.principalId, /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/) &&
    word(r.project, /^[-A-Za-z0-9]{1,80}$/) && word(r.kind, named) && word(r.digest, /^sha256:[0-9a-f]{64}$/) &&
    (r.operation === 'read' || (r.operation === 'keep' && typeof r.text === 'string' && word(r.contract, named)));
  if (!whole) return { status: 'INVALID' };
  if (r.operation === 'keep') {
    const h = hex(r.text), key = `${input.principalId}/${r.project}/${r.kind}/${h}`;
    if ('sha256:' + h !== r.digest) return { status: 'MISMATCH', project: r.project, kind: r.kind, digest: 'sha256:' + h };
    const prior = kept.get(key), held = prior ?? { contract: r.contract, text: r.text };
    return { status: prior && prior.contract !== r.contract ? 'CONFLICT' : prior ? 'REUSED' : 'KEPT', project: r.project, kind: r.kind, contract: held.contract,
      digest: 'sha256:' + h, at: at(h), bytes: Buffer.byteLength(held.text, 'utf8'), read: 'sha256:' + hex(held.text) };
  }
  const h = String(r.digest).slice(7), doc = kept.get(`${input.principalId}/${r.project}/${r.kind}/${h}`);
  if (!doc) return { status: 'ABSENT', project: r.project, kind: r.kind, digest: r.digest };
  return { status: 'FOUND', project: r.project, kind: r.kind, contract: doc.contract, digest: r.digest, at: at(h), bytes: Buffer.byteLength(doc.text, 'utf8'),
    read: 'sha256:' + hex(doc.text), text: doc.text };
}
/** What sql-database-reader hands the step after it through the generic invocation: the value column as JSON text. @param {any} page */
export const envelopeOf = (page) => ({ executionTarget: 'sql-database-reader', result: { value: JSON.stringify(page) } });

/** Two real documents of the design: the Building and the code mode's first arrangement, each as the layout keeper keeps it. */
function documents() {
  const windows = JSON.parse(readFileSync(new URL('../../../live-circuit/circuit/agent/frontend/data/resolution/windows.json', import.meta.url), 'utf8'));
  const project = 'tiny-svg-editor';
  return ['build', 'code'].map((mode) => {
    const text = canonical(windows.modes[mode].arrangement);
    return { project, kind: 'workspace-layout.v1', contract: 'workspace-layout.v1', digest: 'sha256:' + hex(text), text };
  });
}

/** The fixtures: each request, what identity keeps before it, and the success it ends in. */
export function fixtureCases() {
  const [build, code] = documents();
  const kept = new Map([[`${CALLER}/${code.project}/${code.kind}/${code.digest.slice(7)}`, { contract: code.contract, text: code.text }]]);
  const { text: _t, contract: _c, ...asked } = code;
  return { kept, cases: [
    { id: 'keep-new', ends: 'KEPT', input: { principalId: CALLER, request: { operation: 'keep', ...build } } },
    { id: 'keep-kept', ends: 'REUSED', input: { principalId: CALLER, request: { operation: 'keep', ...code } } },
    { id: 'read-kept', ends: 'FOUND', input: { principalId: CALLER, request: { operation: 'read', ...asked } } },
  ] };
}

/** The command and its twin, each as New capability takes it: its facts, its steps and, for the twin, its fixtures. */
export async function commandsOf() {
  const steps = await portsOf(new URL('./form.mjs', import.meta.url), ['prepare', 'answer']);
  const store = { name: 'store', platform: 'generic-capability-invocation.v1', configuration: INVOKE };
  const { kept, cases } = fixtureCases();
  const answers = /** @type {[string, any][]} */ (cases.map((c) => [`${c.input.request.operation}|${c.input.request.digest}`, envelopeOf(identityAnswer(c.input, kept))]));
  const twin = [steps.prepare, mockedStep('store', KEYS, answers), steps.answer];
  // Each fixture expects what its run answers, and only where that is the success it is for: never a refusal.
  const fixtures = cases.map((c) => {
    const expected = runPorts({ ports: twin }, c.input);
    if (expected?.status !== c.ends) throw Error(`FIXTURE_NOT_SUCCESS: ${c.id} ${JSON.stringify(expected).slice(0, 200)}`);
    return { input: c.input, expected };
  });
  const meaning = 'Keep a project document by the SHA-256 of its UTF-8 bytes in the identity database, for the signed-in caller, under its project and kind: written only where nothing is kept under the same four, read back, and answered with the digest of what was read; or read one back by its digest. Its answer is project-document.v1. Nothing is kept in the catalogue\'s bucket, and nothing is published.';
  return [
    { id: ID, output: OUTPUT, telemetry: 'project.store', method: 'POST', path: '/project-documents', routeMeaning: 'Keep or read one of the signed-in caller\'s project documents by its digest.',
      routeInput: { principalId: '$caller.principalId', request: '$body' }, invokes: [], ports: [steps.prepare, store, steps.answer], fixtures: [], meaning },
    { id: TWIN, output: OUTPUT, telemetry: 'project.store.fixture', invokes: [], ports: twin, fixtures,
      meaning: `The fixture twin of ${ID}: its steps as the capability declares them, with identity's answer to each fixture's request held by a declared read, so each fixture runs on the kernel with only its data mocked and ends in the document kept, reused or read back.` },
  ];
}
