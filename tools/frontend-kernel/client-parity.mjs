// node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/client-parity.mjs [screenshot-directory]
// Navigate the shipped pages. Only the workspace reads are intercepted, never a renderer or a client asset.
// Optionally point SFX_PROVIDER_OBSERVATION at a saved workspace identity projection.
// It can demonstrate the lookup's wording, never confirm the selection or a catalogue generation.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { webClient, desktopClient } from '../coverage/clients.mjs';
import { activeRead } from '../../live-circuit/circuit/api-catalogue/js/publication.js';
import { expectedSummary } from '../live-circuit/catalogue-index.mjs';

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const retained = name => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/evidence/2026-12-11/fixture-twins/' + name + '.json.gz', import.meta.url))));
const active = retained('active-55'), receipt = retained('activate-receipt-f761c6aa');
const reader = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json', import.meta.url)));
const need = reader.makes[0];
const agent = '/circuit/agent';
const words = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/agent/frontend/data/surface.json', import.meta.url)));
const catalogue = '/circuit/api-catalogue?consumer=' + reader.id + '&sel=need:' + need.id;

// Check real text after font selection and SVG scaling. A valid document can
// still paint outside its box or have a control cover the observation band.
async function checkBlueprint(svg, id) {
  const problems = await svg.evaluate(async (s, id) => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const bad = [];
    const nodes = Array.from(s.querySelectorAll('.cm-nodes > .cm-n'));
    const rect = el => el.getBoundingClientRect();
    const contains = (parent, child) => {
      const a = rect(parent), b = rect(child);
      if (!b.width || !b.height || b.left < a.left - 0.5 || b.right > a.right + 0.5 ||
          b.top < a.top - 0.5 || b.bottom > a.bottom + 0.5) bad.push(child.textContent);
    };
    const [input, lane, output] = s.querySelectorAll('.cm-frames .cm-f-lane');
    if (!(rect(input).right < rect(lane).left && rect(lane).right < rect(output).left)) bad.push('lane overlap');
    const heading = nodes.find(n => n.textContent.includes(id) && !n.dataset.sejPart);
    const legend = nodes.find(n => n.textContent === 'Input');
    if (rect(heading).right >= rect(legend).left) bad.push('legend overlap');
    for (const node of nodes) {
      for (const label of node.querySelectorAll('text')) contains(node.firstElementChild, label);
      if (/^(Page |Execution ·|Open complete)/.test(node.textContent) || node.dataset.sejPart === 'event')
        contains(lane, node.firstElementChild);
    }
    const returns = Array.from(s.querySelectorAll('.cm-words text')).find(n => n.textContent.startsWith('Each call returns'));
    contains(lane, returns);
    if (s.querySelector('[data-sej-part=event] text').textContent !== id + '-requested') bad.push('event truncated');
    if (rect(s).bottom > rect(document.querySelector('#cm-camera')).top + 0.5) bad.push('camera overlap');
    return bad;
  }, id);
  assert.deepEqual(problems, []);
}

async function walk(start) {
  const C = await start();
  const { page, context, origin, name } = C;
  const errors = [], results = {}, inspections = [];
  const inspection = process.env.SFX_PROVIDER_OBSERVATION
    ? JSON.parse(readFileSync(process.env.SFX_PROVIDER_OBSERVATION, 'utf8')) : null;
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  const paths = new Set();
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (paths.has(m.location().url) && /^Failed to load resource: .*404/.test(m.text())) return;
    errors.push(m.text());
  });
  const shot = async id => {
    if (out) await page.screenshot({ path: path.join(out, name + '-' + id + '.png'), timeout: 22000 });
  };
  try {
    await context.route('**/*', route => {
      const req = route.request(), u = new URL(req.url());
      if (req.method() !== 'GET' || u.origin !== origin) {
        errors.push(req.method() + ' ' + u.pathname);
        return route.abort();
      }
      if (u.pathname === '/workspace/session' && name === 'web') return route.continue();
      if (u.pathname.startsWith('/workspace/conversations')) return new Promise(() => {});
      if (u.pathname === '/workspace/providers/' + need.inspection.id + '/inspection') {
        inspections.push(u.pathname);
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(inspection) });
      }
      if (u.pathname === '/workspace/host-catalog/index') return route.fulfill({ json: expectedSummary(active) });
      if (u.pathname === '/workspace/host-catalog/active') return route.fulfill({ json: active });
      if (u.pathname === '/workspace/retained-runs' && u.searchParams.get('capabilityId') === 'publish-host-capabilities')
        return route.fulfill({ json: { contractId: 'retained-run-list.v1', status: 'READ', runs: [
          { runId: receipt.runId, capabilityId: u.searchParams.get('capabilityId'), state: 'completed' }
        ] } });
      if (u.pathname === '/workspace/runs/' + receipt.runId + '/output') return route.fulfill({ json: receipt });
      if (u.pathname.startsWith('/workspace/') || u.pathname === '/events' || u.pathname === '/healthz')
        return route.fulfill({ contentType: 'application/json', body: 'null' });
      return route.continue();
    });
    await C.size(1600, 1000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const open = address => page.goto(origin + address, { waitUntil: 'domcontentloaded' });
    await open(agent);
    const entry = page.getByRole('link', { name: words.shell.here.label, exact: true });
    await entry.waitFor();
    results.entry = await entry.getAttribute('href');
    assert.equal(results.entry, agent + '?frontend=files');
    await shot('entry');
    await entry.click();
    const footer = page.locator('button[data-t="doc:footer"]');
    await footer.waitFor();
    results.files = await page.locator('tr[data-file] .fk-link[data-t^="doc:"]').allTextContents();
    await shot('files');
    await footer.click();
    const board = page.locator('.fk-board');
    const heading = board.locator('h2'), summary = board.locator('.fk-tiesum');
    const check = async (key, title, state) => {
      await board.locator('.fk-tiesum[data-state="' + state + '"]').waitFor();
      const selected = board.locator('button.fk-fx[aria-pressed="true"]');
      const visible = {
        title: await heading.innerText(), counts: await summary.innerText(),
        checks: await board.locator('.fk-tie.is-ok').count(),
        waiting: await board.locator('.fk-tie.is-wait').count(),
        outcomes: await selected.locator(':scope > b').allTextContents(),
      };
      assert.equal(visible.title, title);
      assert.equal(await board.locator('.fk-tie.is-red').count(), 0);
      results[key] = visible;
      await shot(key);
    };
    await check('initial', words.source.head, 'waiting');
    assert.equal(results.initial.checks, 7);
    assert.equal(results.initial.waiting, 1);
    assert.deepEqual(results.initial.outcomes, []);
    const actions = page.locator('.si-toolbar');
    const openFixtures = async (where, keyboard = false) => {
      const trigger = where.locator('[data-sej-fixtures]').first();
      if (keyboard) await trigger.press('Enter');
      else await trigger.click();
      await actions.locator('strong').first().waitFor({ timeout: 8000 });
      assert.equal(await page.locator('dialog[open]').count(), 0);
      assert.equal(await actions.locator('[data-verdict]').count(), 0);
    };
    const trace = page.locator('.si-trace');
    const dismissTrace = async () => {
      await trace.locator('button').click();
      await trace.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('[data-sej-light]').count(), 0);
    };
    // Sample painted frames, including clipping. A final label alone cannot prove
    // that the selected board lit up, moved in order, or stopped on the right part.
    const runOnBoard = async (scope, expected, all = false) => {
      const svg = scope.locator('svg.bp, svg.cm-circuit').first();
      const frames = await svg.evaluateHandle(board => {
        const seen = { steps: [], outcomes: [], wires: false, other: false, modal: false };
        const visible = part => {
          if (!part) return false;
          const rect = part.getBoundingClientRect();
          const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
          return rect.width > 0 && rect.height > 0 && document.elementsFromPoint(x, y).some(el => part.contains(el));
        };
        const sample = () => {
          const step = board.dataset.sejCurrent;
          if (step) {
            seen.modal ||= !!document.querySelector('dialog[open]');
            seen.other ||= document.querySelectorAll('[data-sej-trace]').length !== 1;
            const node = Array.from(board.querySelectorAll('[data-sej-light=current]')).find(p => p.dataset.sejPart === 'operation:' + step);
            if (visible(node) && parseFloat(getComputedStyle(node.querySelector('.box') ?? node.firstElementChild).strokeWidth) >= 3 && seen.steps.at(-1) !== step) seen.steps.push(step);
            seen.wires ||= Array.from(board.querySelectorAll('path[data-sej-light=current]')).some(w => getComputedStyle(w).animationName === 'sej-flow');
          }
          const end = board.querySelector('[data-sej-part^="variant:"][data-sej-light]');
          if (visible(end) && seen.outcomes.at(-1) !== end.dataset.sejPart) seen.outcomes.push(end.dataset.sejPart);
          if (!document.querySelector('.si-trace[data-finished]') && board.isConnected) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        return seen;
      });
      await actions.locator(all ? '[data-all]' : '[data-verify]').click();
      await page.locator('.si-compact').waitFor({ state: 'hidden', timeout: 1500 });
      await page.locator('.si-trace[data-finished]').waitFor();
      const seen = await frames.jsonValue();
      await frames.dispose();
      assert.deepEqual(seen, { ...expected, wires: true, other: false, modal: false });
      assert.equal(await svg.locator('[data-sej-light=current]').count(), 0);
      assert.equal(await trace.locator('p').count(), 0);
    };
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const footerRun = { steps: ['answer'], outcomes: ['variant:OPEN_DONE'] };
    await openFixtures(board);
    await runOnBoard(board, footerRun);
    results.inspection = await trace.locator('[data-verdict=success] b').allTextContents();
    assert.deepEqual(results.inspection, ['OPEN_DONE', 'OPEN_DONE', 'node-page']);
    await shot('inspect');
    await dismissTrace();
    assert.equal(await board.locator('.fk-tie.is-ok').count(), 8);
    assert.equal(await board.locator('.fk-tie.is-wait').count(), 0);
    const row = page.locator('.fk-circuitrow').first();
    await openFixtures(row, true);
    await runOnBoard(row, footerRun);
    assert.deepEqual(await trace.locator('[data-verdict=success] b').allTextContents(), results.inspection);
    await dismissTrace();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const fixture = board.locator('button.fk-fx').first();
    await fixture.click();
    await check('run', words.source.matched, 'matched');
    assert.equal(results.run.checks, 8);
    assert.equal(results.run.waiting, 0);
    assert.deepEqual(results.run.outcomes, ['OPEN_DONE']);
    await board.locator('.fk-tie.is-ok').last().click();
    await board.locator('.fk-tie.is-pinned').waitFor();
    const values = board.locator('.fk-callout code');
    await values.first().waitFor();
    results.pinned = await values.allTextContents();
    assert.deepEqual(results.pinned, ['OPEN_DONE', 'OPEN_DONE']);
    await shot('pinned');
    await fixture.click();
    assert.equal(await values.count(), 0);
    await C.theme('dark');
    const press = t => page.locator('[data-t="' + t + '"]').first().click();
    await open(agent + '?frontend=files');
    await press('view:kernel');
    await page.locator('.fk-host').first().waitFor();
    results.hosts = await page.locator('.fk-host .tile-l').allTextContents();
    assert.ok(results.hosts.length);
    await shot('kernel');
    await press('view:files');
    const documents = page.locator('[data-document]');
    results.documents = await documents.locator('option[value^="doc:"]').allTextContents();
    await documents.selectOption('doc:workbench/js/graph-of');
    await board.waitFor();
    await shot('graph');
    await openFixtures(board);
    assert.ok(await actions.locator('[data-verify]').isDisabled());
    await page.locator('.si-compact > button').click();
    await actions.waitFor({ state: 'hidden' });
    for (const module of ['playback-clock', 'navigation']) {
      await press('view:files');
      await press('file:circuit/' + module + '.js');
      const box = page.locator('.fk-live[data-live="' + module + '"]');
      await box.scrollIntoViewIfNeeded();
      const frame = page.frameLocator('iframe.fk-frame');
      await frame.locator('body[data-ready="1"]').waitFor();
      assert.ok(await page.locator('iframe.fk-frame').isVisible());
      results[module] = await frame.locator('h4').allTextContents();
      assert.ok(results[module][0].includes(module + '.js'));
      const clock = module === 'playback-clock';
      await press(clock ? 'live:speed' : 'live:toggle');
      if (clock) {
        await frame.locator('#b .lv-fields').filter({ hasText: '"rate":4' }).waitFor();
        assert.equal(await frame.locator('#a .lv-fields').innerText(), await frame.locator('#b .lv-fields').innerText());
      } else {
        await frame.locator('#b details.authority-tree[open]').first().waitFor();
        assert.equal(await frame.locator('#a').innerText(), await frame.locator('#b').innerText());
      }
      await shot(module);
      await press('doc:' + module);
      await board.locator('button.fk-fx').first().waitFor();
      assert.ok(await board.locator('button.fk-fx.tone-amber').count());
    }
    const negative = board.locator('button.fk-fx.tone-amber').first();
    await openFixtures(board);
    await actions.locator('[data-all]').click();
    await page.locator('.si-compact').waitFor({ state: 'hidden' });
    await page.locator('.si-trace[data-finished]').waitFor();
    assert.deepEqual(await trace.locator('[data-verdict=success] b').allTextContents(), ['DRAWN', 'DRAWN', 'node-page']);
    assert.deepEqual(await trace.locator('[data-verdict=failure] b').allTextContents(), ['NOT_DRAWN', 'NOT_DRAWN', 'node-page']);
    assert.equal(await trace.locator('[data-verdict=failed]').count(), 0);
    await shot('inspect-all');
    await dismissTrace();
    await negative.click();
    await check('negative', words.source.expectedFailure, 'matched');
    assert.equal(results.negative.outcomes.length, 1);
    await press('view:files');
    const readerLink = page.locator('.fk-review a');
    assert.equal(await readerLink.getAttribute('href'), catalogue);
    await readerLink.click();
    const compare = page.locator('.cn-compare');
    const picker = compare.locator('[data-comparison]');
    await picker.waitFor();
    assert.equal(await picker.locator('option').count(), need.fixtures.length);
    assert.match(await compare.locator('header').innerText(), new RegExp(receipt.runId));
    for (const i of [0, need.fixtures.length - 1]) {
      if (i) await picker.selectOption(String(i));
      const row = need.fixtures[i], w = row.observation;
      const pair = await compare.locator('.cn-values code').allTextContents();
      assert.deepEqual(pair, [w.inputDigest, w.expectedDigest]);
      assert.equal(await compare.getAttribute('data-result'), 'pending');
      assert.equal(await picker.inputValue(), String(i));
      results['catalogue' + i] = [await compare.innerText(), await picker.locator('option:checked').innerText()];
      assert.ok(results['catalogue' + i][1].includes(row.label));
    }
    await shot('catalogue');
    const selection = page.locator('.cn-inspection');
    const copy = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/api-catalogue/data/surface.json', import.meta.url))).consumer.editor.foundation.provider;
    await selection.getByText(inspection?.reported ?? copy.unavailable, { exact: !inspection }).first().waitFor();
    assert.equal(await selection.locator('strong').innerText(), copy.verdict);
    assert.equal(inspections.length, 1);
    await selection.scrollIntoViewIfNeeded();
    await shot('inspection');
    await open('/circuit/api-catalogue?view=lifecycle&sel=capability:compare-kernel-evidence');
    const lifecycle = page.locator('.lc-drawing');
    await lifecycle.locator('[data-sej-fixtures]').first().waitFor();
    const boardOutcomes = await lifecycle.locator('[data-t^="variant:"]').evaluateAll(parts =>
      parts.map(part => part.getAttribute('data-t').slice('variant:'.length)));
    await openFixtures(lifecycle);
    assert.equal(await actions.locator('option').count(), 2);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stages = ['evidence', 'compare'];
    // Cancel during the call. Neither its result nor later steps may survive.
    await actions.locator('[data-verify]').click();
    await lifecycle.locator('[data-sej-current=evidence]').waitFor();
    await dismissTrace();
    await openFixtures(lifecycle);
    await runOnBoard(lifecycle, { steps: [...stages, ...stages], outcomes: ['variant:COMPARABLE', 'variant:DIFFERS'] }, true);
    results.lifecycle = await trace.locator('[data-verdict]').evaluateAll(rows => rows.map(r => [
      r.dataset.verdict, ...Array.from(r.querySelectorAll('b'), b => b.textContent)
    ]));
    assert.deepEqual(results.lifecycle.map(r => r.slice(0, 3)), [
      ['success', 'COMPARABLE', 'COMPARABLE'], ['failure', 'DIFFERS', 'DIFFERS']
    ]);
    assert.match(await trace.innerText(), /1 \/ 2/);
    for (const [, expected, observed] of results.lifecycle) {
      assert.ok(boardOutcomes.includes(expected) && boardOutcomes.includes(observed), 'verified outcomes must be on the board');
    }
    await shot('lifecycle');
    await dismissTrace();
    await openFixtures(lifecycle);
    await actions.locator('select').selectOption('1');
    await runOnBoard(lifecycle, { steps: stages, outcomes: ['variant:DIFFERS'] });
    assert.equal(await trace.locator('[data-verdict=failure]').count(), 1);
    assert.equal(await trace.locator('[data-verdict=success]').count(), 0);
    await dismissTrace();
    // A retained published scenario with no executable examples still opens on its own board.
    const scene = JSON.parse(readFileSync(new URL('../../docs/replay-timing-fidelity/scene.json', import.meta.url)));
    await context.route('**/workspace/circuits/' + scene.capabilityId + '/scenario*', route => route.fulfill({ json: scene }));
    await open('/circuit/explorer?capability=' + scene.capabilityId + '&look=wide&at=circuit&n=1');
    await actions.locator('strong').waitFor();
    results.explorer = await actions.getAttribute('aria-label');
    assert.ok(results.explorer.endsWith(scene.scenarioId));
    assert.equal(await actions.locator('[data-verify]').count(), 0);
    for (const key of ['ask', 'evidence', 'import']) assert.ok(await actions.locator('[data-' + key + ']').isVisible());
    await shot('explorer');
    // This API command has no estate definition. Reproduce the two published
    // misses. Only these GETs may log 404, then require the verified catalogue.
    const misses = new Map([['details', 'CAPABILITY_NOT_FOUND'], ['scenario', 'CELL_EXECUTION_FAILED']]);
    const command = 'arrange-agent-conversation';
    for (const [read, error] of misses) {
      await context.route('**/workspace/circuits/' + command + '/' + read + '*', route => {
        assert.equal(route.request().method(), 'GET');
        paths.add(route.request().url());
        return route.fulfill({ status: 404, json: { error } });
      });
    }
    await open('/circuit/explorer?capability=' + command + '&look=wide&at=circuit&n=1');
    const explorer = page.locator('#cm-map'), wide = explorer.locator('svg.cm-circuit');
    await wide.locator('[data-sej-part="operation:answer"]').waitFor();
    assert.equal(paths.size, 2);
    await checkBlueprint(wide, command);
    await shot('command');
    await C.size(1050, 820);
    await checkBlueprint(wide, command);
    await shot('command-compact');
    if (name === 'web') {
      await C.size(640, 760);
      await checkBlueprint(wide, command);
    }
    await C.size(1600, 1000);
    assert.equal(await page.locator('dialog[open], [data-sej-inspect]').count(), 0);
    await actions.getByRole('button', { name: 'Run fixture', exact: true }).waitFor();
    // Use a real catalogue example in the agent's return format. No send,
    // synthetic provider reply, publication or new admission is needed.
    const example = activeRead(active, '').originals.get(command).fixtures[0];
    const draft = { given: example.input, answers: example.answers, expect: { outcome: 'RETURNED', response: example.expected } };
    await actions.locator('[data-import]').click();
    await actions.locator('[data-proposal]').fill(JSON.stringify({ scenario: command, fixtures: [draft] }));
    await actions.locator('[data-add]').click();
    assert.equal(await actions.locator('select').inputValue(), '5');
    assert.equal(await trace.count(), 0);
    await runOnBoard(explorer, { steps: ['answer'], outcomes: ['variant:RETURNED'] });
    assert.match(await trace.locator('[data-verdict=success]').innerText(), /Agent draft 1/);
    await dismissTrace();
    await actions.locator('[data-remove]').click();
    assert.equal(await actions.locator('option').count(), 5);
    await runOnBoard(explorer, { steps: ['answer'], outcomes: ['variant:RETURNED'] });
    assert.equal(await trace.locator('[data-verdict=success]').count(), 1);
    await dismissTrace();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await actions.locator('select').selectOption('2');
    await actions.locator('[data-verify]').click();
    await page.locator('.si-trace[data-finished]').waitFor();
    assert.match(await trace.locator('[data-verdict=failed]').innerText(), /Observed RETURNED · REFUSED/);
    assert.equal(await trace.locator('[data-verdict=success]').count(), 0);
    await dismissTrace();
    for (const entry of ['explorer', 'catalogue']) {
      if (entry === 'catalogue') await open('/circuit/api-catalogue?open=' + command);
      if (entry === 'catalogue') await openFixtures(page.locator('.canvas'));
      assert.equal(await actions.locator('option').count(), 5);
      await actions.locator('[data-all]').click();
      await page.locator('.si-compact').waitFor({ state: 'hidden' });
      await page.locator('.si-trace[data-finished]').waitFor();
      results[entry + 'Verification'] = await trace.locator('[data-verdict]').evaluateAll(rows => rows.map(r => r.dataset.verdict));
      assert.deepEqual(results[entry + 'Verification'], ['success', 'success', 'failed', 'failed', 'success']);
      assert.match(await trace.innerText(), /3 \/ 5/);
      await shot(entry + '-verdicts');
      if (entry === 'explorer') {
        assert.equal(await actions.locator('select').inputValue(), '4');
        assert.deepEqual(await trace.locator('.si-badge').allTextContents(),
          ['1 · KEPT', '2 · KEPT', '3 · REFUSED', '4 · REFUSED', '5 · KEPT']);
        await trace.locator('[role=status] > details > summary').click();
        assert.equal(await trace.locator('[data-verdict=failed]:visible').count(), 2);
      }
      await dismissTrace();
    }
    assert.deepEqual(errors, []);
    return results;
  } catch (e) {
    console.error(name, page.url(), errors.slice(0, 3));
    await shot('failure').catch(() => {});
    throw e;
  } finally { await C.close(); }
}

const web = await walk(webClient);
const desktop = await walk(desktopClient);
assert.deepEqual(web, desktop);
console.log('Web and desktop agree on %d documents, %d hosts, both live comparisons, %s, %s and %d reader cases.',
  web.documents.length, web.hosts.length, web.run.counts, web.negative.outcomes[0], need.fixtures.length);
