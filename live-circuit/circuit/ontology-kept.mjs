// The kept evidence of the ontology review, read offline, for the review test (ontology-review.test.mjs) and the desktop
// check (desktop/test/ontology-desktop.mjs). Never served: neither client reads kept evidence.
// docs/ontology-maintenance/evidence/<day>/ keeps the API host's answers to the review's reads (reads.json indexes them;
// circuits.json.gz, details.json.gz keyed by capability, topology.json.gz; a refusal's body in reads.json) and the
// design's documents laid out from the same reads (design/), the tie-out reference. Each read is answered through the
// client's own workspace adapter (clients/api/workspace.mjs), as both clients receive it.
//   keptAnswers(day) → answer(path): the workspace response a read answers, as the gateway and the desktop return it
//   keptReads(day) → { catalogue, details, refused, topology, tried }: the reads as the page holds them after the sample
//   design(day, rel) → a design document laid out from the same reads
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';

export const DAYS = ['2026-12-05'];
const at = day => new URL(`../../docs/ontology-maintenance/evidence/${day}/`, import.meta.url);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const packed = async url => gunzipSync(await readFile(url)).toString('utf8');

export async function keptAnswers(day = DAYS[0]) {
  const dir = at(day), index = await json(new URL('reads.json', dir));
  const details = JSON.parse(await packed(new URL('details.json.gz', dir)));
  const byRoute = new Map(index.reads.map(r => [r.route.replace(/^GET /, ''), r]));
  const forward = async route => {
    const r = byRoute.get(route.split('?')[0]);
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
  const { capabilities: catalogue, readAt: catalogueAt } = (await body('/workspace/circuits')).body;
  const topology = (await body('/workspace/estate-execution/topology')).body;
  // The sample's reads in the order asked; a declaration read apart from it (sample: false) is read in full all the same.
  const tried = index.reads.filter(r => r.id && r.sample !== false).map(r => r.id), details = {}, refused = {};
  for (const id of index.reads.filter(r => r.id).map(r => r.id)) {
    const r = await body(`/workspace/circuits/${encodeURIComponent(id)}/details`);
    if (r.status === 200) details[id] = r.body; else refused[id] = { status: r.status, code: r.body.error ?? null };
  }
  return { catalogue, catalogueAt, details, refused, topology, tried };
}

export const design = (day, rel) => json(new URL('design/' + rel, at(day)));
