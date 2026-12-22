// GET-only corroboration of the signed-in API catalogue. Never stages or admits a run.
// node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/transformation-catalogue.mjs
import assert from 'node:assert/strict';
import { sessionStore } from '../../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { INDEX, ACTIVE, catalogueIndex, verifiedActiveRead } from '../../../live-circuit/circuit/api-catalogue/js/publication.js';
import { stepsOf } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import experience from '../../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json' with { type: 'json' };

const store = sessionStore(), { endpoint } = store.selected();
assert.equal(endpoint, 'https://api-staging.sidefx.io');
const token = store.read(endpoint)?.token;
if (!token) throw Error('Sign in to staging first.');
async function read(path) {
  const response = await declaredWorkspaceResponse(new URL(path, 'https://sidefx-web-staging.azurewebsites.net'), 'GET', route => {
    assert.ok(route.startsWith('/sfx/v1/'));
    return fetch(endpoint + route, { headers: { authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(180000) });
  });
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  return response.json();
}
const index = catalogueIndex(await read(INDEX));
console.log(index.manifest.generation, index.catalogDigest);
const active = await verifiedActiveRead(await read(ACTIVE), new Date().toISOString());
assert.equal(active.catalogDigest, index.catalogDigest);
assert.equal(active.manifest.generation, index.manifest.generation);
const names = experience.consumers.filter(c => c.side === 'backend' && ['capability', 'agent'].includes(c.kind)).map(c => c.id);
for (const id of [...names, 'propose-project-scenarios-fixture']) {
  const selected = active.originals.get(id);
  if (!selected) { console.log(id, 'absent from the selected catalogue'); continue; }
  const command = active.commands.find(c => c.id === id);
  const steps = stepsOf(selected.document);
  console.log(id, command.document.digest, selected.fixtures.length, 'fixtures', steps?.map(s => s.name));
}
