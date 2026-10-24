import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { criticalGates, assertCriticalLedger } from './policy.mjs';

const read = name => fs.readFileSync(new URL('../../.github/workflows/' + name, import.meta.url), 'utf8');
function assertCriticalWorkflow(text, allowed) {
  const jobs = [...text.matchAll(/^  ([a-z][a-z0-9-]*):$/gm)].map(m => m[1]).filter(x => !['push', 'pull_request', 'workflow_dispatch', 'workflow_run'].includes(x));
  assert.deepEqual(jobs.sort(), [...allowed].sort(), 'PERIPHERAL_JOB_IN_CRITICAL_WORKFLOW');
  for (const match of text.matchAll(/^    needs:\s*(.+)$/gm)) {
    const names = match[1].replace(/[\[\]]/g, '').split(',').map(x => x.trim());
    for (const name of names) assert(allowed.includes(name), 'PERIPHERAL_DEPENDENCY: ' + name);
  }
  assert(!/desktop-publication|desktop-qualified|windows-cli|workflow[s]?: \['Desktop/.test(text), 'PERIPHERAL_ARTIFACT_OR_WORKFLOW_REQUIRED');
}
test('desktop/client/presentation failure cannot enter the critical workflow dependency graph', () => {
  const checks = read('staging-checks.yml'), release = read('staging.yml');
  assertCriticalWorkflow(checks, ['contracts', 'candidate-browser', 'sda', 'identity']);
  assertCriticalWorkflow(release, ['release', 'finish']);
  assert.throws(() => assertCriticalWorkflow(release.replace('    needs: release', '    needs: [release, windows-cli]'), ['release', 'finish']), /PERIPHERAL_DEPENDENCY/);
  assert.throws(() => assertCriticalWorkflow(checks + '\n  desktop-packages:\n    runs-on: macos-15\n', ['contracts', 'candidate-browser', 'sda', 'identity']), /PERIPHERAL_JOB/);
  for (const name of ['desktop-release.yml', 'post-release-qualification.yml', 'client-checks.yml']) {
    assert(!read(name).includes('group: live-circuit-staging-release'), name + ' must not hold the critical lock');
  }
});
test('acceptance requires every critical gate and ignores independent failed qualifications', () => {
  const ledger = Object.fromEntries(criticalGates.map(id => [id, { result: 'passed' }]));
  assertCriticalLedger({ ...ledger, cli: { result: 'failed' }, desktop: { result: 'failed' }, presentation: { result: 'failed' } });
  for (const id of criticalGates) {
    assert.throws(() => assertCriticalLedger({ ...ledger, [id]: { result: 'failed' } }), /Required gate/);
    const missing = { ...ledger }; delete missing[id];
    assert.throws(() => assertCriticalLedger(missing), /Required gate/);
  }
});
