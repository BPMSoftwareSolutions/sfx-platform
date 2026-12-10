// GET only. Times from a replay and historical event timestamps have different origins.
// node tools/live-circuit/replay-run-circuits.mjs RUN [--kept] [--log isolated.tsv web|desktop] [--project --compare] [--qualify] [--progress]
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { capabilitiesOf } from '../../live-circuit/circuit/experience-timeline.js';
import { paced, declarationReads, runRead } from '../../live-circuit/circuit/workbench/js/reads.js';
import { runCircuits, circuitCache } from '../../live-circuit/circuit/workbench/js/run-circuits.js';
import { W } from '../../live-circuit/circuit/workbench/js/data.js';

const [id, ...args] = process.argv.slice(2);
if (!id) throw Error('Supply a retained run ID');
const log = args.indexOf('--log'), app = args[log + 2];
if (log >= 0 && !['web', 'desktop'].includes(app)) throw Error('Supply an isolated balancer TSV and its app');
let get, run = id;
if (args.includes('--kept')) {
  const { keptReads, RUNS } = await import('../../live-circuit/circuit/experience-kept.mjs');
  const matches = RUNS.filter(r => r.id.startsWith(id));
  if (matches.length !== 1) throw Error('Expected one retained evidence match');
  run = matches[0].id;
  get = await keptReads(matches[0]);
} else {
  const store = sessionStore(), { endpoint } = store.selected(), token = store.read(endpoint)?.token;
  if (!token) throw Error('No saved sfx login session');
  get = async path => {
    const response = await declaredWorkspaceResponse(new URL(path, 'http://client'), 'GET',
      route => fetch(endpoint + route, { redirect: 'error', headers: { authorization: 'Bearer ' + store.read(endpoint).token } }));
    if (response.status !== 200) {
      const failure = await response.json().catch(() => null);
      const code = failure?.error?.code ?? failure?.error;
      throw Object.assign(Error('HTTP ' + response.status + ' ' + (code ?? '')), { status: response.status, code });
    }
    return response.json();
  };
}
const shared = declarationReads(), recorded = new Map(), paths = new Set();
async function pass(warm, project = args.includes('--project')) {
  const cache = circuitCache(), start = performance.now(), chips = new Map();
  let reads = 0, bytes = 0;
  const retries = [];
  // Qualification may wait out a transient refusal. Count every retry separately.
  // The default replay always measures the unmodified client request sequence.
  async function request(path) {
    for (let attempt = 1; ; attempt++) {
      try { return await get(path); }
      catch (error) {
        if (!args.includes('--qualify') || attempt >= 4 ||
            !([502, 503, 504].includes(error.status) || error.code === 'CIRCUIT_PROJECTION_UNAVAILABLE')) throw error;
        retries.push({ path: path.split('?')[0], status: error.status, attempt });
        await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
      }
    }
  }
  const routes = {};
  const read = paced(async path => {
    const kind = path.split('?')[0].split('/').at(-1);
    routes[kind] = (routes[kind] ?? 0) + 1;
    const body = await request(path).finally(() => {
      if (args.includes('--progress')) console.error(Math.round(performance.now() - start), path.split('?')[0]);
    });
    if (path.startsWith('/workspace/circuit')) bytes += Buffer.byteLength(JSON.stringify(body));
    if (!warm && path.startsWith('/workspace/runs/')) recorded.set(path, body);
    if (path.startsWith('/workspace/circuits/')) { reads++; paths.add(path.slice('/workspace'.length)); }
    return body;
  });
  const result = await runCircuits(read, run, W, { shared: project || !args.includes('--project') ? shared : null, cache, project, drawn(d) {
    const ms = Math.round(performance.now() - start);
    for (const name of d.reached) {
      if (!chips.has(name)) chips.set(name, { name, layoutMs: null, wordsMs: null });
      const chip = chips.get(name);
      if (!cache.circuits[name] || d.unread.includes(name)) continue;
      chip.layoutMs ??= ms;
      if (!d.pending.includes(name) && !d.refused[name]) chip.wordsMs ??= ms;
    }
  } });
  if (result.unread.length || Object.keys(result.refused).length) process.exitCode = 1;
  return { reads, routes, ...(args.includes('--qualify') && { retries }), bytes, svgDigest: createHash('sha256').update(result.svg).digest('hex'), elapsedMs: Math.round(performance.now() - start), chips: [...chips.values()], refused: result.refused };
}
const cold = await pass(false);
if (args.includes('--progress')) console.error(JSON.stringify(cold));
const warm = await pass(true);
if (args.includes('--progress')) console.error(JSON.stringify(warm));
// Match the actual execution roots. A wrapper graph may precede the first visible capability.
const { built, records } = await runRead(async path => recorded.get(path), run);
const reached = Object.fromEntries(capabilitiesOf(built).map(({ capability, roots }, index) => {
  const event = records.map(r => r.apiEvent).find(e => roots.includes(e?.payload?.rootExecutionId) &&
    (e.payload.canonicalGraphDigest || e.kind === 'graph.captured' ||
      (index > 0 && e.payload.capabilityId === capability && /invocation/.test(e.kind))));
  return [capability, event?.at ?? null];
}));
const report = { run, source: args.includes('--kept') ? 'retained files' : 'API', reached, cold, warm };
if (args.includes('--compare')) {
  report.original = await pass(true, false);
  report.sameDrawing = report.original.svgDigest === cold.svgDigest && cold.svgDigest === warm.svgDigest;
  if (!report.sameDrawing || !cold.routes.drawing || cold.routes.scenario || cold.routes.details) process.exitCode = 1;
}
if (log >= 0) {
  // Never attribute a shared window to a run automatically. Require one successful answer per expected path.
  const [header, ...rows] = (await readFile(args[log + 1], 'utf8')).trim().split(/\r?\n/);
  const columns = header.split('\t');
  const answers = rows.map(row => Object.fromEntries(row.split('\t').map((v, i) => [columns[i], v])));
  const normalized = path => {
    const url = new URL(path, 'https://log.invalid');
    url.searchParams.sort();
    return url.pathname + url.search;
  };
  const end = path => {
    const hits = answers.filter(a => a.status === '200' && a.route?.startsWith('/circuits/') && normalized(a.route) === normalized(path));
    return hits.length === 1 ? hits[0].end : null;
  };
  report.balancer = { app, availability: cold.chips.map(({ name }) => {
    const own = [...paths].filter(p => decodeURIComponent(p.split('/')[2]) === name);
    const scenarios = own.filter(p => p.includes('/scenario')).map(end);
    const layout = scenarios.length && scenarios.every(Boolean) ? scenarios.sort().at(-1) : null;
    const details = end(own.find(p => p.includes('/details')));
    return { name, layout, words: layout && details ? [layout, details].sort().at(-1) : null };
  }) };
}
console.log(JSON.stringify(report, null, 2));
