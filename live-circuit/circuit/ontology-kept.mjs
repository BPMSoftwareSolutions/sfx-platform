// The kept evidence of the ontology review, read offline, for the review test (ontology-review.test.mjs) and the desktop
// check (desktop/test/ontology-desktop.mjs). Never served: neither client reads kept evidence.
// docs/ontology-maintenance/evidence/<day>/ keeps the API host's answers to the review's reads (reads.json indexes them;
// circuits.json.gz, details.json.gz keyed by capability, topology.json.gz; a refusal's body in reads.json) and the
// design's documents laid out from the same reads (design/), the tie-out reference. Each read is answered through the
// client's own workspace adapter (clients/api/workspace.mjs), as both clients receive it.
// The reads were kept from the estate's own routes on 2026-12-05, before the screens' backends were published. The
// backends (READS) pass those answers through: the declarations and the topology byte for byte, a declaration all but its
// readAt (sfx-api deploy/gke/README.md, 2026-12-06). So each backend's route is answered with what its estate route
// answered, and any other route is not kept.
//   keptAnswers(day) → answer(path): the workspace response a read answers, as the gateway and the desktop return it
//   keptReads(day) → { catalogue, details, refused, topology, tried, catalogueRoute }: the reads as the page holds them
//     after the sample, with the route the catalogue was read from
//   design(day, rel) → a design document laid out from the same reads
// The screens' later backends were read on 2026-12-06 (LATER): the review history, the change sets the caller kept, and
// two runs of the declaration set read back by their IDs. Each is kept under its own route and answered the same way.
//   keptBackends() → { history, changeSets, changeSet(runId) → { status, body }, declarationSets: [output] }
//   keptRuns(day) → { run(admission) → { runId, output }, reviews() }: the runs a person's action starts, answered from the
//     kept evidence as the API host answers them (see keptRuns)
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { READS, RUNS } from './ontology-review.js';

export const DAYS = ['2026-12-05'];
export const LATER = '2026-12-06';
const at = day => new URL(`../../docs/ontology-maintenance/evidence/${day}/`, import.meta.url);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const packed = async url => gunzipSync(await readFile(url)).toString('utf8');
// A backend's route as the API host serves it, and the client's workspace path for it.
const served = route => route.replace(/^GET /, ''), workspace = route => '/workspace' + served(route).replace(/^\/sfx\/v1/, '');
// The estate route a backend's route passes through; none for any other route.
const declarationAt = served(READS.declaration).replace('{id}', '');
const estateOf = path => path === served(READS.catalogue) ? '/sfx/v1/circuits'
  : path === served(READS.topology) ? '/sfx/v1/estate-execution/topology'
  : path.startsWith(declarationAt) && !path.slice(declarationAt.length).includes('/') ? `/sfx/v1/circuits/${path.slice(declarationAt.length)}/details`
  : null;

export async function keptAnswers(day = DAYS[0]) {
  const dir = at(day), index = await json(new URL('reads.json', dir));
  const details = JSON.parse(await packed(new URL('details.json.gz', dir)));
  // The day's own reads, then the later backends' answers under their own routes.
  const later = day === LATER ? [] : (await json(new URL('reads.json', at(LATER)))).reads.map(r => ({ ...r, dir: at(LATER) }));
  const byRoute = new Map([...later, ...index.reads.map(r => ({ ...r, dir }))].map(r => [r.route.replace(/^GET /, ''), r]));
  const forward = async route => {
    const path = route.split('?')[0], r = byRoute.get(estateOf(path) ?? path);
    if (!r) return Response.json({ error: { code: 'NOT_KEPT', message: route } }, { status: 404 });
    if (r.body) return Response.json(r.body, { status: r.status });
    const body = r.file === 'details.json.gz' ? details[r.id] : await packed(new URL(r.file, r.dir));
    return new Response(body, { status: r.status, headers: { 'content-type': 'application/json' } });
  };
  return async path => declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forward, {});
}

// The later backends' answers, as the client's workspace adapter gives them to the page.
export async function keptBackends() {
  const answer = await keptAnswers(), index = await json(new URL('reads.json', at(LATER)));
  const body = async path => { const r = await answer(path); return { status: r.status, body: await r.json() }; };
  const history = (await body(workspace(READS.reviews))).body, changeSets = (await body(workspace(READS.changeSets))).body;
  const changeSet = runId => body(workspace(READS.changeSet).replace('{runId}', encodeURIComponent(runId)));
  const outputs = index.reads.map(r => served(r.route)).filter(p => /^\/sfx\/v1\/runs\/[^/]+\/output$/.test(p));
  const declarationSets = await Promise.all(outputs.map(async p => (await body('/workspace' + p.slice('/sfx/v1'.length))).body));
  return { history, changeSets, changeSet, declarationSets };
}

/**
 * The runs a person's action starts, answered as the API host answers them, from the kept evidence. A declaration-set
 * run reads its page from the day's kept declarations, each cut to the sets it names, in the order asked; a declaration
 * the details read refused is answered as the later evidence's run answered a refusal of the same code; a page past the
 * run's bound is refused before anything is read. A review is kept as it was sent, and the history lists the reviews kept
 * here, newest first, before those the evidence kept, six at most (list-ontology-reviews).
 */
export async function keptRuns(day = DAYS[0]) {
  const reads = await keptReads(day), { history, declarationSets } = await keptBackends();
  const failed = new Map(declarationSets.flatMap(o => o.declarations).filter(e => e.status !== 'READ').map(e => [e.code, e.status]));
  const cut = (d, sets) => (sets ? { ...d, sets: Object.fromEntries(Object.entries(d.sets).filter(([k]) => sets.includes(k))) } : d);
  const kept = [];
  let n = 0;
  const run = ({ subject, input }) => {
    const runId = `kept-run-${++n}`, payload = input?.payload ?? {};
    if (subject === RUNS.declarations.capability) {
      const ids = payload.capabilityIds;
      if (!Array.isArray(ids) || !ids.length || ids.length > RUNS.declarations.page || ids.some(id => !id))
        return { runId, output: { contractId: 'ontology-declaration-set.v1', status: 'REFUSED', code: declarationSets.find(o => o.status !== 'READ').code, declarations: [] } };
      const declarations = ids.map(id => reads.details[id] ? { capabilityId: id, status: 'READ', code: null, details: cut(reads.details[id], payload.sets) }
        : { capabilityId: id, status: failed.get(reads.refused[id]?.code) ?? 'NOT_KEPT', code: reads.refused[id]?.code ?? 'NOT_KEPT', details: null });
      return { runId, output: { contractId: 'ontology-declaration-set.v1', status: 'READ', code: null, declarations } };
    }
    if (subject === RUNS.review.capability) {
      const review = payload.review;
      if (!review?.read?.at || !review.findings) return { runId, output: { contractId: 'ontology-review-kept.v1', status: 'REFUSED', code: 'ONTOLOGY_REVIEW_INVALID', review: null } };
      kept.unshift({ runId, keptAt: new Date().toISOString(), review });
      return { runId, output: { contractId: 'ontology-review-kept.v1', status: 'KEPT', code: null, review } };
    }
    return { runId, output: null };
  };
  return { run, reviews: () => ({ ...history, reviews: [...kept, ...history.reviews].slice(0, 6) }) };
}

// The reads as the page holds them once the catalogue, the topology and the sample are read, in the order the review asked.
export async function keptReads(day = DAYS[0]) {
  const answer = await keptAnswers(day), index = await json(new URL('reads.json', at(day)));
  const body = async path => { const r = await answer(path); return { status: r.status, body: await r.json() }; };
  const { capabilities: catalogue, readAt: catalogueAt } = (await body(workspace(READS.catalogue))).body;
  const topology = (await body(workspace(READS.topology))).body;
  const catalogueRoute = index.reads.find(r => r.file === 'circuits.json.gz').route;
  // The sample's reads in the order asked; a declaration read apart from it (sample: false) is read in full all the same.
  const tried = index.reads.filter(r => r.id && r.sample !== false).map(r => r.id), details = {}, refused = {};
  for (const id of index.reads.filter(r => r.id).map(r => r.id)) {
    const r = await body(workspace(READS.declaration).replace('{id}', encodeURIComponent(id)));
    if (r.status === 200) details[id] = r.body; else refused[id] = { status: r.status, code: r.body.error ?? null };
  }
  return { catalogue, catalogueAt, details, refused, topology, tried, catalogueRoute };
}

export const design = (day, rel) => json(new URL('design/' + rel, at(day)));
