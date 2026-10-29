// Deployment custody and runnable entry checks; no estate access or reconformance.
import fs from 'node:fs';
import { residentKernelDelivery } from '../estate/demo/circuit/kernel-delivery.mjs';
import { resolveEstateCli } from '../api/services/sda-api/dist/src/estate.js';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = '/opt/sfx', release = JSON.parse(fs.readFileSync(root + '/release.json'));
const sha = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
for (const [relative, digest] of Object.entries(release.circuit.files)) {
  const file = root + '/' + relative, stat = fs.lstatSync(file), expected = release.sda?.files[relative];
  if (stat.isSymbolicLink()) {
    const link = fs.readlinkSync(file), install = path.join(root, ...relative.split('/').slice(0, 2));
    assert(!path.isAbsolute(link) && link === expected?.link);
    const within = path.relative(install, fs.realpathSync(file));
    assert(within && !within.startsWith('..') && !path.isAbsolute(within));
    assert.equal(sha('symlink:' + link), digest);
  } else {
    assert.equal(sha(fs.readFileSync(file)), digest, 'RELEASE_FILE_MISMATCH: ' + relative);
    if (expected) assert.equal(stat.mode & 0o777, expected.mode, 'SDA_FILE_MODE_MISMATCH: ' + relative);
  }
}
assert.equal(release.composite?.website, false); assert(!fs.existsSync('/app'));
if (fs.existsSync('/tmp/runtime/kernel')) {
  assert.deepEqual(Object.keys(release.sda.kernels).sort(), ['csharp', 'node', 'python']);
  const deliveries = JSON.parse(fs.readFileSync(root + '/estate/sfx.config.json')).deliveries;
  for (const target of ['csharp', 'node', 'python']) {
    const kernel = release.sda.kernels[target], installed = root + '/kernel/' + kernel.artifactDigest.slice(7);
    const delivery = deliveries[target === 'csharp' ? 'database-memory' : 'database-memory-' + target];
    assert.equal(delivery.target, target); assert.equal(delivery.cwd, installed);
    assert.equal(delivery.type, 'process', 'ONE_SHOT_KERNEL_COMMAND_REQUIRED: ' + target);
    assert(delivery.args.includes('--stdin-envelope')); assert(!delivery.args.includes('--resident-envelopes'));
    const apiCli = residentKernelDelivery(resolveEstateCli({ SDA_ESTATE_DIR: root + '/estate', SDA_DELIVERY_TARGET: target }));
    assert.equal(apiCli.deliveryType, 'resident'); assert.equal(apiCli.target, target);
    assert(apiCli.deliveryArgs.includes('--resident-envelopes')); assert(!apiCli.deliveryArgs.includes('--stdin-envelope'));
    assert(apiCli.deliveryArgs.includes('--json'), 'API_MACHINE_OBSERVATION_LANE_REQUIRED: ' + target);
    if (target === 'csharp') {
      const verified = JSON.parse(execFileSync(delivery.command, ['verify', '--install-root', installed], { encoding: 'utf8' }));
      assert.equal(verified.status, 'VERIFIED'); assert.equal(verified.artifactDigest, kernel.artifactDigest);
    } else {
      // Starts the actual installed carrier. This catches absent interpreter,
      // native dependency/ABI or install-closure failures before binding staging.
      const args = delivery.args.filter(arg => !['--stdin-envelope', '--resident-envelopes'].includes(arg));
      execFileSync(delivery.command, [...args, '--help'], { cwd: installed, timeout: 30000, stdio: 'pipe',
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    }
  }
}
