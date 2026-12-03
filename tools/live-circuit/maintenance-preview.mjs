import {pathToFileURL} from 'node:url';
// node tools/live-circuit/maintenance-preview.mjs [port]
// Loopback only. Serves Explorer over a retained scenario with synthetic
// navigation, and replays that scenario's retained observer capture on /events.
// Observe stays unconfigured: no live service, admission or write.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

const deck = JSON.parse(await readFile(new URL('../../docs/replay-timing-fidelity/scene.json',import.meta.url)));
export const capture = await readFile(new URL('../../docs/replay-timing-fidelity/capture.sse',import.meta.url));
const { capabilityId,namespaceId } = deck;
const sets = { capability_navigation:[{row_kind:'POLICY',state:'RESOLVED',label:'fixture'},
  ...deck.scenarios.map(s => ({row_kind:'SCENARIO',scenario_id:s.id,scenario_version_pk:s.versionPk,is_root:s.isRoot})),{row_kind:'COORDINATE',coordinate:'fixture',label:'Fixture'}] };
for (const kind of new Set(deck.nodes.map(n => n.kind))) {
  // Keep result-set identities independent of the drawing's part vocabulary.
  // The console must follow source_result_set even when the two names differ.
  const set='fixture_records_'+kind;
  sets[set] = deck.nodes.filter(n => n.kind === kind);
  sets.capability_navigation.push({ row_kind:'NODE',coordinate:'fixture',node:kind,label:kind,source_result_set:set,
    state:'POPULATED',presentation:'field-list',item_count:sets[set].length,declaration:JSON.stringify({sceneKey:'{id}',childLabel:'label'}) });
}
export const data = new Map([
  ['/workspace/circuits/' + capabilityId + '/scenario',deck],
  ['/workspace/circuits/' + capabilityId + '/details',{capabilityId,namespaceId,sets,readingDefinitionSha256:'fixture',capabilityVersionPk:1,estateModelPk:'fixture',readAt:deck.readAt}],
  ['/workspace/circuits',{capabilities:[{capabilityId,namespaceId}]}],
  ['/workspace/session',{authenticated:true,identifier:'Local fixture',expiresAt:new Date(Date.now()+3600000)}],
  ['/workspace/home',{environment:'LOCAL FIXTURE',hero:{capabilityId,namespaceId}}],
  ['/workspace/execution',{configured:false,globalObserver:true}]
]);
const port = Number(process.argv[2] || 43821);
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) http.createServer(async (req,res) => {
  const path = req.url.split('?')[0], file = CIRCUIT_FILES.get(path);
  if (req.method !== 'GET') return res.writeHead(405).end();
  if (file) {
    const bytes = await readFile(new URL('../../live-circuit/circuit/'+file[0],import.meta.url));
    return res.writeHead(200,{'content-type':file[1],'cache-control':'no-store'}).end(bytes);
  }
  if (path === '/events') return res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'}).end(capture);
  const body = new URL(req.url,'http://localhost').searchParams.has('detailId') ? null : data.get(path);
  res.writeHead(body ? 200 : 404,{'content-type':'application/json'}).end(JSON.stringify(body ?? {error:'FIXTURE_UNAVAILABLE'}));
}).listen(port,'127.0.0.1',() => console.log(`Local fixture only · http://127.0.0.1:${port}/circuit/explorer`));
