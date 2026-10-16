// Release acceptance must join a newly admitted run to Estate by exact run/root
// identity. A populated fixture or an older retained run cannot satisfy it.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
import { admissionBody, OBJECTIVE_CAPABILITY } from '../../live-circuit/circuit/objective-run.js';
import { invokingNode } from '../../live-circuit/circuit/nested-execution.js';
import { observeObjectiveInput } from './objective-input-evidence.mjs';

export async function watchEstateExecution({ context, origin, cookie, directory, page: suppliedPage, estate: suppliedEstate, open }) {
  await mkdir(directory, { recursive: true });
  const page = suppliedPage ?? await context.newPage(), estate = suppliedEstate ?? page;
  let runId, latest, pending = Promise.resolve(), failure;
  const samples = [];
  const getRun = async () => {
    const response = await fetch(origin + '/api/circuit/v1/runs/' + runId, { headers: { cookie }, signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200); return response.json();
  };
  const onResponse = response => {
    if (!response.url().includes('/estate-execution/snapshot?') || response.status() !== 200) return;
    pending = pending.then(async () => {
      latest = validateReaderSnapshot(await response.json());
      if (!runId) return;
      const model = projectReaderEstate(latest), instances = model.executions.filter(e => e.runId === runId);
      if (!instances.length) return;
      const run = await getRun();
      samples.push({ observedAt: new Date().toISOString(), runState: run.state, asOf: latest.asOf,
        roots: instances.map(e => e.rootExecutionId), calls: model.calls.filter(c => c.child.runId === runId).length });
      if (run.state === 'executing' && !samples.slice(0, -1).some(s => s.runState === 'executing')) {
        await estate.locator('.cap-card').first().waitFor({ timeout: 10000 });
        await estate.locator('#screen').evaluate(node => node.scrollIntoView({ block: 'start' }));
        await page.screenshot({ path: path.join(directory, 'estate-live-running.png'), fullPage: true });
      }
    }).catch(error => { failure = error; });
  };
  page.on('response', onResponse);
  const first = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?'), { timeout: 120000 });
  if (open) await open(); else await page.goto(origin + '/circuit/estate');
  assert.equal((await first).status(), 200, 'ESTATE_INITIAL_READ_REQUIRED'); await pending;
  if (failure) throw failure;
  return {
    page, estate, get latest() { return latest; },
    admit(id) { runId = id; },
    async verify(run) {
      const roots = (run.graphs ?? []).map(g => g.rootExecutionId);
      assert(roots.length >= 2, 'ESTATE_NESTED_ACCEPTANCE_REQUIRES_PARENT_AND_CHILD');
      const deadline = Date.now() + 120000;
      while (!samples.some(sample => roots.every(root => sample.roots.includes(root)) && sample.calls >= 1)) {
        if (failure) throw failure;
        assert(Date.now() < deadline, 'ESTATE_FRESH_RUN_MISSING: fresh parent/child absent from Estate');
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      assert(samples.some(sample => sample.runState === 'executing'), 'ESTATE_LIVE_VISIBILITY_MISSING: no Estate instance appeared while the fresh run was executing');
      const model = projectReaderEstate(latest), instances = model.executions.filter(e => e.runId === runId);
      assert.equal(new Set(instances.map(e => e.key)).size, roots.length, 'Exact instances without duplicates');
      await estate.getByRole('button', { name: 'Invoked', exact: true }).click();
      await estate.locator('#screen').evaluate(node => node.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(directory, 'estate-fresh-invoked.png'), fullPage: true });
      const report = { result: 'PASS', runId, expectedRoots: roots, samples,
        instances: instances.map(e => ({ rootExecutionId: e.rootExecutionId, capabilityId: e.capabilityId, state: e.state, parent: e.parent })),
        basis: 'Fresh online execution; exact run/root joins; live visibility observed before process completion. Missing declared returns remain unconfirmed.' };
      await writeFile(path.join(directory, 'estate-fresh-run.json'), JSON.stringify(report, null, 2) + '\n');
      return report;
    },
    async close() {
      page.off('response', onResponse); await pending;
      await page.screenshot({ path: path.join(directory, 'estate-final.png'), fullPage: true }).catch(() => {});
      await writeFile(path.join(directory, 'estate-samples.json'), JSON.stringify(samples, null, 2) + '\n');
      if (!suppliedPage) await page.close();
    }
  };
}

export const ESTATE_OBJECTIVE = "What's MSFT price today?";
export const ESTATE_CHILD = 'resolve-equity-market-price-evidence-v2';

export async function captureEstateNestedCircuit({ page, estate, directory, childRoot }) {
  await estate.locator('.estate-circuit-viewer .component-hit').first().waitFor({ timeout: 120000 });
  const nestedCircuit = estate.locator(`.nested-execution[data-child-root=${JSON.stringify(childRoot)}]`).first();
  await nestedCircuit.locator('.nested-viewer .component-hit').first().waitFor({ timeout: 120000 });
  // Combined layout deliberately hides the separate child heading. Capture the
  // rendered child viewport that is visible in both layouts.
  await nestedCircuit.locator('.nested-viewport').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(directory, 'estate-nested-circuit.png'), fullPage: true });
  await estate.locator('.estate-circuit-viewer .slide-link[aria-label="Open ScenarioKernel.NodePlatform"]').first().click();
  await estate.getByText('Current provider bindings', { exact: true }).click();
  const inspector = estate.locator('.estate-inspector');
  assert.match(await inspector.innerText(), /ScenarioKernel\.NodePlatform/);
  await inspector.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(directory, 'estate-node-platform.png'), fullPage: true });
}

// The same acceptance drives hosted Estate and the desktop's Estate frame.
// It submits the user's exact objective once; it never forces a child route.
export async function acceptEstateObjective(options) {
  const { origin, cookie, directory } = options;
  const watch = await watchEstateExecution(options), { page, estate } = watch;
  const inputEvidence = await observeObjectiveInput({ page, estate, directory });
  const save = (name, value) => writeFile(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
  const get = async route => {
    const response = await fetch(origin + '/api/circuit/v1/' + route, { headers: { cookie }, signal: AbortSignal.timeout(45000) });
    assert.equal(response.status, 200, route); return response.json();
  };
  let runId;
  try {
    await estate.locator('#estate-objective-input').fill(ESTATE_OBJECTIVE);
    const admitted = page.waitForResponse(r => new URL(r.url()).pathname === '/api/circuit/v1/runs' && r.request().method() === 'POST', { timeout: 120000 });
    await estate.locator('#estate-objective-run').click();
    const response = await admitted;
    assert.equal(inputEvidence.records.filter(r => r.subject === OBJECTIVE_CAPABILITY).length, 1, 'ONE_OBJECTIVE_ADMISSION_REQUEST_REQUIRED');
    assert.deepEqual(response.request().postDataJSON(), admissionBody(ESTATE_OBJECTIVE));
    assert.equal(response.status(), 202); runId = (await response.json()).runId; assert(runId);
    watch.admit(runId);
    await save('admission.json', { runId, objective: ESTATE_OBJECTIVE, request: admissionBody(ESTATE_OBJECTIVE), admittedAt: new Date().toISOString() });
    await estate.locator('#estate-objective-status').filter({ hasText: runId }).waitFor();
    assert.equal(await estate.locator('#mode').inputValue(), 'live');
    assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
    await estate.locator('#estate-objective-form').evaluate(node => node.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(directory, 'estate-objective-admitted.png'), fullPage: true });
    let run; const deadline = Date.now() + 360000;
    do {
      run = await get('runs/' + runId);
      if (!['accepted', 'admitted', 'queued', 'executing'].includes(run.state)) break;
      assert(Date.now() < deadline, 'ESTATE_OBJECTIVE_COMPLETION_TIMEOUT');
      await new Promise(resolve => setTimeout(resolve, 1000));
    } while (true);
    await save('run.json', run);
    assert.equal(run.state, 'completed', 'Estate MSFT objective must complete');
    const membership = await watch.verify(run);
    const model = projectReaderEstate(watch.latest), instances = model.executions.filter(e => e.runId === runId);
    const parent = instances.find(e => e.capabilityId === OBJECTIVE_CAPABILITY && !e.parent);
    const child = instances.find(e => e.capabilityId === ESTATE_CHILD && e.parent?.rootExecutionId === parent?.rootExecutionId);
    assert(parent && child, 'EXACT_OBJECTIVE_AND_EQUITY_CHILD_REQUIRED');
    const events = []; let cursor = 0;
    for (let count = 0; count < 100; count++) {
      const batch = await get(`runs/${runId}/events?after=${cursor}`);
      assert.equal(batch.runId, runId); assert(!batch.gap);
      for (const event of batch.events) {
        assert.equal(event.cursor, cursor + 1); assert.equal(event.eventId, `urn:sda-api:run-event:${runId}:${event.cursor}`);
        cursor = event.cursor; events.push(event);
      }
      if (cursor >= batch.latestCursor) break;
      assert(batch.events.length && count < 99, 'NESTED_EVIDENCE_INCOMPLETE');
    }
    const nested = events.find(e => e.kind === 'nested-capability-invocation.v1' && e.payload?.rootExecutionId === child.rootExecutionId);
    assert.equal(nested?.payload?.capabilityId, ESTATE_CHILD);
    assert.equal(nested.payload.parentRootExecutionId, parent.rootExecutionId);
    assert.equal(nested.payload.invokingCellExecutionId, child.parent.invokingCellExecutionId);
    const graph = await get(`runs/${runId}/graph?rootExecutionId=${encodeURIComponent(parent.rootExecutionId)}`);
    const scene = await get('scenario?' + new URLSearchParams({ capabilityId: OBJECTIVE_CAPABILITY, namespaceId: 'sidefx:capabilities' }));
    const mechanic = graph.cells.find(c => c.cellId === nested.payload.invokingCellId);
    assert.equal(mechanic?.authorityId, 'operation:sda-node-consumer-runtime.v1');
    const nodeId = invokingNode(scene, graph, nested.payload);
    const binding = scene.operationBindings.find(b => b.nodeId === nodeId && b.providerId === 'ScenarioKernel.NodePlatform' && b.platformId === 'sda-node-consumer-runtime.v1');
    assert(binding, 'NESTED_CALL_MUST_JOIN_NODE_PLATFORM_BINDING');
    await save('nested-node-platform-evidence.json', { runId, nested, mechanic, binding, sceneDigest: scene.snapshotDigest,
      basis: 'Producer child admission and captured invoking mechanic joined to the current declared NodePlatform provider. This is not a network-level MCP trace.' });
    await estate.locator('#estate-open-run').click();
    await captureEstateNestedCircuit({ page, estate, directory, childRoot: child.rootExecutionId });
    const result = { result: 'PASS', checkedAt: new Date().toISOString(), objective: ESTATE_OBJECTIVE, runId, membership,
      childCapability: child.capabilityId, nestedEventId: nested.eventId, invokingCellId: mechanic.cellId, binding,
      basis: 'Fresh objective submitted from Estate; actual parent/child membership, live observation, retained nested admission, captured NodePlatform mechanic and rendered nested circuit; no synthetic routes.' };
    assert.equal(inputEvidence.records.filter(r => r.subject === OBJECTIVE_CAPABILITY).length, 1, 'ONE_OBJECTIVE_ADMISSION_REQUEST_REQUIRED');
    await save('result.json', result); return result;
  } catch (error) { await save('failure.json', { runId, message: error.message }); throw error; }
  finally {
    await inputEvidence.stop(); await watch.close();
  }
}
