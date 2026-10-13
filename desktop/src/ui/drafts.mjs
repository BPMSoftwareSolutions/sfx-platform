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
export function scaffold(draft) {
  if (draft.findings.length) throw new Error('DRAFT_VALIDATION_REQUIRED');
  return { ...draft, fixtureSet: { contract: 'sidefx.local-fixture-plan.v1', basis: structuredClone(draft),
    cases: draft.operations.map(op => ({ operationRef: op.id, providerRef: op.providerRef, input: {}, response: null,
      expectedOutcome: null, evidenceKind: 'synthetic', status: 'Needs fixture' })),
    execution: 'Unavailable: simulation service has not been implemented' } };
}
export async function localDiff(base, candidate) {
  const json = JSON.stringify(base);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
  return { baseDigest: 'sha256:' + [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join(''),
    basis: 'local draft bytes; not an estate revision',
    fields: [...new Set([...Object.keys(base), ...Object.keys(candidate)])].filter(k => JSON.stringify(base[k]) !== JSON.stringify(candidate[k])).map(field => ({ field, before: base[field] ?? null, after: candidate[field] ?? null })),
    validation: 'Local structure only', eligibleWriter: null, commitState: 'NotSubmitted', readbackState: 'NotAttempted' };
}
