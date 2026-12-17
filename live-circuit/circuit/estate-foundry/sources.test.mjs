import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { requestOf, sourceOf } from './js/sources.js';
import { initial, apply, dock, pageHtml, targets } from './js/view.js';
import { webClient } from '../../../tools/coverage/clients.mjs';
import { ACTIVE } from '../api-catalogue/js/publication.js';

const json = file => JSON.parse(readFileSync(new URL(file + '.json', import.meta.url), 'utf8'));
const catalogue = json('../api-catalogue/data/consumers/foundry');
const inputs = json('data/commands').commands;
const get = action => catalogue.makes.find(m => m.id === inputs.find(c => c.action === action).id).fixtures[0].input;
const { organization, repository, commit } = get('read');
const list = requestOf('list', organization), read = requestOf('read', organization, repository, commit);
const rules = json('data/rules'), accounting = json('data/accounting');
const take = (request, result) => sourceOf(request, result, rules, accounting);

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

test('Unidentified, partial, repeated and stale answers fail closed', () => {
  for (const result of [null, {}, {code:'NOT_FOUND'}, {...listing, id:repository}, {...listing, repositories:[]},
      {...listing, repositories:listing.repositories.map(r => ({...r,name:undefined}))},
      {...listing, repositories:[...listing.repositories,...listing.repositories]}]) assert.throws(() => take(list, result));
  for (const result of [{...tree, commit:'0'.repeat(40)}, {...tree, files:[]}, {...tree, files:['../README.md']}, {...tree,files:[...tree.files,...tree.files]}])
    assert.throws(() => take(read, result));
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

test('The packaged page opens every view without a run and handles an unavailable catalogue on explicit request', async () => {
  const C = await webClient();
  const sent = [], errors = [];
  try {
    C.page.on('pageerror', e => errors.push(e.message));
    await C.context.route('**/workspace/**', route => {
      const r = route.request(), path = new URL(r.url()).pathname;
      if (path === ACTIVE || r.method() !== 'GET' || path.includes('/runs')) sent.push([r.method(), path]);
      if (path === ACTIVE) return route.fulfill({ status:503, json:{} });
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
    await press('grant');
    await C.page.locator('#fy [role=status]').waitFor({timeout:4000});
    assert.deepEqual(sent, [['GET', ACTIVE]]);
    await catalogueLink.click({timeout:4000});
    const canvas = C.page.locator(`[data-canvas="consumer:${catalogue.id}"]`);
    await canvas.waitFor({timeout:8000});
    assert.equal(await canvas.locator('[data-t^="need:"]').count(), catalogue.needs.length);
    assert.ok(sent.every(([method]) => method === 'GET'));
    assert.deepEqual(errors, []);
  } finally { await C.close(); }
});
