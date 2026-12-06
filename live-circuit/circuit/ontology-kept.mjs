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
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { READS } from './ontology-review.js';

export const DAYS = ['2026-12-05'];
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
  const byRoute = new Map(index.reads.map(r => [r.route.replace(/^GET /, ''), r]));
  const forward = async route => {
    const r = byRoute.get(estateOf(route.split('?')[0]));
    if (!r) return Response.json({ error: { code: 'NOT_KEPT', message: route } }, { status: 404 });
    if (r.body) return Response.json(r.body, { status: r.status });
    const body = r.file === 'details.json.gz' ? details[r.id] : await packed(new URL(r.file, dir));
    return new Response(body, { status: r.status, headers: { 'content-type': 'application/json' } });
  };
  return async path => declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forward, {});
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
