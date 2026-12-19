// Keep a finished publish-host-capabilities run's trace as evidence for the catalogue page's progress drawing. Retained, published reads only
// (a signed-in staging CLI session), one at a time; it admits nothing. Only what progress is drawn from is kept: each event's kind and cursor,
// a cell's testimony (its cell and duration), a crossing's subject, reference and time, and the run's own start and end. No input, outcome,
// document or identity is kept.
//   node tools/live-circuit/publisher-trace.mjs <run id> <out.json>
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { declaredRunBody } from '../../clients/api/run-response.mjs';
import { sessionStore } from '../../clients/api/session-store.mjs';

const KEEP = ['testimonyType', 'cellId', 'durationMilliseconds', 'subject', 'ref', 'at', 'state', 'startedAt', 'endedAt'];

/** @param {{ events: any[] }} trace @param {any} receipt */
export function reducedTrace(trace, receipt) {
  const events = trace.events.map(({ kind, cursor, payload }) => {
    const kept = Object.fromEntries(KEEP.filter(k => payload && Object.hasOwn(payload, k)).map(k => [k, payload[k]]));
    if (kind === 'run.admitted') kept.subject = payload?.capability?.subject ?? null;
    return { kind, cursor, payload: kept };
  });
  return { contractId: 'publisher-trace.v1', runId: trace.runId, operation: receipt.operation, status: receipt.status, generation: receipt.generation,
    fixtures: (receipt.fixtures ?? []).map(f => ({ ordinal: f.fixtureOrdinal, capabilityId: f.capabilityId, passed: f.passed })), events };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, out] = process.argv.slice(2);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id ?? '') || !out) throw Error('Supply a finished publisher run ID and an output file.');
  const store = sessionStore(), { endpoint } = store.selected();
  if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Select staging first.');
  const token = store.read(endpoint)?.token;
  if (!token) throw Error('Sign in to staging first.');
  const get = async (/** @type {string} */ path) => {
    const url = new URL('/sfx/v1/' + path, endpoint);
    const response = await fetch(url, { redirect: 'error', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(180000) });
    if (!response.ok) throw Error('Retained read failed with HTTP ' + response.status);
    return declaredRunBody(url, await response.json());
  };
  const receipt = await get('runs/' + id + '/output');
  const trace = await get('runs/' + id + '/events');
  if (trace.hasMore) throw Error('The trace has more events than one read answers.');
  const kept = reducedTrace({ ...trace, runId: id }, receipt?.output ?? receipt);
  writeFileSync(out, JSON.stringify(kept) + '\n', { flag: 'wx' });
  const kinds = {};
  for (const e of kept.events) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
  console.log({ runId: id, operation: kept.operation, status: kept.status, generation: kept.generation, events: kept.events.length, kinds });
}
