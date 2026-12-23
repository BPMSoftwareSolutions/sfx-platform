// keep-workspace-layout and its fixture twin, as the API catalogue's New capability form takes them (Declare the steps), their own steps
// read from form.mjs by rule (../project-store/compile.mjs). Nothing here is published or run.
//
//   keep-workspace-layout           hold · keep (project-store, through the generic invocation) · answer
//   keep-workspace-layout-fixture   the same steps, project-store's answer held by a declared read for each fixture's request
//
// It invokes project-store, so project-store is published and activated first.
import { readFileSync } from 'node:fs';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { portsOf, mockedStep, runPorts, INVOKE } from '../project-store/compile.mjs';
import { identityAnswer, CALLER } from '../project-store/command.mjs';
import { prepare as storePrepare, answer as storeAnswer } from '../project-store/form.mjs';

export const ID = 'keep-workspace-layout', TWIN = `${ID}-fixture`, OUTPUT = 'workspace-layout.v1', STORE = 'project-store';
const KEYS = ['$.dispatchRequest.request.operation', '$.dispatchRequest.request.digest'];
const windows = JSON.parse(readFileSync(new URL('../../../live-circuit/circuit/agent/frontend/data/resolution/windows.json', import.meta.url), 'utf8'));

/** project-store as its own steps answer a dispatch, identity answering as its procedures do over what is kept (../project-store). The
 * envelope the step after the invocation sees. @param {any} dispatch @param {Map<string, any>} kept */
export function storeEnvelope(dispatch, kept) {
  const given = dispatch.dispatchRequest;
  const page = identityAnswer(storePrepare(given).dispatchRequest.input, kept);
  return { executionTarget: STORE, result: storeAnswer(given, { executionTarget: 'sql-database-reader', result: { value: JSON.stringify(page) } }) };
}

/** A design arrangement saved as the workspace hands it on (workspace-arrangement.v1), one window maximized when it was saved.
 * @param {string} mode @param {string} name @param {string} key */
export function arrangementOf(mode, name, key) {
  const a = windows.modes[mode].arrangement;
  return { contractId: 'workspace-arrangement.v1', project: 'tiny-svg-editor', mode, name, key, arrangement: { ...a, maxed: a.maxed ?? 'circuit' } };
}
/** The layout as the Window menu lists it, to apply it: workspace-layout.v1 without its arrangement. @param {any} saved */
export function listedOf(saved) {
  const text = canonical({ ...saved.arrangement, maxed: null }), hex = sha256(text).slice(7);
  return { contractId: 'workspace-layout.v1', project: saved.project, mode: saved.mode, name: saved.name, key: saved.key, digest: 'sha256:' + hex,
    at: `projects/${saved.project}/workspace-layout.v1/${hex}.json` };
}

/** The fixtures: a layout saved new, one saved again, and one applied, each ending in the layout handed back. */
export function fixtureCases() {
  const fresh = arrangementOf('build', 'Building wide', 'Ctrl+Alt+1'), again = arrangementOf('code', 'Code beside', 'Ctrl+Alt+2');
  const listed = listedOf(again), text = canonical({ ...again.arrangement, maxed: null });
  const kept = new Map([[`${CALLER}/${again.project}/workspace-layout.v1/${listed.digest.slice(7)}`, { contract: 'workspace-layout.v1', text }]]);
  return { kept, cases: [
    { id: 'save-new', input: { principalId: CALLER, request: fresh } },
    { id: 'save-kept', input: { principalId: CALLER, request: again } },
    { id: 'apply-kept', input: { principalId: CALLER, request: listed } },
  ] };
}

/** The command and its twin, each as New capability takes it. */
export async function commandsOf() {
  const steps = await portsOf(new URL('./form.mjs', import.meta.url), ['hold', 'answer']);
  const keep = { name: 'keep', platform: 'generic-capability-invocation.v1', configuration: INVOKE };
  const { kept, cases } = fixtureCases();
  const answers = /** @type {[string, any][]} */ (cases.map((c) => {
    const dispatch = runPorts({ ports: [steps.hold] }, c.input);
    return [`${dispatch.dispatchRequest.request.operation}|${dispatch.dispatchRequest.request.digest}`, storeEnvelope(dispatch, kept)];
  }));
  const twin = [steps.hold, mockedStep('keep', KEYS, answers), steps.answer];
  const fixtures = cases.map((c) => {
    const expected = runPorts({ ports: twin }, c.input);
    if (expected?.contractId !== OUTPUT) throw Error(`FIXTURE_NOT_SUCCESS: ${c.id} ${JSON.stringify(expected).slice(0, 200)}`);
    return { input: c.input, expected };
  });
  const meaning = 'Keep a window layout the engineer names: the arrangement as it stands, no window maximized, by the digest of its canonical JSON, kept through project-store in the identity database for the signed-in caller, under its name, mode and key; and hand a kept layout back by its digest exactly as it was saved. Its answer is workspace-layout.v1. Nothing is published.';
  return [
    { id: ID, output: OUTPUT, telemetry: 'workspace.layout.keep', method: 'POST', path: '/workspace-layouts', routeMeaning: 'Save a window layout, or apply one the signed-in engineer kept.',
      routeInput: { principalId: '$caller.principalId', request: '$body' }, invokes: [STORE], ports: [steps.hold, keep, steps.answer], fixtures: [], meaning },
    { id: TWIN, output: OUTPUT, telemetry: 'workspace.layout.keep.fixture', invokes: [], ports: twin, fixtures,
      meaning: `The fixture twin of ${ID}: its steps as the capability declares them, with project-store's answer to each fixture's request held by a declared read, so each fixture runs on the kernel with only its data mocked and ends in the layout kept or handed back.` },
  ];
}
