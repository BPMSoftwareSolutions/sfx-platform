// Release acceptance must join a newly admitted run to Estate by exact run/root
// identity. A populated fixture or an older retained run cannot satisfy it.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';

export async function watchEstateExecution({ context, origin, cookie, directory }) {
  const page = await context.newPage();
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
        await page.locator('.cap-card').first().waitFor({ timeout: 10000 });
        await page.screenshot({ path: path.join(directory, 'estate-live-running.png'), fullPage: true });
      }
    }).catch(error => { failure = error; });
  };
  page.on('response', onResponse);
  const first = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?'), { timeout: 120000 });
  await page.goto(origin + '/circuit/estate'); await first; await pending;
  return {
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
      await page.getByRole('button', { name: 'Invoked', exact: true }).click();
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
      await page.close();
    }
  };
}
