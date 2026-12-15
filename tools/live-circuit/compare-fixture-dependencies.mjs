// One published read. Only the reviewed transformation leaves enter the
// isolated C# comparison. No run admission, catalogue write or fixture dump.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { activeRead } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { storedText } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';

const { values } = parseArgs({ options: {
  api: { type: 'string' }, sda: { type: 'string' }, tests: { type: 'string' },
  pairs: { type: 'string', default: '3' }
} });
if (!values.api || !values.sda || !values.tests || !/^[1-9]\d*$/.test(values.pairs))
  throw Error('Supply --api, --sda and --tests paths and optionally --pairs N');
const api = resolve(values.api);
const read = JSON.parse(readFileSync(resolve(api, 'catalog/maintenance/read-host-fixture-dependencies/capability.json')));
const [binding] = read.graphSource.interfaceAuthority.portBindings;
const profiles = binding.configuration.expression.bindings.profiles.value;
const store = sessionStore(), { endpoint } = store.selected();
if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Select staging first');
const token = store.read(endpoint)?.token;
if (!token) throw Error('Sign in to staging first');
const response = await fetch(endpoint + '/sfx/v1/host-catalog/active', {
  redirect: 'error', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(120000)
});
if (!response.ok) throw Error('Active catalogue HTTP ' + response.status);
const { manifest, catalogDigest, originals } = activeRead(await response.json(), '');
let firstOrdinal = 1;
const selected = [];
for (const { capabilityId, documentDigest, fixtures } of manifest.capabilities) {
  const profile = profiles[capabilityId];
  if (profile) {
    if (profile.documentDigest !== documentDigest || profile.fixtures.length !== fixtures.length)
      throw Error('Review the new revision or fixture list of ' + capabilityId);
    if (profile.fixtures.every(f => !f.after.length && !f.reads.length && !f.writes.length))
      selected.push({ firstOrdinal, fixtures, text: storedText(originals.get(capabilityId).document) });
  }
  firstOrdinal += fixtures.length;
}
if (!Object.keys(profiles).every(name => originals.has(name))) throw Error('Incomplete comparison basis');
console.log({ generation: manifest.generation, catalogDigest, fixtures: firstOrdinal - 1, leaves: selected.length });
const result = spawnSync('python', ['-X', 'utf8', 'tools/tests/catalog-delivery.py', '--sda', resolve(values.sda),
  '--tests', resolve(values.tests), '--fixture-catalog', '--pairs', values.pairs], {
  cwd: api, stdio: ['pipe', 'inherit', 'inherit'], input: JSON.stringify(selected)
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
