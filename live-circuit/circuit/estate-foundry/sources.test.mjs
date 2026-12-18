import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { requestOf, sourceOf, publicListing, retainedSnapshot, fileRequestOf, fileOf, credentialOf, areasOf } from './js/sources.js';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';
import { initial, apply, dock, pageHtml, targets } from './js/view.js';
import { webClient } from '../../../tools/coverage/clients.mjs';
import { ACTIVE, INDEX } from '../api-catalogue/js/publication.js';
import { fill } from '../sej/js/model.js';

const json = file => JSON.parse(readFileSync(new URL(file + '.json', import.meta.url), 'utf8'));
const catalogue = json('../api-catalogue/data/consumers/foundry');
const inputs = json('data/commands').commands;
const get = action => catalogue.makes.find(m => m.id === inputs.find(c => c.action === action).id).fixtures[0].input;
const { organization, repository, commit } = get('read');
const list = requestOf('list', organization), read = requestOf('read', organization, repository, commit);
const rules = json('data/rules'), accounting = json('data/accounting');
const take = (request, result) => sourceOf(request, result, rules, accounting);

test('TypeScript source and tests have their own areas alongside the build configuration', () => {
  const paths = ['src/index.ts', 'test/index.test.ts', 'src/translate.spec.ts', 'vitest.config.ts', 'src/main/resources/static/view.js'];
  const areas = areasOf(paths, accounting);
  assert.deepEqual(paths.map(path => areas.find(a => a.files.includes(path)).id), ['code','tests','tests','build','screens']);
});

test('The catalogue covers every need and the two source requests carry only a vault reference', () => {
  assert.deepEqual(catalogue.needs.map(n => n.id), json('data/needs').needs.map(n => n.id));
  assert.deepEqual(list.input, get('list'));
  assert.deepEqual(read.input, get('read'));
  assert.deepEqual(Object.keys(read.input).sort(), ['commit','credentialRef','organization','repository']);
  assert.throws(() => requestOf('list','../' + organization));
  assert.throws(() => requestOf('list',undefined));
  assert.throws(() => requestOf('read', organization, '..', commit));
  assert.throws(() => requestOf('read', organization, repository, commit.slice(0,7)));
  assert.throws(() => requestOf('read', organization, repository, 'main'));
  assert.throws(() => requestOf('write', organization));
});

const date = '2026-12-17';
const listing = { id:organization, provider:'github', taken:date, by:list.subject, capability:list.subject,
  repositories:[{ name:repository, private:true, language:null, kb:1, pushed:date }] };
const tree = { id:repository, commit, taken:date, by:read.subject, capability:read.subject,
  files:['src/index.ts','README.md'], copied:[], types:{}, operations:[], sites:[] };

const publicRequest = requestOf('public', organization);
const openRepo = { ...listing.repositories[0], private: false };
const publicPage = (page, repositories) => ({ ...listing, capability: publicRequest.subject, by: 'github-rest-public',
  page, nextPage: repositories.length === 100 ? page + 1 : null, repositories });

test('The public listing accepts only complete, distinct pages for the requested owner and admits no granted request', async () => {
  assert.deepEqual(publicRequest.input, { organization, page: 1 });
  assert.throws(() => requestOf('public', '../owner'));
  const full = publicPage(1, Array.from({ length: 100 }, (_, i) => ({ ...openRepo, name: 'repo-' + i })));
  const collect = (...pages) => publicListing(publicRequest, async request => {
    const { page } = request.input;
    assert.deepEqual(request, { ...publicRequest, input: { organization, page } });
    const output = pages[page-1];
    if (!output) throw Error('PAGE_FAILED');
    return { runId: 'run-' + page, output };
  }, rules);
  const all = await collect(full, publicPage(2, [openRepo]));
  assert.equal(all.repositories.length, 101);
  assert.equal(all.lanes[0].repositories[100].name, repository);
  assert.deepEqual(all.runIds, ['run-1', 'run-2']);
  assert.equal((await collect(full, publicPage(2, []))).repositories.length, 100);
  await assert.rejects(collect(full, { ...publicPage(2, []), taken: null }), /INVALID_SOURCE_RESULT/);
  await assert.rejects(publicListing(publicRequest, async ({ input }) => ({
    runId: 'same', output: input.page === 1 ? full : publicPage(2, [])
  }), rules), /INVALID_SOURCE_PAGE/);
  await assert.rejects(collect(full), /PAGE_FAILED/);
  await assert.rejects(collect(publicPage(1, [])), /NO_PUBLIC_REPOSITORIES/);
  for (const bad of [{...full,nextPage:null}, {...full,page:2}, {...full,id:'another'}, {...full,capability:list.subject},
    publicPage(1, listing.repositories), publicPage(1,[{...openRepo,name:'../file'}])]) await assert.rejects(collect(bad));
  await assert.rejects(collect(full, publicPage(2, [{...openRepo, name:'REPO-1'}])), /INVALID_SOURCE_LIST/);
});

test('Unidentified, partial, repeated and stale answers fail closed', () => {
  for (const result of [null, {}, {code:'NOT_FOUND'}, {...listing, id:repository}, {...listing, repositories:[]},
      {...listing, repositories:listing.repositories.map(r => ({...r,name:undefined}))},
      {...listing, repositories:[...listing.repositories,...listing.repositories]}]) assert.throws(() => take(list, result));
  for (const result of [{...tree, commit:'0'.repeat(40)}, {...tree, files:[]}, {...tree, files:['../README.md']}, {...tree,files:[...tree.files,...tree.files]}])
    assert.throws(() => take(read, result));
});

// The vault seals and grants a reference only in the form its security document gives (api-catalogue/data/security.json).
test('Every source request names its credential by a reference the vault can seal, and the page draws that same reference', () => {
  const security = json('../api-catalogue/data/security');
  for (const r of [list, read, requestOf('read', organization, repository)]) {
    assert.match(r.input.credentialRef, new RegExp(security.reference.pattern));
    assert.ok(r.input.credentialRef.startsWith('vault:'), r.input.credentialRef);
  }
  assert.equal(credentialOf(organization), list.input.credentialRef);
  assert.equal(json('data/surface').estate.vault.ref.replace('{org}', organization.toLowerCase()), list.input.credentialRef);
});

test('A read without a commit takes the head the source answers, and a read at a commit holds to it', () => {
  const head = requestOf('read', organization, repository);
  assert.deepEqual(Object.keys(head.input).sort(), ['credentialRef','organization','repository']);
  assert.equal(take(head, tree).commit, commit);
  for (const c of ['main', commit.slice(0, 7), '', undefined]) assert.throws(() => take(head, {...tree, commit:c}), String(c));
  assert.throws(() => take(read, {...tree, commit:'f'.repeat(40)}));
});

test('A file is read by the declared read at the commit its listing was read at, and only its own answer is taken', async () => {
  const R = take(read, tree), [path, other] = tree.files, text = 'export const one = 1;\n';
  const want = json('data/commands').commands.find(c => c.action === 'file');
  const q = fileRequestOf(organization, R, path);
  assert.equal(q.subject, want.id);
  assert.ok(q.url.startsWith(want.route + '?'), q.url);
  assert.deepEqual(Object.fromEntries(new URL(q.url, 'https://sidefx.invalid').searchParams), { organization, credentialRef:list.input.credentialRef, repository, commit, path });
  for (const p of ['../README.md', 'missing.ts', '']) assert.throws(() => fileRequestOf(organization, R, p), p);
  assert.throws(() => fileRequestOf(organization, {...R, commit:commit.slice(0, 7)}, path));
  const answer = { capability:want.id, repository, commit, path, digest:'sha256:' + createHash('sha256').update(text).digest('hex'), text };
  const file = await fileOf(q, answer);
  assert.equal(file.path, path);
  assert.equal(file.digest, answer.digest);
  assert.deepEqual(file.lines, ['export const one = 1;'], 'a closing newline ends the last line; it is not a line of its own');
  // Its lines as an editor counts them: a line ends at its newline, either kind, and an empty file has none.
  for (const [t, lines] of /** @type {[string, string[]][]} */ ([['a\nb', ['a', 'b']], ['a\r\nb\r\n', ['a', 'b']], ['', []], ['\n', ['']], ['a\n\n', ['a', '']]])) {
    const at = { ...answer, text: t, digest: 'sha256:' + createHash('sha256').update(t).digest('hex') };
    assert.deepEqual((await fileOf(q, at)).lines, lines, JSON.stringify(t));
  }
  for (const bad of [null, {}, {...answer, path:other}, {...answer, commit:'f'.repeat(40)}, {...answer, repository:'other'},
      {...answer, capability:'other'}, {...answer, text:text + ' '}, {...answer, text:undefined}]) await assert.rejects(fileOf(q, bad), JSON.stringify(bad));
});

test('A listing and a file inventory render on their own, without a project, reconstruction, or comparison', () => {
  const data = Object.fromEntries(['surface','commands','look','explorer'].map(n => [n,json('data/' + n)]));
  const org = take(list, listing), info = take(read, tree);
  const D = {...data, shell:json('../shell/data/navigation'), languages:json('../agent/data/languages').languages, rules, accounting, org, repository:{...info, ways:info.sites},
    workspace:{doc:json('data/workspace'), explorer:json('data/explorer-work')},
    measures:{repositories:1,named:1,evidence:{source:[repository]}}};
  const s = {...initial(D), read:true, discovered:true, connected:true};
  for (const {id} of D.surface.views) {
    const state = apply(D, s, 'view:' + id);
    assert.ok(pageHtml(D,state));
    for (const t of targets(D,state)) {
      if (!/^(area|repo|guide|lane|measure):/.test(t)) continue;
      const next = apply(D,state,t);
      assert.doesNotMatch(dock(D,next), /{(repo|method|depends)}/);
    }
  }
  assert.equal(info.areas.reduce((n,a) => n + a.files.length, 0), tree.files.length);
});

// The selected catalogue's list (host-catalog-list.v1, the index's list view): names and routes, never a declaration.
const listed = (...ids) => ({ contractId: 'host-catalog-list.v1', revision: '85@sha256:' + 'a'.repeat(64), capabilities: ids,
  operations: ids.map(capabilityId => ({ capabilityId, method: 'GET', path: '/' + capabilityId, callers: ['user'] })) });

const keptRun = (runId, request) => ({ runId, state:'completed', partial:false, capability:{
  namespace:'sidefx:capabilities', subject:request.subject,
  inputDigest:'sha256:' + createHash('sha256').update(JSON.stringify(
    Object.fromEntries(Object.entries(request.input).sort(([a],[b]) => a.localeCompare(b)))
  )).digest('hex')
}});

test('The shared workspace forwards only the exact public file query, without credentials', async () => {
  const path = 'src/index.ts', request = fileRequestOf(organization, {
    capability: requestOf('publicRead', organization, repository).subject, id:repository, commit, paths:[path]
  }, path);
  const url = new URL(request.url, 'https://sidefx.invalid');
  const given = [];
  const forward = async address => { given.push(address); return Response.json({}); };
  assert.equal((await declaredWorkspaceResponse(url, 'GET', forward)).status, 200);
  for (const edit of [{path:'../secret'}, {path:'a/./b'}, {path:'a?#'}, {repository:'..'}, {credentialRef:'vault:github-owner'}, {organization:'abc/def'}, {commit:'main'}]) {
    const bad = new URL(url);
    for (const [k,v] of Object.entries(edit)) bad.searchParams.set(k,v);
    assert.equal((await declaredWorkspaceResponse(bad, 'GET', forward)).status, 400);
  }
  assert.equal((await declaredWorkspaceResponse(new URL(url.href + '&path=README.md'), 'GET', forward)).status, 400);
  assert.equal((await declaredWorkspaceResponse(url, 'POST', forward)).status, 501);
  assert.deepEqual(given, ['/sfx/v1/public-source-files?' + new URLSearchParams({organization, repository, commit, path})]);
});

test('A retained public snapshot rejects crossed owners, stale commits, incomplete evidence and spliced pages', async () => {
  const read = requestOf('publicRead',organization,repository,commit);
  const values = {
    a:keptRun('a',publicRequest), 'a/output':publicPage(1,[openRepo]), b:keptRun('b',read),
    'b/output':{ ...tree, capability:read.subject }
  };
  const open = (edits = {}, query = 'listing=a&inventory=b') => retainedSnapshot(new URLSearchParams(query), async (path, init) => {
    assert.equal(init, undefined);
    return {status:200, body:{...values, ...edits}[path.slice('/workspace/runs/'.length)]};
  }, rules, accounting);
  assert.equal((await open()).repo.commit, commit);
  // The explicit SHA in staging run 49e5a22d-ab47-aaca-3db4-290fbae4e7a4
  // put commit first in the retained digest, although the form sends it last.
  const org = 'BPMSoftwareSolutions', name = 'tiny-svg-editor', sha = 'fe49bb40c12d551e304fd48560f25be55365f81c';
  const pinned = await open({
    a:keptRun('a', requestOf('public', org)), 'a/output':{...publicPage(1,[{...openRepo,name}]),id:org},
    b:{...values.b,capability:{...values.b.capability,inputDigest:'sha256:fed5cfefabf5683b11aa536808411e6ac5498720ccd6049db2ea86e1b7447591'}},
    'b/output':{...values['b/output'],id:name,commit:sha}
  });
  assert.equal(pinned.repo.commit, sha);
  for (const bad of [{ b:keptRun('b',requestOf('publicRead','different',repository,commit)) },
    { b:{...values.b,partial:true} }, { a:{...values.a,state:'failed'} }, { b:keptRun('b',publicRequest) },
    { 'b/output':{ ...values['b/output'],commit:'f'.repeat(40) } }, { 'a/output':null }]) await assert.rejects(open(bad));
  for (const q of ['listing=a&inventory=a','listing=a&listing=b','listing=../runs','inventory=b']) await assert.rejects(open({}, q));
});

test('A public repository opens in Work and Inspect at the same commit. Failed and empty files never borrow lines or loop', async () => {
  const C = await webClient(), W = json('data/surface').estate.source, admitted = [], reads = [], errors = [];
  const request = requestOf('publicRead', organization, repository);
  const inventory = { ...tree, capability: request.subject };
  const file = inputs.find(x => x.action === 'publicFile');
  const text = 'export const value = 47;\n';
  let available = false;
  try {
    C.page.on('pageerror', e => errors.push(e.message));
    await C.context.route('**/workspace/**', async route => {
      const req = route.request(), url = new URL(req.url()), path = url.pathname;
      if (path === '/workspace/runs/run-1') return route.fulfill({json:keptRun('run-1', publicRequest)});
      if (path === '/workspace/runs/run-2') return route.fulfill({json:keptRun('run-2', request)});
      if (path === INDEX) return route.fulfill({ json: listed(publicRequest.subject, request.subject, ...(available ? [file.id] : [])) });
      if (path === '/workspace/runs' && req.method() === 'POST') {
        admitted.push(req.postDataJSON());
        return route.fulfill({status:202, json:{runId:'run-' + admitted.length}});
      }
      if (path.endsWith('/events/stream')) return route.fulfill({contentType:'text/event-stream', body:'event: end\ndata: {"state":"completed"}\n\n'});
      if (path.endsWith('/output')) return route.fulfill({ json: path.includes('/run-1/') ? publicPage(1, [openRepo]) : inventory });
      if (path === file.route) {
        const input = Object.fromEntries(url.searchParams);
        reads.push([req.method(),input]);
        const content = input.path === tree.files[0] ? text : '';
        const digest = 'sha256:' + createHash('sha256').update(reads.length === 1 ? 'wrong' : content).digest('hex');
        return route.fulfill({json:{capability:file.id,repository,commit,path:input.path,digest,text:content}});
      }
      return route.continue();
    });
    await C.page.goto(C.origin + '/circuit/' + catalogue.place);
    const click = target => C.page.locator('[data-t="' + target + '"]').first().click({timeout:5000});
    const editor = C.page.locator('section.fy-code');
    await click('connect');
    await C.page.getByLabel(W.organization).fill(organization);
    await click('public');
    await click('repo:' + repository);
    await click('work:' + repository);
    await C.page.getByText(fill(W.snapshot,{repo:repository,commit:commit.slice(0,7)}),{exact:true}).waitFor({timeout:5000});
    const proof = C.page.locator('details.fy-list-run');
    assert.match(await proof.locator('summary').innerText(), /run-2/);
    assert.ok((await proof.locator('summary').innerText()).includes(W.inventory.done));
    await proof.locator('summary').click();
    assert.equal(await proof.getByRole('link',{name:W.analysis}).getAttribute('href'), '/circuit/run-analysis?run=run-2');
    await proof.locator('summary').click();
    await click('dir:src');
    await click('file:' + tree.files[0]);
    await editor.getByText(fill(W.unavailable,{command:file.id})).waitFor({timeout:5000});
    available = true;
    await click('reread:' + tree.files[0]);
    await editor.getByText(/DIGEST_MISMATCH/).waitFor({timeout:5000});
    await click('reread:' + tree.files[0]);
    await editor.locator('.fy-line').waitFor({timeout:5000});
    assert.match(await editor.innerText(), /47/);
    await click('view:repository');
    await click('file:' + tree.files[1]);
    await editor.locator('.fy-lines').waitFor({timeout:5000});
    assert.equal(await editor.locator('.fy-line').count(), 0);
    await click('opened:' + tree.files[0]);
    assert.match(await editor.innerText(), /47/);
    await click('view:work');
    await click('unopen:' + tree.files[0]);
    assert.equal(await editor.getAttribute('data-file'), tree.files[1]);
    await click('view:estate');
    assert.deepEqual(await C.page.locator('details.fy-list-run summary').allInnerTexts(),
      ['Live circuit Run run-2 · ' + W.inventory.done, 'Live circuit Run run-1 · ' + W.watch.done]);
    assert.deepEqual(admitted, [publicRequest, request]);
    assert.deepEqual(request.input, {organization, repository});
    assert.deepEqual(reads, [0,0,1].map(i => ['GET',{organization,repository,commit,path:tree.files[i]}]));
    assert.doesNotMatch(C.page.url(), /vault|README|index\.ts/);
    await click('view:work');
    await C.page.reload();
    await editor.locator('.fy-lines').waitFor({timeout:5000});
    assert.equal(await editor.getAttribute('data-file'), tree.files[1]);
    assert.equal(reads.length, 4);
    assert.deepEqual(admitted, [publicRequest, request]);
    assert.deepEqual(errors, []);
  } finally { await C.close(); }
});

test('The packaged page opens every view without a run, and the granted listing checks only the catalogue index before admission', async () => {
  const C = await webClient();
  const sent = [], errors = [], W = json('data/surface').estate.source;
  /** @type {{status?: number, json: any}} */
  let index = { status: 503, json: {} };
  try {
    C.page.on('pageerror', e => errors.push(e.message));
    await C.context.route('**/workspace/**', route => {
      const r = route.request(), path = new URL(r.url()).pathname;
      if ([ACTIVE, INDEX].includes(path) || r.method() !== 'GET' || path.includes('/runs')) sent.push([r.method(), path, r.postDataJSON?.() ?? null]);
      if (path === INDEX) return route.fulfill(index);
      if (path === ACTIVE || r.method() !== 'GET') return route.fulfill({ status:503, json:{} });
      return route.continue();
    });
    await C.page.goto(C.origin + '/circuit/' + catalogue.place);
    const press = t => C.page.locator('[data-t="' + t + '"]').first().click({timeout:4000});
    for (const {id} of json('data/surface').views) await press('view:' + id);
    await press('view:estate');
    await press('connect');
    const field = C.page.locator('[data-form="organization"]');
    const reference = C.page.locator('#fy .fy-grant code');
    assert.equal(await reference.count(), 0);
    const catalogueLink = C.page.locator('#fy .fy-grant a[href*="consumer="]');
    assert.ok(await catalogueLink.isVisible());
    await field.fill('../invalid', {timeout:4000});
    assert.equal(await reference.count(), 0);
    await field.fill(organization, {timeout:4000});
    assert.equal(await reference.textContent({timeout:4000}), list.input.credentialRef);
    assert.deepEqual(sent, []);
    const said = text => C.page.locator('#fy [role=status]', { hasText: text }).waitFor({timeout:4000});
    // An unanswered list is a failed check, said as one.
    await press('grant');
    await said(fill(W.failed, { code: list.subject }));
    assert.deepEqual(sent, [['GET', INDEX, null]]);
    // A list without the command says it is not published, and nothing is admitted.
    index = { json: listed('read-host-catalog-index') };
    await press('grant');
    await said(fill(W.unavailable, { command: list.subject }));
    assert.deepEqual(sent.slice(1), [['GET', INDEX, null]]);
    // A list naming it admits exactly the list request, carrying only the vault reference.
    index = { json: listed('read-host-catalog-index', list.subject) };
    await press('grant');
    await said(fill(W.failed, { code: list.subject }));
    assert.deepEqual(sent.slice(2), [['GET', INDEX, null], ['POST', '/workspace/runs', list]]);
    await catalogueLink.click({timeout:4000});
    const canvas = C.page.locator(`[data-canvas="consumer:${catalogue.id}"]`);
    await canvas.waitFor({timeout:8000});
    assert.equal(await canvas.locator('[data-t^="need:"]').count(), catalogue.needs.length);
    assert.ok(sent.slice(4).every(([method]) => method === 'GET'));
    assert.deepEqual(errors, []);
  } finally { await C.close(); }
});

test('The main List action shows public repositories without a vault after a failed granted run, with no implicit retry', async () => {
  const C = await webClient(), admitted = [], W = json('data/surface').estate.source;
  const errors = [];
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  try {
    C.page.on('pageerror', e => errors.push(e.message));
    await C.context.route('**/workspace/**', async route => {
      const req = route.request(), path = new URL(req.url()).pathname;
      if (path === INDEX) return route.fulfill({ json: listed(list.subject, publicRequest.subject) });
      if (path === '/workspace/runs' && req.method() === 'POST') {
        admitted.push(req.postDataJSON());
        return route.fulfill({ status: 202, json: { runId: 'run-' + admitted.length } });
      }
      if (path.endsWith('/events/stream')) {
        const state = path.includes('run-1/') ? 'failed' : 'completed';
        if (state === 'completed') await hold;
        return route.fulfill({contentType: 'text/event-stream', body: 'event: end\ndata: ' + JSON.stringify({ state }) + '\n\n'});
      }
      if (path === '/workspace/runs/run-2/output') return route.fulfill({ json: { output: publicPage(1, [openRepo]) } });
      return route.continue();
    });
    await C.page.goto(C.origin + '/circuit/' + catalogue.place);
    const press = name => C.page.getByRole('button',{name,exact:true}).click({timeout:5000});
    await press(json('data/surface').estate.empty.connect);
    await C.page.getByLabel(W.organization).fill(organization);
    assert.deepEqual(admitted, []);
    await press(W.granted);
    const link = C.page.getByRole('link', { name: W.analysis });
    assert.equal(await link.getAttribute('href',{timeout:5000}), '/circuit/run-analysis?run=run-1');
    assert.deepEqual(admitted, [list]);
    assert.ok(await C.page.getByText(W.grantFailed).isVisible());
    await press(W.list);
    const watch = C.page.getByRole('region', { name: W.watch.title });
    await watch.getByText(W.watch.admitted).waitFor({timeout:5000});
    assert.equal(await watch.getByRole('link', { name: W.analysis }).getAttribute('href'), '/circuit/run-analysis?run=run-2');
    const explorer = new URL(await watch.getByRole('link', { name: W.watch.open }).getAttribute('href'), C.origin);
    assert.equal(explorer.searchParams.get('run'), 'run-2');
    assert.equal(explorer.searchParams.get('capability'), publicRequest.subject);
    assert.deepEqual(admitted, [list, publicRequest]);
    assert.equal(await C.page.locator('[data-drawing="estate"]').count(), 0);
    release();
    await C.page.locator('[data-drawing="estate"]').waitFor({timeout:5000});
    assert.deepEqual(admitted, [list, publicRequest]);
    assert.equal(await link.count(), 0);
    await C.page.locator('details.fy-list-run summary').click();
    assert.equal(await link.getAttribute('href'), '/circuit/run-analysis?run=run-2');
    assert.ok(await C.page.getByText(fill(W.publicLine, {n:1, taken:date}), {exact:true}).isVisible());
    assert.ok(await C.page.getByRole('button', {name:repository, exact:true}).isVisible());
    assert.deepEqual(errors, []);
  } finally { release(); await C.close(); }
});
