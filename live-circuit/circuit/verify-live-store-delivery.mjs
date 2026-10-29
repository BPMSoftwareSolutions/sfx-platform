// Circuit reads use one resident kernel although the installed command is one-shot.
// The stub kernel refuses a one-shot launch and reports its process on every read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startAuthenticatedFixtureObserver, fixtureFetch } from './fixture-observer.mjs';

const estate = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-live-store-delivery-'));
const kernel = path.join(estate, 'kernel.mjs');
fs.writeFileSync(kernel, `if (!process.argv.includes('--resident-envelopes') || process.argv.includes('--stdin-envelope')) process.exit(2);
let buffer = '';
process.stdin.on('end', () => process.exit(0));
process.stdin.on('data', chunk => {
  buffer += chunk;
  for (let index; (index = buffer.indexOf('\\n')) >= 0;) {
    const envelope = JSON.parse(buffer.slice(0, index)); buffer = buffer.slice(index + 1);
    const outcome = [{ capabilityId: 'fixture-capability', namespaceId: 'fixture:capabilities', operation: envelope.operation, kernelPid: process.pid }];
    process.stdout.write(JSON.stringify({ disposition: 'terminated', outcome: { result: { outcome, cellTestimony: [] } } }) + '\\n');
  }
});
`);
fs.writeFileSync(path.join(estate, 'sfx.config.json'), JSON.stringify({ configurationType: 'sfx-project.v1', deliveries: {
  'database-memory': { type: 'process', command: process.execPath, cwd: os.tmpdir(), args: [kernel, '--stdin-envelope', '--config', 'kernel-host.json'] } } }));
const observer = await startAuthenticatedFixtureObserver({ SDA_ESTATE_DIR: estate });
try {
  const kernels = [];
  for (let read = 0; read < 3; read++) {
    const response = await fixtureFetch(observer.base + '/api/circuit/v1/capabilities?refresh=1');
    assert.equal(response.status, 200, 'Circuit catalog read through the resident kernel');
    const [entry] = (await response.json()).capabilities;
    assert.equal(entry.operation, 'list'); kernels.push(entry.kernelPid);
  }
  assert.equal(new Set(kernels).size, 1, 'One resident kernel serves every uncached circuit read');
  console.log(JSON.stringify({ status: 'PASS', reads: kernels.length, kernels: 1,
    checks: ['installed one-shot command selected as resident by the reader', 'no one-shot launch', 'one kernel boot across reads'] }));
} finally {
  observer.stop();
  fs.rmSync(estate, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
