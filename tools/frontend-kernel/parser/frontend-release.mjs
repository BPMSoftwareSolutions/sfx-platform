// Offline companion to the API catalogue. Only the signed-in UI reads the
// selection or admits changes. Each continuation takes an observed receipt.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT } from '../compose.mjs';
import { revisionOf } from './revision.mjs';
import { providerPlan } from './binding.mjs';
import { preflightParser } from './preflight.mjs';

const [mode, file, selectedFile, providerFile] = process.argv.slice(2);
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const command = 'parse-frontend-syntax', id = 'frontend-parser-v1';
const output = resolve(ROOT, 'artifacts/frontend-kernel/revision-40');
await mkdir(output, { recursive: true });
const keep = (name, data) => writeFile(resolve(output, name + '.json'), JSON.stringify(data) + '\n', { mode: 0o600 });
const load = name => read(resolve(output, name + '.json'));

function basis(data) {
  assert.equal(data.command, command);
  assert.match(data.catalogDigest, /^sha256:[a-f0-9]{64}$/);
  assert.equal(data.entry.document.capabilityId, command);
  const active = { manifest: { generation:data.generation }, catalogDigest:data.catalogDigest,
    originals: new Map([[command, data.entry]]) };
  const selection = data.providers.find(p => p.provider.id === id);
  assert.ok(selection);
  return { active, selection };
}

async function change(name, changeKind, fields) {
  const request = {
    contractId: 'declared-change.v1', changeKind,
    payload: { contractId: changeKind + '-change.v1', ...fields,
      verificationCapabilityId: 'read-harness-authoring-state',
      preflight: { input: { changeKind, includeDefinitions: true }, expected: { disposition: 'terminated' } },
      route: { resolvedDisposition: 'terminated' } },
  };
  await keep(name, request);
}
const {active, selection} = basis(await read(file));
if (mode === 'prepare') {
  const { release, reader, report } = await revisionOf(active, selection);
  assert.equal(report.revision, 40);
  assert.ok(JSON.stringify(reader.entry).length < 32 * 1024);
  await keep(command, release);
  await keep(id + '.entry', reader.entry);
  await keep(id + '.dependency', reader.dependency);
  await keep('report', report);
  const plan = providerPlan(reader);
  await change('1-dependency', 'model-declare-semantic-object', {
    object_kind:'DEPENDENCY', namespace_id:'sidefx:dependencies', declared_id:id, semantics_json:reader.dependency });
  plan.port.semantics.authority.userStory.outcome += ' in ' + reader.entry.language + ' and identify the runtime.';
  await change('2-port', 'model-declare-platform-capability', { capability_id:plan.port.id, semantics_json:plan.port.semantics });
  await change('4-label', 'model-set-definition-label', {
    namespace_id:'sidefx:providers', declared_id:id, object_kind:'PROVIDER', version_label:reader.dependency.meaning });
  console.log({ ...report, output });
} else if (mode === 'verify') {
  console.log(await preflightParser(active, selection));
} else if (mode === 'continue') {
  const reader = { entry: await load(id + '.entry'), dependency: await load(id + '.dependency') };
  const report = await load('report');
  assert.equal(report.basis, active.catalogDigest);
  assert.equal(report.provider, selection.provider.digest);
  const selected = await read(selectedFile);
  const provider = providerFile ? await read(providerFile) : undefined;
  const plan = providerPlan(reader, selected, provider);
  if (provider) {
    const candidate = await load(command);
    console.log(await preflightParser(active, { provider, selected }, candidate.cases, candidate.steps));
    await change('5-binding', 'model-declare-port-provider-binding', {
      namespace_id:'sidefx:capability:run-declared-graph', port_id:'run-declared-graph-execute',
      provider_entry_json:plan.binding.entry, overlay_binding_json:plan.binding.overlay });
  } else {
    await change('3-provider', 'model-declare-provider-identity', {
      provider_id:id, name:reader.dependency.meaning, declaration_profile:'sda-platform-capability-catalog.v1',
      expected_digest:selection.provider.digest.slice(7), catalog_json:plan.provider });
  }
  console.log({ dependency:selected.digest, provider:provider?.digest, profile:plan.provider.profile.profileDigest });
} else throw Error('Use prepare or verify with the downloaded basis, or continue with the basis and selected declaration files');
