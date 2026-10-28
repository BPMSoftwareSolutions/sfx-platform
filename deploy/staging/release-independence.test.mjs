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
test('desktop/client failure cannot enter the critical workflow dependency graph', () => {
  const checks = read('staging-checks.yml'), release = read('staging.yml');
  assertCriticalWorkflow(checks, ['contracts', 'candidate-browser', 'sda', 'identity', 'release', 'qualification']);
  assertCriticalWorkflow(release, ['release', 'finish']);
  assert.throws(() => assertCriticalWorkflow(release.replace('    needs: release', '    needs: [release, windows-cli]'), ['release', 'finish']), /PERIPHERAL_DEPENDENCY/);
  assert.throws(() => assertCriticalWorkflow(checks + '\n  desktop-packages:\n    runs-on: macos-15\n', ['contracts', 'candidate-browser', 'sda', 'identity', 'release', 'qualification']), /PERIPHERAL_JOB/);
  for (const name of ['desktop-release.yml', 'post-release-qualification.yml', 'client-checks.yml']) {
    assert(!read(name).includes('group: live-circuit-staging-release'), name + ' must not hold the critical lock');
  }
});
test('acceptance requires every critical gate and ignores independent failed qualifications', () => {
  const ledger = Object.fromEntries(criticalGates.map(id => [id, { result: 'passed' }]));
  assertCriticalLedger({ ...ledger, cli: { result: 'failed' }, desktop: { result: 'failed' } });
  for (const id of criticalGates) {
    assert.throws(() => assertCriticalLedger({ ...ledger, [id]: { result: 'failed' } }), /Required gate/);
    const missing = { ...ledger }; delete missing[id];
    assert.throws(() => assertCriticalLedger(missing), /Required gate/);
  }
});

test('one automatic platform run keeps rollback locked and post-release failures outside acceptance', () => {
  const parent = read('staging-checks.yml'), release = read('staging.yml'), post = read('post-release-qualification.yml');
  for (const reusable of [release, post]) {
    assert.match(reusable, /on:\n  workflow_call:/);
    assert(!reusable.includes('workflow_run:'));
    assert(!reusable.includes('workflow_dispatch:'));
  }
  assert(!/^concurrency:/m.test(parent), 'Cancelling qualification must not cancel an active release or rollback');
  assert.match(release, /group: live-circuit-staging-release\n  cancel-in-progress: false/);
  assert.match(release, /finish:[\s\S]*if: always\(\) && needs.release.result != 'skipped'/);
  assert.match(release, /if: always\(\) && steps.accepted.outcome != 'success'/);
  assert(release.includes('node deploy/staging/release.mjs rollback'));
  assert(!release.includes('post-release-qualification.yml'), 'Independent follow-up cannot extend the release lock');
  const call = parent.slice(parent.indexOf('  release:'));
  assert.match(call, /needs: \[contracts, candidate-browser, sda, identity\]/);
  assert.match(call, /qualification:\n    needs: release\n    if: needs.release.result == 'success'/);
  assert.deepEqual([...post.matchAll(/^  ([a-z][a-z0-9-]*):$/gm)].map(match => match[1]), ['context', 'windows-cli']);
  assert.match(release, /inputs.source_commit == github.sha/);
  for (const kind of ['sda', 'identity']) {
    assert(release.includes('artifact-ids: ${{ inputs.' + kind + '_artifact_id }}'));
    assert(parent.includes('needs.' + kind + '.outputs.artifact-id'));
  }
  assert(post.includes('artifact-ids: ${{ inputs.accepted_artifact_id }}'));
  assert(!post.includes('sort((a,b)'), 'Follow-up must use the accepted artifact ID, never latest-name lookup');
});
