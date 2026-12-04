// The kept evidence of the experience's checks, read offline, for the export test (experience-export.test.mjs) and
// the desktop check (desktop/test/experience-desktop.mjs). Never served: neither client reads kept evidence.
// Two runs: 321bffd5 (the design's run: OV3 handing the work to the executive financial report) in
// docs/capability-experience/evidence/321bffd5, and ebf2933f (OV3 answering "What's MSFT market price today?") read
// from the estate export's folder, unchanged, with the reads the experience makes that it lacks in
// docs/capability-experience/evidence/ebf2933f. Each read is answered through the client's own workspace adapter
// (clients/api/workspace.mjs), as both clients receive it.
//   keptReads(run) → read(path): the body a workspace read answers, or throws with the status it answered
//   pageReads(run) → { run, records, output, circuits }: the run read as the experience page reads a retained run
import { readFile } from 'node:fs/promises';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { recordsOf, timelineOf, capabilitiesOf } from './experience-timeline.js';
import { readCircuit } from './experience-derive.js';
import { inlineGraph } from './observe-panel.js';

const docs = new URL('../../docs/', import.meta.url);
export const RUNS = [
  { id: '321bffd5-2dc3-7ed3-c468-1eaba69bf3b1', kept: new URL('capability-experience/evidence/321bffd5/', docs), folders: ['capability-experience/evidence/321bffd5/'] },
  { id: 'ebf2933f-8545-4190-b881-f1e77325709c', kept: new URL('capability-experience/evidence/ebf2933f/', docs), folders: ['capability-experience/evidence/ebf2933f/', 'estate-playback-export/evidence/ebf2933f/'] },
];
const json = async url => JSON.parse(await readFile(url, 'utf8'));
export const maybe = url => json(url).catch(e => e.code === 'ENOENT' ? null : Promise.reject(e));

// A kept folder answers what it holds. An experience folder keeps an index of API reads (path, status, file); the
// estate export's folder keeps its run read (run.json), its decoded events (events.json) and an index of scenario reads.
async function folderOf(dir) {
  const at = new URL(dir, docs), index = await json(new URL('reads.json', at));
  const byPath = new Map(index.map(r => [r.path, r]));
  const events = await maybe(new URL('events.json', at)), run = await maybe(new URL('run.json', at));
  const forward = async path => {
    if (run && path === '/sfx/v1/runs/' + run.runId) return Response.json(run);
    const r = byPath.get(path);
    if (!r) return Response.json({ error: 'NOT_KEPT', path }, { status: 404 });
    return new Response(await readFile(new URL(r.file, at), 'utf8'), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  };
  return async path => {
    const url = new URL('http://client' + path);
    // The decoded events, paged by their cursors as the adapter pages them.
    const m = /^\/workspace\/runs\/([^/]+)\/events$/.exec(url.pathname);
    if (events && m && run?.runId === m[1]) {
      const after = Number(url.searchParams.get('after') ?? 0), page = events.filter(e => e.cursor > after);
      return { runId: m[1], events: page, nextCursor: page.at(-1)?.cursor ?? after, latestCursor: events.at(-1).cursor, hasMore: false };
    }
    const response = await declaredWorkspaceResponse(url, 'GET', forward, {});
    const body = await response.json();
    if (!response.ok) throw Object.assign(new Error(path + ' answered ' + response.status), { status: response.status, body });
    return body;
  };
}

// Every read a run's kept folders answer, the first folder that holds it answering.
export async function keptReads({ folders }) {
  const kept = await Promise.all(folders.map(folderOf));
  return async path => { let last; for (const r of kept) { try { return await r(path); } catch (e) { last = e; } } throw last; };
}

// The run as the experience page reads a retained run: the run, its records page by page with the graph each marker
// names, its output, and each capability's circuit (experience-derive.js readCircuit).
export async function pageReads(R) {
  const read = await keptReads(R);
  const runs = '/workspace/runs/' + encodeURIComponent(R.id);
  const run = await read(runs);
  const events = [], graphs = new Map();
  for (let after = 0; ;) {
    const page = await read(`${runs}/events?after=${after}`);
    for (const e of page.events) {
      const marker = e.kind === 'graph.captured' && !inlineGraph(e) ? e.payload?.rootExecutionId : null;
      if (marker && !graphs.has(marker)) { try { graphs.set(marker, await read(`${runs}/graph?rootExecutionId=${encodeURIComponent(marker)}`)); } catch (x) { if (x.status !== 409) throw x; } }
      events.push(e);
    }
    if (!page.hasMore || !(page.nextCursor > after)) break;
    after = page.nextCursor;
  }
  let output;
  try { output = { read: true, value: await read(`${runs}/output`) }; } catch (e) { output = { read: false, because: e.message }; }
  const records = recordsOf(events, graphs), built = timelineOf(records);
  const circuits = await Promise.all(capabilitiesOf(built).map(c => readCircuit(read, c, built.run)));
  return { run, records, output, circuits };
}
