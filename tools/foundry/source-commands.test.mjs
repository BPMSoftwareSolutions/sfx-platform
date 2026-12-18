// The Foundry's GitHub source commands, as the API catalogue's New command form declares them (tools/foundry/source-commands.mjs).
// Each command's steps are evaluated by the SEJ engine (the kernels' evaluator, live-circuit/circuit/sej/js/sej.js) on GitHub's own answers,
// recorded with the requests the steps send (tools/foundry/recorded/), and what they answer is held to the Foundry page's own checks
// (estate-foundry/js/sources.js). Each fixture twin keeps its command's steps but its data steps, and its fixture expects its command's answer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';
import { requestOf, sourceOf, fileRequestOf, fileOf, credentialOf } from '../../live-circuit/circuit/estate-foundry/js/sources.js';
import { sourceCommands, envelopeOf, TAKEN } from './source-commands.mjs';

const dir = new URL('./recorded/', import.meta.url);
const recorded = Object.fromEntries(readdirSync(dir).map((f) => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(new URL(f, dir), 'utf8'))]));
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const rules = json('../../live-circuit/circuit/estate-foundry/data/rules.json'), accounting = json('../../live-circuit/circuit/estate-foundry/data/accounting.json');
const commandsDoc = json('../../live-circuit/circuit/estate-foundry/data/commands.json');
const C = sourceCommands(recorded);
const byId = Object.fromEntries([...C.commands, ...C.twins].map((c) => [c.id, c]));

/** A mocked step's answer: the one literal its statement selects. @param {string} statement */
const literalOf = (statement) => { const m = /^SELECT N'([\s\S]*)' AS value;$/.exec(statement); assert.ok(m, 'a mock selects one literal'); return JSON.parse(m[1].replaceAll("''", "'")); };
/**
 * A command run as the kernel runs it: each transformation evaluated on the step before's answer, with the command's input at root; the
 * estate's date and each http-exchange call answered as the estate answers them (exchange: the recorded answer to the very request sent).
 * @param {any} cmd @param {any} input @param {(dispatch: any) => any} exchange
 */
function run(cmd, input, exchange) {
  let state = input;
  for (const step of cmd.ports) {
    const c = step.configuration;
    if (step.platform === 'sda-authority-transformation-port.v1') state = evaluate(c.expression, { input: state, root: input });
    else if (step.platform === 'generic-capability-invocation.v1') state = { executionTarget: state.executionTarget, result: exchange(state) };
    else if (step.platform === 'sda-embodiment-plan-port.v1') state = /^SELECT N'/.test(c.statement) ? literalOf(c.statement) : { taken: cmd.id === publicList.id ? recorded['public-octo'].recorded : TAKEN };
    else assert.fail(`${cmd.id}: ${step.name} is on ${step.platform}`);
  }
  return state;
}
/** The recorded answer to exactly this request: its method, its URL and its body. @param {any} d */
function answered(d) {
  assert.equal(d.executionTarget, d.dispatchRequest.credentialReference ? 'http-exchange' : 'http-exchange-public');
  const q = d.dispatchRequest;
  const hit = Object.values(recorded).find((r) => r.method === q.method && r.url === q.url && (r.body ?? '') === (q.body ?? ''));
  assert.ok(hit, `nothing was recorded for ${q.method} ${q.url}`);
  return envelopeOf(hit, q).result;
}
const refusal = (/** @type {() => any} */ f) => { try { f(); } catch (e) { return /** @type {any} */ (e).code; } return null; };

const publicList = byId['list-public-source-repositories'];

test('A public page reads the requested owner without a vault or caller-controlled headers and projects GitHub metadata', () => {
  const response = recorded['public-octo'], rows = JSON.parse(response.text);
  const page = run(publicList, publicList.fixtureInput, d => {
    assert.equal(d.executionTarget, 'http-exchange-public');
    assert.deepEqual(d.dispatchRequest, { method: 'GET', url: response.url, accept: 'application/vnd.github+json', context: { carry: { taken: response.recorded } } });
    return answered(d);
  });
  assert.deepEqual(page, {
    id: 'octocat', page: 1, nextPage: null, capability: publicList.id, provider: 'github', by: 'github-rest-public', taken: response.recorded,
    repositories: rows.map(r => ({ name: r.name, private: false, language: r.language, kb: r.size, pushed: r.pushed_at,
      ...(r.archived && { archived: true }), ...(r.fork && { fork: true }) })),
  });
  assert.ok(page.repositories.length);
});

test('The public listing refuses invalid requests, wrong owners, private rows and failed HTTP calls', () => {
  const input = publicList.fixtureInput, recording = recorded['public-octo'], row = JSON.parse(recording.text)[0];
  for (const edit of [{ credentialRef: 'vault:github-octocat' }, { organization: '../owner' }, { page: 0 }, { page: '1&extra' }, { page: 1.2 }])
    assert.equal(refusal(() => run(publicList, {...input, ...edit}, () => assert.fail('invalid request sent'))), 'SOURCE_REQUEST_INVALID');
  const page = (rows, status = 200) => run(publicList, { organization: 'OctoCat', page: 2 }, d => {
    assert.match(d.dispatchRequest.url, /\/users\/OctoCat\/repos\?.*&page=2$/);
    return envelopeOf({ ...recording, status, text: JSON.stringify(rows) }, d.dispatchRequest).result;
  });
  for (const invalid of [{}, [{ ...row, private: true }], [{ ...row, owner: {login:'other'} }], [{ ...row, visibility: 'internal' }]])
    assert.equal(refusal(() => page(invalid)), 'SOURCE_LIST_INVALID');
  for (const status of [403, 404, 429, 500]) assert.equal(refusal(() => page([row], status)), 'SOURCE_LIST_FAILED');
  assert.equal(page(Array.from({length:100}, (_,i) => ({...row, name: 'repo-' + i}))).nextPage, 3);
  assert.equal(page([]).nextPage, null);
});

test('Public source reads pin the tree and file, never sending credentials or accepting an incomplete inventory', async () => {
  const repo = byId['read-public-source-repository'], file = byId['read-public-source-file'];
  const tree = recorded['tree-tiny'], head = recorded['public-head-tiny'], raw = recorded['file-tiny'];
  const input = repo.fixtureInput;
  const requests = [];
  const exchange = d => {
    assert.equal(d.executionTarget, 'http-exchange-public');
    assert.deepEqual(Object.keys(d.dispatchRequest).sort(), ['accept', 'context', 'method', 'url']);
    requests.push(d.dispatchRequest.url);
    return answered(d);
  };
  const inventory = run(repo, input, exchange);
  assert.deepEqual(inventory.files, JSON.parse(tree.text).tree.filter(f => f.type === 'blob').map(f => f.path));
  assert.equal(inventory.commit, head.text);
  const result = run(file, file.fixtureInput, exchange);
  assert.deepEqual(requests, [head.url, tree.url, raw.url]);
  assert.equal(result.status, 200);
  assert.equal(result.body.text, raw.text);
  assert.equal(result.body.digest, 'sha256:' + createHash('sha256').update(raw.text).digest('hex'));
  for (const cmd of [repo, file]) for (const change of [{ organization: '../org' }, { repository: '..' }, { credentialRef:'vault:github-test' }, { commit:'main' }])
    assert.equal(refusal(() => run(cmd, { ...cmd.fixtureInput, ...change }, () => assert.fail('request sent'))), 'SOURCE_REQUEST_INVALID');
  assert.equal(refusal(() => run(file, { ...file.fixtureInput, path:'../README.md' }, exchange)), 'SOURCE_REQUEST_INVALID');
  const pinned = { ...input, commit: head.text };
  const at = d => {
    if (d.dispatchRequest.url === tree.url) return exchange(d);
    assert.equal(d.dispatchRequest.url, head.url.replace('HEAD', head.text));
    return envelopeOf(head, d.dispatchRequest).result;
  };
  assert.deepEqual(run(repo, pinned, at), inventory);
  assert.equal(refusal(() => run(repo, { ...pinned, commit:'f'.repeat(40) }, d => envelopeOf(head,d.dispatchRequest).result)), 'SOURCE_REVISION_CHANGED');
  assert.equal(refusal(() => run(repo, input, d => d.dispatchRequest.url === tree.url ?
    envelopeOf({ ...tree, text: JSON.stringify({ ...JSON.parse(tree.text), truncated:true }) }, d.dispatchRequest).result : exchange(d))), 'SOURCE_INCOMPLETE_TREE');
  assert.equal(refusal(() => run(repo, input, d => envelopeOf({ ...head, status:404 }, d.dispatchRequest).result)), 'SOURCE_READ_FAILED');
});

test('Each granted command sends its GitHub request with the vault reference the Foundry names, and nothing else of the vault', () => {
  for (const cmd of C.commands.filter(c => c.fixtureInput.credentialRef)) {
    const sent = [];
    const input = cmd.fixtureInput;
    run(cmd, input, (d) => { sent.push(d.dispatchRequest); return answered(d); });
    assert.ok(sent.length, `${cmd.id} calls GitHub`);
    for (const q of sent) {
      assert.equal(q.credentialReference, credentialOf(input.organization));
      assert.deepEqual([q.credentialHeader, q.credentialPrefix, q.safeHeaderName], ['Authorization', 'Bearer ', 'User-Agent']);
      assert.match(q.url, /^https:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//);
    }
    // Another of the vault's references is never sent to GitHub: the command refuses it.
    assert.equal(refusal(() => run(cmd, { ...input, credentialRef: 'RAPID_API_KEY' }, answered)), 'SOURCE_REQUEST_INVALID');
    assert.equal(refusal(() => run(cmd, { ...input, organization: '-x' }, answered)), 'SOURCE_REQUEST_INVALID');
  }
});

test('Listed, an owner answers every repository it owns, as the Foundry takes a listing', () => {
  const cmd = byId['list-source-repositories'], input = cmd.fixtureInput;
  const answer = run(cmd, input, answered);
  const request = requestOf('list', input.organization);
  const org = sourceOf(request, answer, rules, accounting);
  const nodes = JSON.parse(recorded['octo-1'].text).data.repositoryOwner.repositories.nodes;
  assert.deepEqual(org.repositories.map((/** @type {any} */ r) => r.name), nodes.map((/** @type {any} */ n) => n.name));
  assert.equal(answer.taken, TAKEN);
  // The third page asked after an empty second one is GitHub's first page again: it is never taken twice.
  assert.equal(new Set(org.repositories.map((/** @type {any} */ r) => r.name)).size, nodes.length);
  const fork = nodes.find((/** @type {any} */ n) => n.isFork), plain = nodes.find((/** @type {any} */ n) => !n.isFork && !n.isArchived);
  assert.equal(answer.repositories.find((/** @type {any} */ r) => r.name === fork.name).fork, true);
  assert.ok(!('fork' in answer.repositories.find((/** @type {any} */ r) => r.name === plain.name)));
});

test('Read, a repository answers every file at the commit it resolved, as the Foundry takes a reading', () => {
  const cmd = byId['read-source-repository'], input = cmd.fixtureInput;
  const answer = run(cmd, input, answered);
  const repo = sourceOf(requestOf('read', input.organization, input.repository, input.commit), answer, rules, accounting);
  const blobs = JSON.parse(recorded['tree-tiny'].text).tree.filter((/** @type {any} */ t) => t.type === 'blob').map((/** @type {any} */ t) => t.path);
  assert.deepEqual(repo.paths, blobs);
  assert.equal(answer.commit, input.commit);
  // Without a commit it reads the head GitHub names, and answers that commit.
  const head = run(cmd, { ...input, commit: undefined }, answered);
  assert.equal(sourceOf(requestOf('read', input.organization, input.repository), head, rules, accounting).commit, input.commit);
  assert.equal(refusal(() => run(cmd, { ...input, commit: input.commit.slice(0, 7) }, answered)), 'SOURCE_REQUEST_INVALID');
});

test('A file is read raw at its commit and answered with the digest of its text, as the Foundry takes a file', async () => {
  const cmd = byId['read-source-file'], input = cmd.fixtureInput;
  const response = run(cmd, input, answered);
  assert.equal(response.contractId, 'api-response.v1');
  assert.equal(response.status, 200);
  const tree = JSON.parse(recorded['tree-tiny'].text).tree.filter((/** @type {any} */ t) => t.type === 'blob').map((/** @type {any} */ t) => t.path);
  const request = fileRequestOf(input.organization, { id: input.repository, commit: input.commit, paths: tree }, input.path);
  assert.deepEqual(request.input, input, 'the page asks the route for exactly the fixture input');
  const file = await fileOf(request, response.body);
  assert.equal(file.digest, 'sha256:' + createHash('sha256').update(recorded['file-tiny'].text).digest('hex'));
  assert.equal(file.lines.join('\n'), recorded['file-tiny'].text.replace(/\n$/, ''));
  assert.equal(commandsDoc.commands.find((/** @type {any} */ c) => c.action === 'file').route, '/workspace' + cmd.path);
  for (const path of ['../secret', 'a/../b', 'a b.ts', '']) assert.equal(refusal(() => run(cmd, { ...input, path }, answered)), 'SOURCE_REQUEST_INVALID', path);
});

test('Each fixture twin keeps its command whole but its data steps, and its fixture expects what the command answers', () => {
  for (const cmd of C.commands) {
    const twin = byId[cmd.id + '-fixture'];
    assert.ok(twin, `${cmd.id} has a twin`);
    assert.deepEqual(twin.ports.map((/** @type {any} */ p) => p.name), cmd.ports.map((/** @type {any} */ p) => p.name));
    cmd.ports.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
      const t = twin.ports[i];
      if (p.platform === 'sda-authority-transformation-port.v1') assert.deepEqual(t, p, `${twin.id}: ${p.name} is not its command's`);
      else assert.equal(t.platform, 'sda-embodiment-plan-port.v1', `${twin.id}: ${p.name} is not mocked`);
    });
    const expected = run(cmd, cmd.fixtureInput, answered);
    assert.equal(twin.fixtures.length, 1);
    assert.deepEqual(twin.fixtures[0], { input: cmd.fixtureInput, expected });
    assert.deepEqual(run(twin, cmd.fixtureInput, () => assert.fail('a twin calls nothing')), expected);
    // Every mock answers what the call it stands for answers, on the request that call would send.
    assert.ok(!twin.route && !twin.path, 'a twin has no route');
  }
});

test('Every form is one the catalogue accepts: an id, a meaning, a response contract, a telemetry name and its steps', () => {
  for (const c of [...C.commands, ...C.twins]) {
    assert.match(c.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(c.meaning.length > 40 && c.output && /^[a-z][a-z0-9.-]*$/.test(c.telemetry));
    for (const p of c.ports) assert.ok(p.name && p.platform && p.configuration && typeof p.configuration === 'object');
  }
  assert.deepEqual(C.commands.map((c) => c.id), commandsDoc.commands.map((/** @type {any} */ c) => c.id));
});
