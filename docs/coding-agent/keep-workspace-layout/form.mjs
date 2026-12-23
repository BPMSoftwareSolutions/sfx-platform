// keep-workspace-layout's own steps (need `keep-layout`), as the code reader reads them into SEJ by rule (../project-store/compile.mjs).
// The design: arrange-workspace.v1.feature; its consumer contract in the experience contract (consumes workspace-arrangement.v1,
// produces workspace-layout.v1).
//
//   hold     save: the arrangement as it stands with no window maximized, by the digest of its canonical JSON, kept through
//            project-store for the signed-in caller; apply: the layout's digest, read back through project-store
//   keep     the generic invocation of project-store (no step of the form: the catalogue's own port)
//   answer   workspace-layout.v1: the arrangement kept, or handed back exactly as it was saved, under its name, mode and key
//
// The caller is the route's, never a value of the request: no layout is kept or read under another engineer's settings. The digest is
// sha256(canonical(arrangement)), the engine's own (sej/js/declaration.js), which the kernel's json-canonical and sha256 answer the same.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

/** project-store's keep or read for the command's input: { principalId, request }, the request workspace-arrangement.v1 to save, or
 * to apply, the layout as the Window menu lists it: workspace-layout.v1 without its arrangement. */
export function hold(given) {
  const request = given.request ?? null;
  const saving = request !== null && request.contractId === 'workspace-arrangement.v1' && request.arrangement !== null && typeof request.arrangement === 'object';
  const applying = request !== null && request.contractId === 'workspace-layout.v1' && typeof request.digest === 'string';
  const arrangement = saving ? { ...request.arrangement, maxed: null } : null;
  const text = saving ? canonical(arrangement) : null;
  const store = saving ? { operation: 'keep', project: request.project, kind: 'workspace-layout.v1', contract: 'workspace-layout.v1', digest: sha256(text), text }
    : applying ? { operation: 'read', project: request.project, kind: 'workspace-layout.v1', digest: request.digest } : null;
  return {
    executionTarget: 'project-store', executionNamespace: 'sidefx:capabilities', executionScenario: 'project-store', inputType: 'json',
    dispatchRequest: { principalId: given.principalId ?? null, request: store },
  };
}

/** What project-store answered, as workspace-layout.v1. A layout is answered only where the document kept, reused or found is the one asked for. */
export function answer(given, kept) {
  const request = given.request ?? null;
  const document = kept.result ?? null;
  const status = document === null ? null : document.status;
  const project = request === null ? null : request.project;
  const ours = document !== null && document.contractId === 'project-document.v1' && document.project === project && document.kind === 'workspace-layout.v1';
  if (ours && request.contractId === 'workspace-arrangement.v1' && (status === 'KEPT' || status === 'REUSED')) {
    return { contractId: 'workspace-layout.v1', project, mode: request.mode, name: request.name, key: request.key, digest: document.digest, at: document.at,
      arrangement: { ...request.arrangement, maxed: null } };
  }
  if (ours && request.contractId === 'workspace-layout.v1' && status === 'FOUND' && document.digest === request.digest && typeof document.text === 'string') {
    return { contractId: 'workspace-layout.v1', project, mode: request.mode, name: request.name, key: request.key, digest: document.digest, at: document.at,
      arrangement: JSON.parse(document.text) };
  }
  const code = request === null || (request.contractId !== 'workspace-arrangement.v1' && request.contractId !== 'workspace-layout.v1') ? 'WORKSPACE_LAYOUT_INVALID'
    : status === 'REFUSED' && document.code === 'PROJECT_DOCUMENT_ABSENT' ? 'WORKSPACE_LAYOUT_ABSENT'
      : status === 'REFUSED' && document.code === 'PROJECT_DOCUMENT_INVALID' ? 'WORKSPACE_LAYOUT_INVALID'
        : 'WORKSPACE_LAYOUT_UNAVAILABLE';
  return { code, message: code };
}
