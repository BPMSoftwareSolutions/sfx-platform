// Local planning documents only; SDA alone executes estate-defined programs.
export function circuitDraft({ name, input, event, outcome, operations }) {
  const findings = [];
  for (const [key, value] of Object.entries({ name, input, event, outcome })) if (typeof value !== 'string' || !value.trim()) findings.push(`${key}: required`);
  if (!Array.isArray(operations) || !operations.length) findings.push('At least one execution operation is required');
  const ids = new Set();
  for (const operation of operations || []) {
    if (!operation.id?.trim() || ids.has(operation.id)) findings.push('Operation identities must be present and unique');
    if (!operation.providerRef?.trim()) findings.push(`${operation.id || 'Operation'}: provider reference required`);
    ids.add(operation.id);
  }
  return { contract: 'sidefx.local-circuit-draft.v1', authority: 'local-unadmitted', name,
    grammar: { input, event, outcome }, operations: structuredClone(operations || []), findings, commitState: 'NotSubmitted' };
}
export async function localDiff(base, candidate) {
  const json = JSON.stringify(base);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
  return { baseDigest: 'sha256:' + [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join(''),
    basis: 'local draft bytes; not an estate revision',
    fields: [...new Set([...Object.keys(base), ...Object.keys(candidate)])].filter(k => JSON.stringify(base[k]) !== JSON.stringify(candidate[k])).map(field => ({ field, before: base[field] ?? null, after: candidate[field] ?? null })),
    validation: 'Local structure only', eligibleWriter: null, commitState: 'NotSubmitted', readbackState: 'NotAttempted' };
}
// What either app saves to the person's computer: one of the drafts, snapshots or receipts the places make, as its JSON.
const exported = ['sidefx.local-circuit-draft.v1', 'sidefx.local-provider-draft.v1', 'sidefx.project-snapshot.v1', 'sidefx.project-change-draft.v1', 'sidefx.project-command-receipt.v1'];
export function exportable(draft) {
  if (!draft || typeof draft !== 'object' || !exported.includes(draft.contract)) throw new Error('DRAFT_CONTRACT_INVALID');
  const data = JSON.stringify(draft, null, 2); if (data.length > 1024 * 1024) throw new Error('DRAFT_TOO_LARGE');
  return data + '\n';
}
