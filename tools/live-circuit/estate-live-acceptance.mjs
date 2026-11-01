// Release acceptance must join a newly admitted run to Estate by exact run/root
// identity. A populated fixture or an older retained run cannot satisfy it.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { admissionBody, OBJECTIVE_CAPABILITY } from '../../live-circuit/circuit/objective-run.js';
import { invokingNode } from '../../live-circuit/circuit/nested-execution.js';
import { inlineGraph } from '../../live-circuit/circuit/observe-panel.js';
import { workspaceUrl } from '../../live-circuit/circuit/workspace-url.mjs';
import { observeObjectiveInput } from './objective-input-evidence.mjs';
import { acceptanceEvidence, observeExecution } from './acceptance-evidence.mjs';
import { recordSessionChecks } from './browser-acceptance-evidence.mjs';
import { recordBrowserPageErrors } from './browser-page-errors.mjs';

export async function watchEstateExecution({ context, origin, cookie, directory, page: suppliedPage, estate: suppliedEstate, open }) {
  await mkdir(directory, { recursive: true });
  const page = suppliedPage ?? await context.newPage(), estate = suppliedEstate ?? page;
  const sessionProof = acceptanceEvidence(path.join(directory, 'estate-session'), { secrets: () => [cookie?.split('=').slice(1).join('=')] });
  const sessions = recordSessionChecks(page, sessionProof);
  const pageErrors = recordBrowserPageErrors(page, () => 'Estate live delivery');
  let runId, instances = [], pending = Promise.resolve(), failure;
  const requests = [];
  const onRequest = request => requests.push(new URL(request.url()).pathname);
  page.on('request', onRequest);
  if (open) await open(); else await page.goto(origin + '/circuit/estate');
  await estate.locator('#connection').filter({ hasText: 'Connected to remote execution feed' }).waitFor({ timeout: 120000 });
  // Observe the actual rendered membership, including changes shorter than a
  // network polling interval. No extra reader or execution is invoked here.
  await estate.locator('#screen').evaluate(node => {
    node.acceptanceSamples = [];
    const sample = () => {
      const instances = [...node.querySelectorAll('.cap-card[data-executions]')].flatMap(card => JSON.parse(card.dataset.executions));
      const value = JSON.stringify(instances);
      if (value === node.acceptanceLast) return;
      node.acceptanceLast = value;
      node.acceptanceSamples.push({ observedAt: new Date().toISOString(), instances });
    };
    node.acceptanceObserver = new MutationObserver(sample);
    node.acceptanceObserver.observe(node, { childList: true, subtree: true, attributes: true }); sample();
  });
  const samples = () => estate.locator('#screen').evaluate(node => node.acceptanceSamples);
  return {
    page, estate, get instances() { return instances; },
    admit(id) {
      runId = id;
      pending = (async () => {
        await estate.locator(`.cap-card[data-executions*=${JSON.stringify(runId)}]`).first().waitFor({ timeout: 120000 });
        await page.screenshot({ path: path.join(directory, 'estate-live-running.png'), fullPage: true });
      })().catch(error => { failure = error; });
    },
    async verify(run, graphs, { membershipTimeoutMs = 30000 } = {}) {
      const roots = graphs.map(g => g.rootExecutionId);
      assert(roots.length >= 2, 'ESTATE_NESTED_ACCEPTANCE_REQUIRES_PARENT_AND_CHILD');
      await pending; if (failure) throw failure;
      // Completion from the run API does not acknowledge the independent live
      // stream. Select retained live instances and await their exact rendered
      // membership; no database read, replay or fixed sleep supplies the proof.
      await estate.getByRole('button', { name: 'Invoked', exact: true }).click();
      const delivery = await estate.locator('#screen').evaluate((node, { runId, roots, timeout }) => new Promise(resolve => {
        let observer, timer;
        const inspect = () => {
          const instances = [...node.querySelectorAll('.cap-card[data-executions]')].flatMap(card => JSON.parse(card.dataset.executions))
            .filter(e => e.runId === runId);
          const missingRoots = roots.filter(root => !instances.some(e => e.rootExecutionId === root));
          const parentChild = instances.some(e => e.parent?.runId === runId && roots.includes(e.parent.rootExecutionId));
          return { runId, expectedRoots: roots, missingRoots, parentChild, instances, observedAt: new Date().toISOString() };
        };
        const finish = value => { clearTimeout(timer); observer?.disconnect(); resolve(value); };
        const check = () => { const value = inspect(); if (!value.missingRoots.length && value.parentChild) finish(value); };
        observer = new MutationObserver(check); observer.observe(node, { childList: true, subtree: true, attributes: true });
        timer = setTimeout(() => finish(inspect()), timeout); check();
      }), { runId, roots, timeout: membershipTimeoutMs });
      await writeFile(path.join(directory, 'estate-delivery.json'), JSON.stringify(delivery, null, 2) + '\n');
      assert(!delivery.missingRoots.length && delivery.parentChild,
        'ESTATE_FRESH_RUN_MISSING: rendered parent/child call required; missing roots: ' + JSON.stringify(delivery.missingRoots));
      const liveSamples = (await samples()).map(s => ({ ...s, instances: s.instances.filter(e => e.runId === runId) }));
      assert(liveSamples.some(s => (!run.endedAt || Date.parse(s.observedAt) < Date.parse(run.endedAt)) &&
        s.instances.some(e => !['returned', 'failed'].includes(e.state))), 'ESTATE_LIVE_VISIBILITY_MISSING');
      assert(!requests.some(p => p.startsWith('/workspace/estate-execution/') &&
        !['/workspace/estate-execution/scopes', '/workspace/estate-execution/stream'].includes(p)), 'UNEXPECTED_RETAINED_READ_IN_LIVE');
      instances = delivery.instances;
      assert(roots.every(root => instances.some(e => e.rootExecutionId === root)), 'ESTATE_TERMINAL_ROOT_MISSING');
      assert.equal(instances.length, roots.length, 'Exact instances without duplicates');
      assert.equal(pageErrors.count, 0, 'Estate browser JavaScript errors');
      await estate.locator('#screen').evaluate(node => node.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(directory, 'estate-fresh-invoked.png'), fullPage: true });
      const report = { result: 'PASS', runId, expectedRoots: roots, samples: liveSamples,
        instances: instances.map(e => ({ rootExecutionId: e.rootExecutionId, capabilityId: e.capabilityId, state: e.state, parent: e.parent })),
        basis: 'Fresh online execution; exact run/root joins; live visibility observed before process completion. Missing declared returns remain unconfirmed.' };
      await writeFile(path.join(directory, 'estate-fresh-run.json'), JSON.stringify(report, null, 2) + '\n');
      return report;
    },
    async close() {
      page.off('request', onRequest); await pending;
      await sessions.close(); sessionProof.write('page-errors.json', pageErrors.snapshot(sessionProof.redact));
      await page.screenshot({ path: path.join(directory, 'estate-final.png'), fullPage: true }).catch(() => {});
      const captured = await estate.locator('#screen').evaluate(node => { node.acceptanceObserver?.disconnect(); return node.acceptanceSamples; }).catch(() => []);
      await writeFile(path.join(directory, 'estate-samples.json'), JSON.stringify(captured, null, 2) + '\n');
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
  const proof = acceptanceEvidence(directory, { secrets: () => [cookie?.split('=').slice(1).join('=')] });
  const watch = await watchEstateExecution(options), { page, estate } = watch;
  const inputEvidence = await observeObjectiveInput({ page, estate, directory });
  const save = (name, value) => writeFile(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
  const get = async route => {
    const response = await fetch(origin + route, { headers: { cookie }, redirect: 'error', signal: AbortSignal.timeout(45000) });
    assert.equal(response.status, 200, route); return response.json();
  };
  let runId, observed, pendingAdmission;
  try {
    await estate.locator('#estate-objective-input').fill(ESTATE_OBJECTIVE);
    pendingAdmission = page.waitForResponse(r => new URL(r.url()).pathname === '/workspace/runs' && r.request().method() === 'POST', { timeout: 120000 }).then(async response => {
      assert.equal(response.status(), 202); runId = (await response.json()).runId;
      observed = observeExecution({ origin, runId, cookie, evidence: proof }); watch.admit(runId);
      return response;
    });
    const [response] = await proof.check('admission', 'One Estate objective submission', () => Promise.all([pendingAdmission, estate.locator('#estate-objective-run').click()]));
    assert.equal(inputEvidence.records.filter(r => r.subject === OBJECTIVE_CAPABILITY).length, 1, 'ONE_OBJECTIVE_ADMISSION_REQUEST_REQUIRED');
    assert.deepEqual(response.request().postDataJSON(), admissionBody(ESTATE_OBJECTIVE));
    await proof.check('ui', 'Estate shows the fresh admission in live mode', async () => {
      await estate.locator('#estate-objective-status').filter({ hasText: runId }).waitFor();
      assert.equal(await estate.locator('#mode').inputValue(), 'live');
      assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
      await estate.locator('#estate-objective-form').evaluate(node => node.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(directory, 'estate-objective-admitted.png'), fullPage: true });
    });
    const { run, events } = await observed.require();
    const graphs = events.map(inlineGraph).filter(Boolean);
    const { nested, mechanic, binding } = await proof.check('execution', 'Captured objective child and invoking NodePlatform mechanic', async () => {
      const nested = events.find(e => e.kind === 'nested-capability-invocation.v1' && e.payload?.capabilityId === ESTATE_CHILD);
      assert.equal(nested?.payload?.capabilityId, ESTATE_CHILD, 'EXACT_OBJECTIVE_AND_EQUITY_CHILD_REQUIRED');
      assert(nested.payload.parentRootExecutionId && nested.payload.invokingCellExecutionId, 'NESTED_PARENT_IDENTITY_REQUIRED');
      const graph = graphs.find(g => g.rootExecutionId === nested.payload.parentRootExecutionId);
      assert(graph, 'PARENT_GRAPH_CAPTURE_REQUIRED');
      const scene = await get(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', { capabilityId: OBJECTIVE_CAPABILITY, namespaceId: 'sidefx:capabilities' }));
      const mechanic = graph.cells.find(c => c.cellId === nested.payload.invokingCellId);
      assert.equal(mechanic?.authorityId, 'operation:sda-node-consumer-runtime.v1');
      const nodeId = invokingNode(scene, graph, nested.payload);
      const binding = scene.operationBindings.find(b => b.nodeId === nodeId && b.providerId === 'ScenarioKernel.NodePlatform' && b.platformId === 'sda-node-consumer-runtime.v1');
      assert(binding, 'NESTED_CALL_MUST_JOIN_NODE_PLATFORM_BINDING');
      await save('nested-node-platform-evidence.json', { runId, nested, mechanic, binding, sceneDigest: scene.snapshotDigest,
        basis: 'Producer child admission and captured invoking mechanic joined to the current declared NodePlatform provider. This is not a network-level MCP trace.' });
      return { nested, mechanic, binding };
    });
    const membership = await proof.check('ui', 'Estate renders the observed parent, child and binding', async () => {
      const membership = await watch.verify(run, graphs);
      const instances = watch.instances;
      const parent = instances.find(e => e.capabilityId === OBJECTIVE_CAPABILITY && !e.parent);
      const child = instances.find(e => e.capabilityId === ESTATE_CHILD && e.parent?.rootExecutionId === parent?.rootExecutionId);
      assert(parent && child, 'EXACT_OBJECTIVE_AND_EQUITY_CHILD_REQUIRED');
      assert.equal(nested.payload.rootExecutionId, child.rootExecutionId);
      assert.equal(nested.payload.parentRootExecutionId, parent.rootExecutionId);
      assert.equal(nested.payload.invokingCellExecutionId, child.parent.invokingCellExecutionId);
      await estate.locator('#estate-open-run').click();
      await captureEstateNestedCircuit({ page, estate, directory, childRoot: child.rootExecutionId });
      return membership;
    });
    const result = { result: 'PASS', checkedAt: new Date().toISOString(), objective: ESTATE_OBJECTIVE, runId, membership,
      childCapability: ESTATE_CHILD, nestedEventId: nested.eventId, invokingCellId: mechanic.cellId, binding,
      basis: 'Fresh objective submitted from Estate; actual parent/child membership, live observation, retained nested admission, captured NodePlatform mechanic and rendered nested circuit; no synthetic routes.' };
    assert.equal(inputEvidence.records.filter(r => r.subject === OBJECTIVE_CAPABILITY).length, 1, 'ONE_OBJECTIVE_ADMISSION_REQUEST_REQUIRED');
    await save('result.json', result); return result;
  } catch (error) {
    await pendingAdmission?.catch(() => {}); await observed?.done;
    proof.failure(error, { runId }); await save('failure.json', { runId, boundary: error.boundary, message: error.message }); throw error;
  }
  finally {
    await observed?.done;
    await inputEvidence.stop(); await watch.close();
  }
}
