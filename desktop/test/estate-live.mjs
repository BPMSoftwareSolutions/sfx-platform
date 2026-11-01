// Explicit user-session reads only. No machine fallback or selected-target runs.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { configuration } from '../../tools/sfx-api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../tools/sfx-api/workspace.mjs';
import { readRetainedEstate, validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
const { values } = parseArgs({ options: { live: { type: 'boolean' }, start: { type: 'string' }, end: { type: 'string' }, at: { type: 'string' } } });
assert(values.live, 'Explicit --live required');
const connection = configuration({ auth: 'user' });
async function read(route) {
  const response = await declaredWorkspaceResponse(new URL(route, connection.endpoint), 'GET', path => fetch(connection.endpoint + path,
    { redirect: 'error', signal: AbortSignal.timeout(60000), headers: { authorization: 'Bearer ' + connection.token } }));
  if (!response.ok) throw new Error('Hosted Estate read returned HTTP ' + response.status);
  return response.json();
}
const scopes = await read('/workspace/estate-execution/scopes');
const end = values.end ?? new Date().toISOString(), start = values.start ?? new Date(Date.parse(end) - 900000).toISOString();
const estate = scopes.estates.find(s => s.read)?.id;
const doc = validateReaderSnapshot(await readRetainedEstate(scopes, estate, { start, end }, values.at ?? end, read),
  { principalId: scopes.principalId, estate, start, end });
const model = projectReaderEstate(doc);
console.log(JSON.stringify({ result: 'PASS', endpoint: connection.endpoint, estate: doc.estate, interval: doc.interval, asOf: doc.asOf,
  capabilities: model.capabilities.length, relationships: model.relationships.length, counts: model.counts,
  calls: model.calls.length, partial: !model.complete, sources: model.sources, diagnostics: model.diagnostics,
  reads: Object.fromEntries(Object.entries(doc.reads).map(([name, r]) => [name, { capability: r.capability, method: r.method, path: r.path }])),
  selectedTargetInvocations: 0, semanticWrites: 0, userObservedLiveFlow: 'pending' }, null, 2));
