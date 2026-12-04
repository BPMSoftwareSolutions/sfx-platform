// The experience sweep: every capability the API host's catalogue lists, read as the experience reads a capability
// (experience-derive.js readCircuit: its entry scenario and its details, through the client's workspace adapter), its
// document built as the console builds it, its UI/UX contract derived where none is authored, and every contract held
// to its capability's current document (experience-align.js). It prints every capability it could not read, every
// operation derive refused and every alignment problem, and exits 1 when there is any; 2 when it cannot read the
// catalogue. Its words are the experience's (experience/data/words.json sweep).
// Reads only, through the `sfx login` session (clients/api/sfx-api.mjs configuration); the session's bearer goes in
// each read's header and nowhere else. Never in CI, never on a schedule: run it when kinds.json derive or an authored
// contract changes.
//   node live-circuit/circuit/experience-sweep.mjs
import { configuration } from '../../clients/api/sfx-api.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { readCircuit, circuitDocument, contractFor } from './experience-derive.js';
import { align } from './experience-align.js';
import { model, authored, W, K, fill } from './experience-data.js';

// As many reads in flight as a page keeps (kinds.json reads.atOnce): the API host serves every request on a few request
// kernels, one at a time each, so more would only hold everyone else's requests behind the sweep's.
const V = W.sweep, started = Date.now(), AT_ONCE = K.reads.atOnce;
let reads = 0, bytes = 0;
const { endpoint, token } = configuration({});
const forward = path => fetch(endpoint + path, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, redirect: 'error' });
const read = async path => {
  reads++;
  const response = await declaredWorkspaceResponse(new URL('http://client' + path), 'GET', forward, {});
  const text = await response.text();
  bytes += text.length;
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) throw Object.assign(new Error(path + ' ' + response.status + ' ' + (body?.error?.code ?? body?.error ?? body?.message ?? '')), { status: response.status });
  return body;
};

let catalogue;
try { catalogue = (await read('/workspace/circuits')).capabilities ?? []; }
catch (e) { console.error(fill(V.failed, { why: e.message })); process.exit(2); }
const listed = new Map(catalogue.map(c => [c.capabilityId, c.namespaceId ?? null]));
console.log(fill(V.head, { endpoint, n: listed.size, a: [...authored.keys()].filter(id => listed.has(id)).length }));

// Each capability's reads, a few at a time.
const capabilities = new Map(), unread = new Map(), queue = [...listed];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let next; (next = queue.shift());) {
    const [capability, namespace] = next;
    try { capabilities.set(capability, circuitDocument(await readCircuit(read, { capability, namespace }))); }
    catch (e) { unread.set(capability, e.message); }
  }
}));

const M = model({ capabilities }), refused = [];
const ids = [...new Set([...capabilities.keys(), ...authored.keys()])].sort();
let derived = 0, held = 0;
for (const id of ids) {
  const x = contractFor(id, M, authored);
  if (!x.contract) continue;
  M.experiences.set(id, x.contract);
  refused.push(...x.refused);
  if (x.origin === 'derived') derived++; else held++;
}
const { problems } = align(M);

console.log(fill(V.tally, { read: capabilities.size, derived, authored: held, unread: unread.size, reads, kb: Math.round(bytes / 1024), s: ((Date.now() - started) / 1000).toFixed(1) }));
const list = (head, lines) => { if (!lines.length) return; console.log('\n' + head + ' (' + lines.length + ')'); for (const l of lines) console.log('  ' + l); };
list(V.unread, [...unread].sort().map(([c, why]) => c + ': ' + why));
list(V.refused, refused);
list(V.problems, problems);
const any = unread.size + refused.length + problems.length;
console.log('\n' + (any ? fill(V.found, { refused: refused.length, problems: problems.length, unread: unread.size }) : V.clean));
process.exit(any ? 1 : 0);
