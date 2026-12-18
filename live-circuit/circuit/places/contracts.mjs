// A local, explicitly proposed contract profile. Provider kinds are open strings.
// This UI projects fields; it does not implement any provider's behavior.
const widgets = new Set(['text', 'multiline', 'number', 'boolean', 'select', 'reference']);
export const contractLimit = 1024 * 1024;
export function validateContract(contract) {
  if (!contract || contract.contract !== 'provider-configuration-contract' || contract.version !== 1
    || typeof contract.id !== 'string' || !contract.id || typeof contract.title !== 'string'
    || !Array.isArray(contract.fields) || contract.fields.length > 100) throw new Error('PROVIDER_CONTRACT_UNSUPPORTED');
  const ids = new Set();
  for (const field of contract.fields) {
    if (!field || typeof field.id !== 'string' || !/^[a-zA-Z][\w.-]{0,100}$/.test(field.id) || ['__proto__', 'constructor', 'prototype'].includes(field.id) || ids.has(field.id)
      || typeof field.label !== 'string' || !widgets.has(field.widget) || field.secret === true) throw new Error('PROVIDER_FIELD_UNSUPPORTED');
    if (field.widget === 'select' && (!Array.isArray(field.options) || !field.options.length || !field.options.every(x => typeof x === 'string'))) throw new Error('PROVIDER_OPTIONS_INVALID');
    ids.add(field.id);
  }
  return contract;
}
export function validateValues(contract, values) {
  validateContract(contract);
  const findings = [];
  for (const f of contract.fields) {
    const v = values[f.id];
    if (f.required && (v === undefined || v === '')) findings.push(`${f.label}: required`);
    if (v === undefined || v === '') continue;
    if (f.widget === 'number' && (typeof v !== 'number' || !Number.isFinite(v))) findings.push(`${f.label}: finite number required`);
    if (f.widget === 'boolean' && typeof v !== 'boolean') findings.push(`${f.label}: boolean required`);
    if (f.widget === 'select' && !f.options.includes(v)) findings.push(`${f.label}: declared option required`);
    if (['text', 'multiline', 'reference'].includes(f.widget) && typeof v !== 'string') findings.push(`${f.label}: text required`);
  }
  for (const key of Object.keys(values)) if (!contract.fields.some(f => f.id === key)) findings.push(`${key}: undeclared field`);
  return findings;
}
export function providerDraft(contract, values) {
  const findings = validateValues(contract, values);
  return { contract: 'sidefx.local-provider-draft.v1', authority: 'local-unadmitted', configurationContract: contract,
    values: structuredClone(values), findings, commitState: 'NotSubmitted',
    gaps: ['Hosted contract resolution', 'Reference validation', 'Eligible writer', 'Concurrency evaluation', 'Receipt and verified readback'] };
}
