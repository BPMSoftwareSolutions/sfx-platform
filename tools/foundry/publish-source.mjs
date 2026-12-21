// Publish, then separately activate, one of Foundry's source declarations (tools/foundry/source-commands.mjs), the coding agent's proposal of a
// project's scenarios (docs/coding-agent/propose-project-scenarios/form.mjs) or one of the capabilities that run
// a consumer's scenes (tools/readiness/commands.mjs) through the API catalogue's own page on deployed staging, in a visible Chrome window signed in with the person's saved session. One capability per generation.
//
//   node --import ./tools/frontend-kernel/register.mjs tools/foundry/publish-source.mjs publish <id>
//   node --import ./tools/frontend-kernel/register.mjs tools/foundry/publish-source.mjs revise <id>     Revise its steps of a published command
//   node --import ./tools/frontend-kernel/register.mjs tools/foundry/publish-source.mjs activate <id> <generation>@<digest8>
//
// publish: New capability. A command is typed into Declare the steps; a twin, which carries its fixture, is loaded as a complete declaration
// compiled by the page's own code (lens.js draftOf, declaration.js documentOf) against the basis the page itself read. Then Publish.
// activate: the candidate opened by its generation, then Activate.
// Every POST is refused here except the one the step names: Publish only as host-catalog-change.v1 adding exactly this document, Activate
// only of the candidate this capability was published in. A whole-catalogue publish is never sent.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { sourceCommands } from './source-commands.mjs';
import { commandsOf } from '../readiness/commands.mjs';
import { form as proposal, twinOf as proposalTwinOf } from '../../docs/coding-agent/propose-project-scenarios/form.mjs';
import { draftOf } from '../../live-circuit/circuit/api-catalogue/js/lens.js';
import { A } from '../../live-circuit/circuit/api-catalogue/js/data.js';
import { documentOf, storedText, checkedDocument, stepsOf } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';
import { INDEX, ACTIVE } from '../../live-circuit/circuit/api-catalogue/js/publication.js';

const WEB = 'https://sidefx-web-staging.azurewebsites.net', PUBLISHER = 'publish-host-capabilities', CHANGE = 'host-catalog-change.v1';
const t0 = Date.now(), say = (what, v) => console.log(JSON.stringify({ at: ((Date.now() - t0) / 1000).toFixed(1) + ' s', what, ...(v === undefined ? {} : { v }) }));

/** The forms, each as the New command form takes it, and the stored document Publish composes from it. One that names the capabilities it
 * invokes is composed from their published documents, as the page read them. @param {Map<string, any>} [published] */
export function formsOf(published) {
  const dir = new URL('./recorded/', import.meta.url);
  const recorded = Object.fromEntries(readdirSync(dir).map(f => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(new URL(f, dir), 'utf8'))]));
  const { commands, twins } = sourceCommands(recorded);
  // The coding agent's proposal of a project's scenarios, and its twin once a run of it is recorded (docs/coding-agent/propose-project-scenarios/).
  const proposed = new URL('../../docs/coding-agent/propose-project-scenarios/recorded.json', import.meta.url);
  const twin = readdirSync(new URL('.', proposed)).includes('recorded.json') ? proposalTwinOf(JSON.parse(readFileSync(proposed, 'utf8'))) : null;
  const proposals = [proposal, ...(twin ? [{ ...twin.form, fixtures: twin.fixtures }] : [])];
  return [...commands, ...twins, ...commandsOf(), ...proposals].map(c => {
    const form = { template: 'ports', id: c.id, method: c.method ?? 'GET', path: c.path ?? '', 'who:user': 'yes', output: c.output, meaning: c.meaning,
      telemetry: c.telemetry, routeMeaning: c.routeMeaning ?? '', routeInput: c.routeInput ? JSON.stringify(c.routeInput) : '', ports: JSON.stringify(c.ports), invokes: c.invokes?.length ? JSON.stringify(c.invokes) : '' };
    if (c.invokes?.some(x => !published?.has(x))) return { ...c, form, document: null, digest: null, fixtures: c.fixtures ?? [] };
    const document = documentOf(draftOf({ ...A, liveCatalogue: true, active: published ? { originals: published } : null }, form).circuit);
    const digest = 'sha256:' + sha256(storedText(document));
    checkedDocument(document, digest, c.id);
    return { ...c, form, document, digest, fixtures: c.fixtures ?? [] };
  });
}

async function open(address) {
  const store = sessionStore();
  assert.equal(store.selected().endpoint, 'https://api-staging.sidefx.io');
  const token = store.read(store.selected().endpoint)?.token;
  if (!token) throw Error('A signed-in staging session is required.');
  const { chromium } = await import('../../desktop/node_modules/playwright/index.mjs');
  const browser = await chromium.launch({ headless: false, channel: 'chrome' }).catch(() => chromium.launch({ headless: false }));
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block' });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: WEB + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  const seen = { index: null, receipts: new Map(), refused: [], errors: [], published: null };
  page.on('pageerror', e => seen.errors.push(e.message));
  page.on('response', async r => {
    const p = new URL(r.url()).pathname;
    try {
      if (p === INDEX && r.ok()) seen.index = await r.json();
      if (p === ACTIVE && r.ok()) {
        const b = await r.json(), documents = (b?.output ?? b)?.documents;
        if (Array.isArray(documents)) seen.published = new Map(documents.filter(d => d?.document).map(d => [d.document.capabilityId, { document: checkedDocument(d.document, d.digest, d.document.capabilityId) }]));
      }
      const m = /^\/workspace\/runs\/([^/]+)\/output$/.exec(p);
      if (m && r.ok()) { const b = await r.json(); const out = b?.output ?? b; if (out?.contractId === 'host-catalog-receipt.v1') seen.receipts.set(m[1], out); }
    } catch { /* a body the page itself reads; nothing here depends on it */ }
  });
  const nav = await page.goto(WEB + address, { waitUntil: 'commit' });
  say('opened', { address, revision: await nav.headerValue('x-sfx-frontend-revision') });
  return { browser, page, seen };
}

/** Let through only the POST this step is for. @param {any} page @param {any} seen @param {(input: any) => boolean} allowed */
async function guard(page, seen, allowed) {
  const sent = [];
  await page.route('**/*', route => {
    const r = route.request();
    if (r.method() === 'GET' || r.method() === 'HEAD') return route.continue();
    const path = new URL(r.url()).pathname;
    let body = null; try { body = r.postDataJSON(); } catch {}
    if (path === '/workspace/runs' && body?.subject === PUBLISHER && allowed(body.input)) {
      sent.push({ operation: body.input.operation, contractId: body.input.contractId ?? null, bytes: (r.postData() ?? '').length });
      say('admitting', sent.at(-1));
      return route.continue();
    }
    seen.refused.push(r.method() + ' ' + path + ' ' + (body?.subject ?? '') + ' ' + (body?.input?.operation ?? '') + ' ' + (body?.input?.contractId ?? 'whole form'));
    say('refused here', seen.refused.at(-1));
    return route.abort();
  });
  return sent;
}

const toastOf = page => page.evaluate(() => document.querySelector('.toast[role="status"]')?.textContent?.trim() ?? null);
async function waitToast(page, re, ms) {
  const end = Date.now() + ms;
  let last = null;
  while (Date.now() < end) {
    const t = await toastOf(page);
    if (t !== last) { say('page says', t); last = t; }
    if (t && re.test(t)) return t;
    await page.waitForTimeout(1000);
  }
  throw Error('No answer matching ' + re + ' within ' + ms + ' ms; last: ' + last);
}

async function publish(id) {
  let f = formsOf().find(x => x.id === id);
  assert.ok(f, 'Unknown declaration ' + id);
  const told = () => say('declaration', { id, digest: f.digest, chars: f.document ? storedText(f.document).length : null, fixtures: f.fixtures.length, route: f.path || null, invokes: f.invokes ?? [] });
  told();
  const { browser, page, seen } = await open('/circuit/api-catalogue');
  try {
    const sent = await guard(page, seen, input => input?.operation === 'publish' && input.contractId === CHANGE && input.action === 'add' &&
      input.capabilityId === id && input.document && 'sha256:' + sha256(storedText(input.document)) === f.digest && sent.length === 0);
    await page.waitForSelector('[data-t^="command:"]', { state: 'attached', timeout: 120000 });
    const listed = await page.$$eval('[data-t^="command:"]', els => [...new Set(els.map(e => e.getAttribute('data-t').slice(8)))]);
    say('list drawn', { capabilities: listed.length, revision: seen.index?.revision ?? null });
    assert.ok(!listed.includes(id), id + ' is already in the selected catalogue');
    // New capability reads the verified declarations first, then opens its form.
    await page.click('[data-t="top:new"]');
    await page.waitForSelector('[data-form="id"]', { timeout: 300000 });
    say('form open');
    if (!f.document) {
      assert.ok(seen.published, 'The page has not read the published declarations');
      f = formsOf(seen.published).find(x => x.id === id);
      assert.ok(f.document, 'Publish and activate what it invokes first: ' + f.invokes.filter(x => !seen.published.has(x)).join(', '));
      told();
    }
    if (f.fixtures.length) {
      const basis = /^\d+@(sha256:[0-9a-f]{64})$/.exec(seen.index?.revision ?? '')?.[1];
      assert.ok(basis, 'The page has not read the selected catalogue');
      const file = { basis, document: f.document, digest: f.digest, fixtures: f.fixtures };
      await page.setInputFiles('[data-steps-file]', { name: id + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      say('declaration loaded', { basis, fixtures: f.fixtures.length });
    } else {
      await page.click('[data-t="opt:template:ports"]');
      const fields = ['id', 'meaning', 'output', 'telemetry', 'ports', ...(f.form.invokes ? ['invokes'] : []), ...(f.path ? ['path', 'routeMeaning', 'routeInput'] : [])];
      if (f.path) await page.click(`[data-t="opt:method:${f.form.method}"]`);
      for (const name of fields) await page.fill(`[data-form="${name}"]`, f.form[name]);
      const user = await page.getAttribute('[data-t="opt:who:user"]', 'class');
      if (!/\bon\b/.test(user ?? '')) await page.click('[data-t="opt:who:user"]');
      say('form typed', { fields });
    }
    const ok = page.locator('[data-t="ok"]');
    await ok.waitFor({ timeout: 30000 });
    assert.ok(await ok.isEnabled(), 'Add the command is not offered: ' + (await toastOf(page)));
    await ok.click();
    say('staged', await toastOf(page));
    const press = page.locator('[data-t="top:publish"]');
    await page.waitForFunction(() => !document.querySelector('[data-t="top:publish"]')?.disabled, null, { timeout: 120000 });
    await press.click();
    const said = await waitToast(page, /was published|unconfirmed|did not|could not/i, 540000);
    // The candidate the page names, and its receipt among those the page read (the history holds older ones).
    const named = /Candidate (\d+)@([0-9a-f]{8})/.exec(said);
    const receipt = [...seen.receipts.values()].find(r => r.operation === 'publish' && r.status === 'PUBLISHED' && r.generation === Number(named?.[1]));
    say('published', { said, generation: receipt?.generation, candidate: receipt?.candidateDigest, run: receipt?.runId, sent, refused: seen.refused, errors: seen.errors });
    assert.match(said, /was published/);
  } finally { await browser.close(); }
}

// revise: Revise its steps on a published command, its steps replaced by the form's and nothing else of its document, then Publish. The
// one POST let through is a host-catalog-change.v1 revising exactly this command, whose document's steps read back as the form's.
async function revise(id) {
  const f = formsOf().find(x => x.id === id);
  assert.ok(f && !f.fixtures.length, 'Revise only a command declared by its steps: ' + id);
  const steps = JSON.parse(f.form.ports);
  say('declaration', { id, steps: steps.map(s => s.name), chars: f.form.ports.length });
  const { browser, page, seen } = await open('/circuit/api-catalogue');
  try {
    const sent = await guard(page, seen, input => input?.operation === 'publish' && input.contractId === CHANGE && input.action === 'revise' &&
      input.capabilityId === id && !!input.document && JSON.stringify(stepsOf(input.document)) === JSON.stringify(steps) && sent.length === 0);
    await page.waitForSelector(`[data-t="command:${id}"]`, { state: 'attached', timeout: 120000 });
    say('list drawn', { revision: seen.index?.revision ?? null });
    await page.locator(`[data-t="command:${id}"]`).first().dispatchEvent('click');
    const act = page.locator('[data-t="act:steps"]');
    await act.waitFor({ timeout: 300000 });
    await act.click();
    const ports = page.locator('[data-editor="steps"] [data-form="ports"]');
    await ports.waitFor({ timeout: 120000 });
    await ports.fill(f.form.ports);
    say('steps typed', { steps: steps.length });
    const ok = page.locator('[data-t="ok"]');
    await ok.waitFor({ timeout: 30000 });
    assert.ok(await ok.isEnabled(), 'Revise its steps is not offered: ' + (await toastOf(page)));
    await ok.click();
    say('staged', await toastOf(page));
    await page.waitForFunction(() => !document.querySelector('[data-t="top:publish"]')?.disabled, null, { timeout: 120000 });
    await page.locator('[data-t="top:publish"]').click();
    const said = await waitToast(page, /was published|unconfirmed|did not|could not/i, 540000);
    say('published', { said, sent, refused: seen.refused, errors: seen.errors });
    assert.match(said, /was published/);
  } finally { await browser.close(); }
}

async function activate(id, gen) {
  assert.match(gen ?? '', /^\d+@[0-9a-f]{8}$/, 'Name the candidate as <generation>@<digest8>');
  const { browser, page, seen } = await open('/circuit/api-catalogue?sel=' + encodeURIComponent('gen:' + gen));
  try {
    const [n, short] = gen.split('@');
    const sent = await guard(page, seen, input => input?.operation === 'activate' && typeof input.candidateDigest === 'string' &&
      input.candidateDigest.slice(7, 15) === short && sent.length === 0);
    const act = page.locator('[data-t="act:activate"]');
    await act.waitFor({ timeout: 300000 });
    await page.waitForFunction(() => !document.querySelector('[data-t="act:activate"]')?.disabled, null, { timeout: 300000 });
    say('activate offered', { generation: Number(n) });
    await act.click();
    const said = await waitToast(page, /answered|did not|could not|unconfirmed/i, 575000);
    const receipt = [...seen.receipts.values()].find(r => r.operation === 'activate' && r.generation === Number(n));
    const mine = (receipt?.fixtures ?? []).filter(x => x.capabilityId === id);
    say('activated', { said, status: receipt?.status, run: receipt?.runId, fixtures: (receipt?.fixtures ?? []).length,
      passed: (receipt?.fixtures ?? []).filter(x => x.passed).length, own: mine.map(x => ({ ordinal: x.fixtureOrdinal, passed: x.passed, failure: x.failure ?? null })), sent, refused: seen.refused, errors: seen.errors });
    assert.match(said, /answered ACTIVATED/);
    await page.waitForSelector(`[data-t="command:${id}"]`, { state: 'attached', timeout: 300000 });
    say('listed in the selected catalogue', { id });
  } finally { await browser.close(); }
}

// Read only: the generation as the page draws it and the newest receipts the page reads. Admits nothing, so it never presses Activate again.
async function check(gen) {
  assert.match(gen ?? '', /^\d+@[0-9a-f]{8}$/, 'Name the generation as <generation>@<digest8>');
  const { browser, page, seen } = await open('/circuit/api-catalogue?sel=' + encodeURIComponent('gen:' + gen));
  try {
    await guard(page, seen, () => false);
    await page.waitForSelector('[data-t^="command:"]', { state: 'attached', timeout: 120000 });
    await page.waitForTimeout(8000);
    const n = Number(gen.split('@')[0]);
    const receipts = [...seen.receipts.values()].filter(r => r.generation === n).map(r => ({ operation: r.operation, status: r.status, run: r.runId,
      fixtures: (r.fixtures ?? []).length, passed: (r.fixtures ?? []).filter(x => x.passed).length }));
    say('checked', { selected: seen.index?.revision ?? null, receipts, refused: seen.refused, errors: seen.errors });
  } finally { await browser.close(); }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [step, id, gen] = process.argv.slice(2);
  if (step === 'publish') await publish(id);
  else if (step === 'revise') await revise(id);
  else if (step === 'activate') await activate(id, gen);
  else if (step === 'check') await check(id);
  else if (step === 'forms') for (const f of formsOf()) say('form', { id: f.id, digest: f.digest, fixtures: f.fixtures.length, route: f.path || null, invokes: f.invokes ?? [] });
  else throw Error('Expected publish <id>, activate <id> <generation>@<digest8> or forms');
}
