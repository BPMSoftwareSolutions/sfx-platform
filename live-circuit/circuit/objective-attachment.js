// Browser binding for the estate's declared owned-artifact write and receipt.
// One selection keeps its immutable ID and admission key across retries.
import { bytesToBase64 } from './site.js';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
// A single base64 observation must fit the resident kernel's 8 MiB envelope.
const maximumBytes = 4 * 1024 * 1024;

export function selectAttachment(file) {
  if (!file.size) throw new Error('Choose a file with some content.');
  if (file.size > maximumBytes) throw new Error('This upload supports files up to 4 MiB.');
  if (!file.name || file.name.length > 260) throw new Error('The file name must be between 1 and 260 characters.');
  return { file, artifactId: crypto.randomUUID(), writeKey: crypto.randomUUID() };
}

export function checkAttachmentSession(selection, session) {
  if (!session?.authenticated || !uuid.test(session.principalId) || !uuid.test(session.sessionId))
    throw new Error('Sign in to attach a file.');
  if (selection.sessionId && (selection.sessionId !== session.sessionId || selection.ownerPrincipalId !== session.principalId))
    throw new Error('Your session changed. Remove the file and choose it again.');
  selection.sessionId = session.sessionId;
  selection.ownerPrincipalId = session.principalId;
  return session.principalId;
}

// A retry reuses each selection's verified reference or pending writer run.
// Check the whole draft before uploading, and the active session again before handoff.
export async function retainAttachments(selections, readSession, request, onFile) {
  if (!selections.length) return [];
  let session = await readSession();
  for (const selection of selections) checkAttachmentSession(selection, session);
  const references = [];
  for (const [index, selection] of selections.entries()) {
    onFile(selection.file, index);
    const owner = checkAttachmentSession(selection, session);
    try {
      references.push(await retainAttachment(selection, owner, request));
    } catch (error) {
      throw new Error(selection.file.name + ' — ' + error.message, { cause: error });
    }
    session = await readSession();
  }
  for (const selection of selections) checkAttachmentSession(selection, session);
  return references;
}

export async function retainAttachment(selection, ownerPrincipalId, request) {
  if (selection.reference) return selection.reference;
  const { file, artifactId } = selection;
  const mediaType = file.type || 'application/octet-stream';
  if (!selection.writeRun) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    selection.digest = 'sha256:' + Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
    const payload = { contractId: 'artifact-change.v1', artifact: {
      artifactId, ownerPrincipalId, scope: 'principal', artifactKind: 'source-file',
      name: file.name, mediaType, contentBase64: bytesToBase64(bytes) },
      verificationCapabilityId: 'read-harness-authoring-state',
      preflight: { input: { changeKind: 'artifact-change', includeDefinitions: true }, expected: { disposition: 'terminated' } },
      route: { resolvedDisposition: 'terminated' } };
    const response = await request('/workspace/runs', { method: 'POST', headers: { 'idempotency-key': selection.writeKey },
      body: JSON.stringify({ object: 'capability', operation: 'observe', namespace: 'sidefx:capabilities', subject: 'apply-declared-change',
        input: { contractId: 'declared-change.v1', changeKind: 'artifact-change', payload } }) });
    if (!response.ok || !uuid.test(response.body?.runId)) throw new Error('File upload was not confirmed (HTTP ' + response.status + ').');
    selection.writeRun = response.body.runId;
  }
  const path = '/workspace/runs/' + selection.writeRun;
  const deadline = Date.now() + 330_000;
  let interval = 1000;
  while (Date.now() < deadline) {
    const result = await request(path);
    if (!result.ok) throw new Error('Could not check the file upload (HTTP ' + result.status + ').');
    if (result.body?.state === 'completed') break;
    if (result.body?.endedAt || ['failed', 'cancelled'].includes(result.body?.state))
      throw new Error('The file upload failed. Remove the file and choose it again to retry.');
    await new Promise(resolve => setTimeout(resolve, interval));
    interval = Math.min(interval * 2, 5000);
  }
  const output = await request(path + '/output');
  const receipt = output.body;
  if (!output.ok || receipt == null) throw new Error('The file upload is unconfirmed. Press Run to check it again.');
  if (receipt.contractId !== 'declared-change-receipt.v1' || receipt.changeKind !== 'artifact-change' || receipt.disposition !== 'COMMITTED')
    throw new Error('The estate did not confirm the private file. Remove the file and choose it again to retry.');
  const row = JSON.parse(receipt.result?.[0]?.[0]?.value ?? 'null');
  if (row?.result_set !== 'artifact' || !['MINTED', 'EXISTING'].includes(row.action) || row.artifactId !== artifactId ||
      row.scope !== 'principal' || row.ownerPrincipalId !== ownerPrincipalId || row.contentDigest !== selection.digest ||
      row.byteLength !== file.size || row.name !== file.name || row.mediaType !== mediaType)
    throw new Error('The upload receipt did not match the selected file.');
  selection.reference = { artifactId, contentDigest: row.contentDigest, ownerPrincipalId };
  return selection.reference;
}
