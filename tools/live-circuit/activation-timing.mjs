// Retained reads only. Keep inputs, outcomes and identities out of the report.
import { pathToFileURL } from 'node:url';
import { declaredRunBody } from '../../clients/api/run-response.mjs';
import { sessionStore } from '../../clients/api/session-store.mjs';

function check(value) {
  if (!value) throw Error('Incomplete or mismatched publisher evidence');
}

export function activationTiming({ runId, events, hasMore, latestCursor }, receipt, retained = null) {
  const first = events[0], last = events.at(-1);
  check(!hasMore && events.length === latestCursor && events.every((e, i) => e.cursor === i + 1)
    && first?.kind === 'run.admitted' && first.payload.capability.subject === 'publish-host-capabilities'
    && last.kind === 'run.exited' && last.payload.state === 'completed' && runId && runId === receipt.runId
    && receipt.contractId === 'host-catalog-receipt.v1' && ['activate', 'rollback'].includes(receipt.operation)
    && receipt.status === 'ACTIVATED' && receipt.failures.length === 0 && Array.isArray(receipt.fixtures));
  const cells = {};
  for (const { kind, cursor, payload } of events) {
    if (kind !== 'observation' || payload.testimonyType !== 'cell-execution-testimony.v1') continue;
    const key = /^cell:mechanic:publish-host-capabilities(?:-select|-verify)?\.([a-z-]+)$/.exec(payload.cellId)?.[1];
    if (!key) continue;
    check(!cells[key] && Number.isFinite(payload.durationMilliseconds) && payload.durationMilliseconds >= 0);
    cells[key] = { cursor, ms: Math.round(payload.durationMilliseconds) };
  }
  const phases = ['select-prepare', 'select', 'plan', 'fixtures', 'judge', 'activate', 'receipt'];
  phases.forEach((key, i) => check(cells[key]?.cursor > (i ? cells[phases[i - 1]].cursor : 0)));
  // Outer deliveries remain ordered. Each pair owns one measured interval.
  const pair = 'verify-host-catalog-pair';
  function calls(before, after) {
    const crossings = events.filter(e => e.cursor > cells[before].cursor && e.cursor < cells[after].cursor
      && ['run-host-catalog-fixture', pair].includes(e.payload?.subject)
      && ['crossing-started', 'crossing-ended'].includes(e.kind));
    const durations = [];
    for (let i = 0; i < crossings.length; i += 2) {
      const a = crossings[i], b = crossings[i + 1];
      check(a.kind === 'crossing-started' && b?.kind === 'crossing-ended' && a.payload.ref === b.payload.ref
        && a.payload.subject === b.payload.subject);
      const ms = Date.parse(b.payload.at) - Date.parse(a.payload.at);
      check(ms >= 0);
      durations.push({ ms, width: a.payload.subject === pair ? 2 : 1 });
    }
    return durations;
  }
  const selections = calls('select-prepare', 'select');
  const commands = selections.reduce((n, call) => n + call.width, 0);
  const times = calls('plan', 'fixtures');
  check(times.reduce((n, call) => n + call.width, 0) === receipt.fixtures.length);
  receipt.fixtures.forEach((f, i) => {
    check(f.fixtureOrdinal === i + 1 && f.runId === runId && f.passed === true && !f.failure
      && f.authorityRevision === receipt.generation + '@' + receipt.candidateDigest);
  });
  let offset = 0;
  const fixtureCalls = times.map(({ ms, width }) => {
    const group = receipt.fixtures.slice(offset, offset + width);
    offset += width;
    return width === 1 ? { ordinal: offset, command: group[0].capabilityId, ms }
      : { ordinals: group.map(f => f.fixtureOrdinal), commands: group.map(f => f.capabilityId), ms };
  });
  const start = Date.parse(events.find(e => e.kind === 'run.started')?.payload.startedAt);
  const exit = Date.parse(last.payload.endedAt);
  check(exit >= start);
  let retainedMs = null, postExitMs = null;
  if (retained) {
    const end = Date.parse(retained.completedAt);
    check(retained.runId === runId && retained.state === 'completed' && end >= exit && start >= Date.parse(retained.admittedAt));
    retainedMs = end - Date.parse(retained.admittedAt);
    postExitMs = end - exit;
  }
  return { runId, authorityRevision: first.payload.authorityRevision, generation: receipt.generation, commands,
    selectionDeliveries: selections.length, fixtures: receipt.fixtures.length, fixtureDeliveries: times.length,
    retainedMs, runMs: exit - start, postExitMs, cells, fixtureCalls };
}

export async function compareReadback(active, output, verify) {
  async function timed(read) {
    const start = performance.now();
    const value = await read();
    return { value, ms: Math.round(performance.now() - start) };
  }
  async function pair(parallel) {
    const start = performance.now();
    let a, r;
    if (parallel) [a, r] = await Promise.all([timed(active), timed(output)]);
    else {
      r = await timed(output);
      a = await timed(active);
    }
    const elapsedMs = Math.round(performance.now() - start);
    check(verify(a.value, r.value));
    return { elapsedMs, activeMs: a.ms, outputMs: r.ms };
  }
  return { sequential: await pair(false), parallel: await pair(true) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const compare = process.argv[2] === '--readback';
  const ids = process.argv.slice(compare ? 3 : 2);
  if (compare && ids.length !== 1) throw Error('Compare only the current activation.');
  if (!ids.length || ids.some(id => !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)))
    throw Error('Supply retained activation or rollback run IDs.');
  const store = sessionStore(), { endpoint } = store.selected();
  if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Select staging first.');
  const token = store.read(endpoint)?.token;
  if (!token) throw Error('Sign in to staging first.');
  async function get(path) {
    const url = new URL('/sfx/v1/' + path, endpoint);
    const response = await fetch(url, { redirect: 'error', headers: { authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error('Retained read failed with HTTP ' + response.status);
    const body = await response.json();
    return path.startsWith('runs/') ? declaredRunBody(url, body) : body;
  }
  const { runs } = await get('retained-runs?capabilityId=publish-host-capabilities&limit=200');
  for (const id of ids) {
    // Avoid overlapping large reads on the service being measured. Only the
    // explicit --readback experiment below needs concurrent requests.
    const receipt = await get('runs/' + id + '/output');
    const trace = await get('runs/' + id + '/events');
    const { fixtureCalls, ...timing } = activationTiming(trace, receipt, runs.find(r => r.runId === id));
    if (compare) {
      const { activeRead, activationEvidence } = await import('../../live-circuit/circuit/api-catalogue/js/publication.js');
      check(receipt.operation === 'activate');
      timing.readback = await compareReadback(
        async () => activeRead(await get('host-catalog/active'), new Date().toISOString()),
        () => get('runs/' + id + '/output'),
        (active, output) => {
          const evidence = activationEvidence(active, [{ runId: id, output }]);
          return active.catalogDigest === receipt.candidateDigest && output.fixtures.length === timing.fixtures
            && evidence?.passed.length === timing.fixtures && !evidence.mismatched.length
            && active.manifest.capabilities.reduce((n, c) => n + c.fixtures.length, 0) === timing.fixtures;
        });
    }
    const pairs = fixtureCalls.filter(call => call.ordinals);
    const slowest = fixtureCalls.sort((a, b) => b.ms - a.ms).slice(0, 5);
    console.log(JSON.stringify({ ...timing, verificationMs: timing.cells.select.ms + timing.cells.fixtures.ms,
      selectionPairs: timing.commands - timing.selectionDeliveries, fixturePairs: pairs, slowest }, null, 2));
  }
}
