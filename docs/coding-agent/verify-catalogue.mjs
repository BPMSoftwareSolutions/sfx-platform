// Read-only staging checks. Never print conversation text, claim text, session credentials or declaration bodies.
// node docs/coding-agent/verify-catalogue.mjs [--claim ID] [--project ID] [--conversation ID] [--pin ID] [--program RUN] [--activation RUN]
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { activeRead, activationEvidence } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { problems } from '../../live-circuit/circuit/contract-check.js';

const options = Object.fromEntries(['claim','project','conversation','activation','pin','program','objective','resumed'].map(k => [k,{ type: 'string' }]));
options.program.multiple = true;
const { values } = parseArgs({ options });
if (Boolean(values.objective) !== Boolean(values.resumed)) throw Error('Supply both --objective and --resumed run IDs');
for (const id of Object.values(values).flat()) if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) throw Error('Invalid identifier');
const json = path => JSON.parse(readFileSync(new URL('../../live-circuit/circuit/' + path, import.meta.url)));
const C = json('api-catalogue/data/consumers/coding-agent.json');
const session = sessionStore(), { endpoint } = session.selected();
if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Select the staging session');
const { principalId } = session.read(endpoint);
const check = (condition, message) => { if (!condition) throw Error(message); };
async function get(path, status = 200) {
  for (let attempt = 1; ; attempt++) {
    const current = session.read(endpoint);
    check(current.principalId === principalId, 'The staging principal changed during verification');
    const r = await fetch(endpoint + '/sfx/v1/' + path, {
      headers: { Authorization: 'Bearer ' + current.token }, redirect: 'error', signal: AbortSignal.timeout(180000),
    });
    const renewed = r.status === 401 && session.read(endpoint).token !== current.token;
    if (attempt < 3 && (renewed || [502,503,504].includes(r.status))) {
      console.warn('Retrying read after HTTP', r.status);
      await r.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, attempt * 5000));
      continue;
    }
    check(r.status === status, 'Expected HTTP ' + status + ', received ' + r.status);
    return r.json();
  }
}
function contract(name, value) {
  check(!problems(json(name + '.schema.json'), value).length, 'Invalid ' + name);
  return value;
}
// Compare checks against the same retained documents during this invocation. Never cache an error,
// the active pointer or a pending completion.
const documents = new Map();
async function documentAt(path) {
  if (!documents.has(path)) documents.set(path, await get(path));
  return documents.get(path);
}
async function verify(label, fn) {
  try { console.log('PASS', label, await fn()); }
  catch (e) { console.error('OPEN', label, e.message); process.exitCode = 1; }
}
const active = activeRead(await get('host-catalog/active'), new Date().toISOString());
console.log('Active', active.manifest.generation, active.catalogDigest);
const missing = C.makes.filter(m => m.kind === 'command' && !active.originals.has(m.id)).map(m => m.id);
if (missing.length) { console.log('OPEN commands', missing.join(', ')); process.exitCode = 1; }
if (values.activation) await verify('activation', async () => {
  const runId = values.activation;
  // The active pointer can be visible before the identity database retains the receipt.
  let { output } = await get('runs/' + runId + '/output');
  for (let attempt = 0; output == null && attempt < 3; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 15000));
    ({ output } = await get('runs/' + runId + '/output'));
  }
  check(output != null, 'Activation receipt still pending');
  const observed = activationEvidence(active, [{ runId, output }]);
  const n = active.manifest.capabilities.reduce((sum,c) => sum + c.fixtures.length,0);
  check(observed && observed.passed.length === n && output.fixtures.length === n, 'Incomplete or different activation');
  return n + ' matching observations';
});
await verify('conversation list', async () => {
  const list = contract('agent/contracts/list', await documentAt('conversations'));
  if (values.project) check(list.projects?.some(p => p.projectId === values.project), 'Project missing');
  if (values.conversation && values.project) check(list.conversations.some(c => c.conversationId === values.conversation && c.project === values.project), 'Project membership missing');
  return 'contract and requested membership';
});
if (values.conversation) await verify('conversation', async () => {
  const c = contract('agent/contracts/conversation', await documentAt('conversations/' + values.conversation));
  check(c.conversationId === values.conversation, 'Conversation identity mismatch');
  return c.turns.length + ' turns';
});
if (values.conversation) await verify('turn outcome', async () => {
  const c = await documentAt('conversations/' + values.conversation);
  const last = c.turns.at(-1);
  check(last?.state === 'done', 'Latest turn has no completion');
  const run = last.lines.find(l => l.kind === 'done')?.run;
  check(run, 'No completion run');
  const { output } = await get('runs/' + run + '/output');
  check(output?.conversationId === c.conversationId && output.status === 'KEPT', 'Completion identity mismatch');
  const fulfillment = output.turn?.pursuit?.fulfillment ?? output.pursuit?.fulfillment;
  check(fulfillment === 'FULFILLED', 'Objective fulfillment ' + (fulfillment ?? 'not established'));
  return 'reported fulfilled, inspect the answer for correctness';
});
if (values.objective) await verify('estate checkpoint only', async () => {
  const { output: before } = await documentAt('runs/' + values.objective + '/output');
  const { output: after } = await documentAt('runs/' + values.resumed + '/output');
  const resume = before?.continuation?.resumeInput;
  check(before?.contractId === 'objective-pursuit.v1' && after?.contractId === before.contractId &&
    before.continuation?.contractId === 'objective-loop-continuation.v1', 'Missing objective or continuation');
  for (const key of ['conversationId','principalId','objective']) {
    check(before[key] && before[key] === resume?.[key] && after[key] === before[key], 'Checkpoint identity mismatch');
  }
  for (const o of [before, after]) {
    check(o.retention?.recordDisposition === 'COMMITTED' && o.turnCount === o.turns.length &&
      o.turns.every((t,i) => t.turn === i + 1), 'Incomplete retained sequence');
  }
  // The resumed history omits control explanations. Compare actions and call inputs instead.
  const action = ({ turn, action, capability, disposition, input }) => ({ turn, action, capability, disposition, input });
  check(after.turnCount > before.turnCount && isDeepStrictEqual(before.turns.map(action),
    after.turns.slice(0,before.turnCount).map(action)), 'Earlier actions changed or no progress');
  return before.turnCount + ' to ' + after.turnCount + ' turns, ' + after.objectiveFulfillment;
});
if (values.pin) await verify('pinned line', async () => {
  const c = contract('agent/contracts/conversation', await documentAt('conversations/' + values.pin));
  check(c.conversationId === values.pin, 'Pinned conversation identity mismatch');
  const pin = c.turns.flatMap(t => t.lines).find(l => l.object?.digest)?.object;
  check(pin, 'No pinned line');
  const d = contract('agent/contracts/declaration', await get('declarations/' + pin.digest));
  check(d.digest === pin.digest && d.id === pin.id && d.revision === pin.revision, 'Pin identity mismatch');
  return 'opened the exact revision';
});
for (const run of new Set(values.program)) await verify('source reading ' + run, async () => {
  const { output } = await get('runs/' + run + '/output');
  check(output?.command === 'read-code-into-circuit' && output.status === 'KEPT', 'No kept source reading');
  const program = contract('agent/contracts/program', output.program);
  check(program.file.digest === output.attach?.digest && program.file.name === output.attach?.name, 'Attachment identity mismatch');
  const c = contract('agent/contracts/conversation', await documentAt('conversations/' + output.conversationId));
  check(c.conversationId === output.conversationId && c.turns.some(t => t.lines.some(l => l.run === run)), 'Conversation does not reference the reading');
  if (values.project) {
    const list = await documentAt('conversations');
    check(list.conversations.some(x => x.conversationId === c.conversationId && x.project === values.project), 'Source conversation outside project');
  }
  return program.language + ', ' + program.constructs.length + ' constructs, ' + (program.observed ? 'observation referenced' : 'no example run');
});
if (values.claim) await verify('claim', async () => {
  const doc = contract('run-analysis/contracts/run-claim', await documentAt('run-claims/' + values.claim));
  check(doc.claim.id === values.claim, 'Claim identity mismatch');
  const ids = doc.findings.map(f => f.findingId);
  check(ids.every(Boolean) && new Set(ids).size === ids.length, 'Missing or repeated finding identity');
  if (values.activation) {
    const missing = await get('run-claims/' + values.activation, 404);
    check(missing.error?.code === 'RUN_CLAIM_NOT_FOUND', 'A publication run was treated as a claim');
  }
  return doc.findings.length + ' findings';
});
if (values.claim) await verify('claim listing', async () => {
  const doc = await documentAt('run-claims/' + values.claim);
  for (const scope of ['all','mine']) {
    const query = JSON.stringify({ scope, search: values.claim, page: { size: 10 } });
    const page = contract('run-analysis/contracts/grain-answer', await get('run-grains/claims?' + new URLSearchParams({ query })));
    const row = page.rows.find(r => r.claim === values.claim);
    check(row && row.run === doc.claim.run && row.text === doc.claim.text, 'Claim listing mismatch in ' + scope);
    check(row.finding === (doc.findings.at(-1)?.finding ?? 'unreviewed'), 'Latest finding mismatch in ' + scope);
  }
  return 'both scopes agree with claim history';
});
if (active.originals.has('search-catalogue')) {
  const search = params => get('catalogue/search?' + new URLSearchParams(params));
  for (const f of C.makes.find(m => m.id === 'search-catalogue').fixtures) await verify(f.from, async () => {
    const page = await search({ text: f.input.text, kinds: f.input.kinds.join(','), offset: '0' });
    check(page.contractId === 'catalogue-search.v1' && page.offset === 0 && Array.isArray(page.matches), 'Search contract');
    check(page.matches.every(x => f.input.kinds.includes(x.family)), 'Unexpected family');
    check(page.matches.length > 0, 'No candidate for this use case in the selected estate');
    check(page.matches.every(x => x.matched >= 2), 'A single generic word matched this multi-word request');
    const first = page.matches[0];
    const d = contract('agent/contracts/declaration', await get('declarations/' + first.digest));
    check(d.digest === first.digest && d.id === first.id && d.namespace === first.namespace, 'Search result identity mismatch');
    return page.matches.length + ' candidates, opened ' + first.id + ' by digest. Suitability still needs review.';
  });
  await verify('exact identifier', async () => {
    const text = 'parse-csharp-source';
    const page = await search({ text, kinds: 'capability', offset: '0' });
    const first = page.matches?.[0];
    check(first?.id === text && first.exactMatch === 1, 'Exact identifier did not rank first');
    const d = contract('agent/contracts/declaration', await get('declarations/' + first.digest));
    check(d.current && d.id === text && d.digest === first.digest && d.namespace === first.namespace, 'Wrong declaration');
    return 'selected revision opened';
  });
  await verify('invalid search', async () => {
    const refusal = await get('catalogue/search?text=&kinds=capability&offset=0',400);
    check(refusal.error?.code === 'CATALOGUE_SEARCH_INVALID','Unexpected refusal');
    return 'refused';
  });
  await verify('empty search result', async () => {
    const page = await search({ text: 'zznomatchingdeclarationzz', kinds: 'capability', offset: '0' });
    check(page.offset === 0 && page.matches?.length === 0, 'Expected an empty result');
    return 'empty page';
  });
  await verify('word boundaries', async () => {
    const page = await search({ text: 'lease', kinds: 'capability', offset: '0' });
    check(!page.matches.some(x => x.id === 'summarize-release-checks'), 'Matched lease inside release');
    return 'excluded the unrelated release command';
  });
  await verify('search order and offset', async () => {
    const params = { text: 'read', kinds: 'capability' };
    const first = await search({ ...params, offset: '0' });
    const next = await search({ ...params, offset: '1' });
    check(first.matches.length >= 2 && next.offset === 1 && first.model === next.model, 'Cannot compare pages');
    check(first.matches.slice(1).every((m,i) => m.digest === next.matches[i]?.digest), 'Search order changed');
    return 'overlapping pages agree';
  });
}
check((await get('host-catalog/active')).catalogDigest === active.catalogDigest, 'Catalogue changed during verification');
