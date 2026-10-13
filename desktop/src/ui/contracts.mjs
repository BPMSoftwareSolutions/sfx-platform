// A local, explicitly proposed contract profile. Provider kinds are open strings.
// This UI projects fields; it does not implement any provider's behavior.
const widgets = new Set(['text', 'multiline', 'number', 'boolean', 'select', 'reference']);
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
export const exampleContracts = [
  { id: 'example.model', title: 'Model provider', fields: [
    { id: 'model', label: 'Configured model reference', widget: 'reference', required: true },
    { id: 'instructions', label: 'Instruction segment', widget: 'multiline', required: true },
    { id: 'credential', label: 'Credential reference', widget: 'reference' }
  ] },
  { id: 'example.api', title: 'API connector', fields: [
    { id: 'catalog', label: 'Catalog reference (for example RapidAPI)', widget: 'reference' },
    { id: 'operation', label: 'Declared operation', widget: 'reference', required: true },
    { id: 'endpoint', label: 'Endpoint template', widget: 'text', required: true },
    { id: 'credential', label: 'Credential reference', widget: 'reference' }
  ] },
  { id: 'example.database', title: 'Database connector', fields: [
    { id: 'connection', label: 'Connection reference', widget: 'reference', required: true },
    { id: 'operation', label: 'Declared query operation', widget: 'reference', required: true },
    { id: 'result', label: 'Result contract reference', widget: 'reference', required: true }
  ] },
  { id: 'example.catalog', title: 'Catalog service', fields: [
    { id: 'catalog', label: 'Catalog reference (for example CNCF)', widget: 'reference', required: true },
    { id: 'dataset', label: 'Dataset', widget: 'text', required: true },
    { id: 'revision', label: 'Source revision policy', widget: 'select', options: ['Pinned', 'Capture on request'] }
  ] },
  { id: 'example.region', title: 'UI Region provider', fields: [
    { id: 'package', label: 'Provider package reference', widget: 'reference', required: true },
    { id: 'version', label: 'Selected version', widget: 'text', required: true },
    { id: 'region', label: 'Declared region', widget: 'text', required: true },
    { id: 'manifest', label: 'Manifest digest', widget: 'text', required: true }
  ] }
].map(c => ({ contract: 'provider-configuration-contract', version: 1, status: 'local-example-not-admitted', ...c }));
