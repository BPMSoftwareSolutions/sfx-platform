// GET-only corroboration for a visible Foundry walk. The selected index can
// disprove readiness. It cannot prove a scene, build, launch or replacement.
// node --import ./tools/frontend-kernel/register.mjs tools/foundry/check-live.mjs [public-snapshot-url] [file-path]
import assert from 'node:assert/strict';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../clients/api/workspace.mjs';
import { catalogueIndex, INDEX } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { makesFor, reliesOf } from '../../live-circuit/circuit/api-catalogue/js/consumer.js';
import { retainedSnapshot, fileRequestOf, fileOf } from '../../live-circuit/circuit/estate-foundry/js/sources.js';
import consumer from '../../live-circuit/circuit/api-catalogue/data/consumers/foundry.json' with { type:'json' };
import rules from '../../live-circuit/circuit/estate-foundry/data/rules.json' with { type:'json' };
import accounting from '../../live-circuit/circuit/estate-foundry/data/accounting.json' with { type:'json' };

const client = 'https://sidefx-web-staging.azurewebsites.net';
const store = sessionStore(), { endpoint } = store.selected();
assert.equal(endpoint, 'https://api-staging.sidefx.io');
const token = store.read(endpoint)?.token;
if (!token) throw Error('Sign in to staging first.');

async function read(path) {
  const result = await declaredWorkspaceResponse(new URL(path, client), 'GET', route => {
    assert.ok(route.startsWith('/sfx/v1/'));
    return fetch(endpoint + route, {
      redirect:'error', headers:{ authorization:'Bearer ' + token }, signal:AbortSignal.timeout(120000)
    });
  });
  if (!result.ok) throw Error('Workspace read failed with HTTP ' + result.status);
  return { status:result.status, body:await result.json() };
}

const { commands, catalogDigest, manifest } = catalogueIndex((await read(INDEX)).body);
const selected = new Set(commands.map(c => c.id));
const scenes = consumer.cases.map(entry => {
  const needs = reliesOf(consumer, entry.id).flatMap(n => makesFor(consumer, n.id));
  const required = new Set(needs.flatMap(m => ['command', 'declared'].includes(m.kind) ? [m.id] : m.commands ?? []));
  const link = new URL('/circuit/api-catalogue', client);
  link.searchParams.set('consumer', consumer.id);
  link.searchParams.set('sel', 'case:' + entry.id);
  return { scene:entry.id, steps:entry.beats.length, missing:[...required].filter(id => !selected.has(id)),
    needsObservedResults:needs.filter(m => m.kind === 'foundation').map(m => m.id),
    // What Foundry's own page does: the index says nothing about it, so only a walk of the page can.
    ownScreens:needs.filter(m => m.kind === 'own').map(m => m.id), catalogue:link.href };
});

const [address, path] = process.argv.slice(2);
const report = { generation:manifest.generation, catalogDigest, scenes };
if (address) {
  const url = new URL(address);
  assert.equal(url.origin, client);
  assert.equal(url.pathname, '/circuit/estate-foundry');
  const { org, repo } = await retainedSnapshot(url.searchParams, read, rules, accounting);
  report.listing = { runs:org.runIds, repositories:org.repositories.length, lanes:org.lanes.length };
  if (repo) {
    assert.equal(repo.areas.reduce((n, area) => n + area.count, 0), repo.paths.length);
    report.inventory = { run:repo.runId, commit:repo.commit, files:repo.paths.length };
  }
  if (path) {
    assert.ok(repo, 'An inventory run is required');
    const req = fileRequestOf(org.id, repo, path);
    assert.ok(selected.has(req.subject), 'The public file read is not selected');
    const file = await fileOf(req, (await read(req.url)).body);
    report.file = { digest:file.digest, lines:file.lines.length, commit:file.commit };
  }
}
console.log(JSON.stringify(report, null, 2));
