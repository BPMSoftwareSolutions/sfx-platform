// Explicit user-session reads only. No machine fallback or selected-target runs.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { configuration } from '../../tools/sfx-api/sfx-api.mjs';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
const { values } = parseArgs({ options: { live: { type: 'boolean' }, start: { type: 'string' }, end: { type: 'string' }, at: { type: 'string' } } });
assert(values.live, 'Explicit --live required');
const connection = configuration({ auth: 'user' });
if (connection.declared) throw new Error('ESTATE_READ_NOT_DECLARED');
async function read(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60000),
    headers: { authorization: 'Bearer ' + connection.token, cookie: '__Host-sfx-session=' + connection.token } });
  if (!response.ok) throw new Error('Hosted Estate read returned HTTP ' + response.status);
  return response.json();
}
const scopes = await read(new URL('/api/circuit/v1/estate-execution/scopes', connection.endpoint));
const end = values.end ?? new Date().toISOString(), start = values.start ?? new Date(Date.parse(end) - 900000).toISOString();
const url = new URL('/api/circuit/v1/estate-execution/snapshot', connection.endpoint);
url.search = new URLSearchParams({ estate: scopes.estates[0].id, start, end, at: values.at ?? end });
const doc = validateReaderSnapshot(await read(url), { principalId: scopes.principalId, estate: scopes.estates[0].id, start, end });
const model = projectReaderEstate(doc);
console.log(JSON.stringify({ result: 'PASS', endpoint: connection.endpoint, estate: doc.estate, interval: doc.interval, asOf: doc.asOf,
  capabilities: model.capabilities.length, relationships: model.relationships.length, counts: model.counts,
  calls: model.calls.length, partial: !model.complete, sources: model.sources, diagnostics: model.diagnostics,
  reads: Object.fromEntries(Object.entries(doc.reads).map(([name, r]) => [name, { capability: r.capability, runId: r.runId, readAt: r.readAt }])),
  selectedTargetInvocations: 0, semanticWrites: 0, userObservedLiveFlow: 'pending' }, null, 2));
