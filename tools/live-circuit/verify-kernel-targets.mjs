// Installed consumer CLI -> public staging origin -> declared target -> retained run.
// Four narrow profile/dependency calls. No host is started by this verifier.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acceptanceEvidence, requireCliExecution } from './acceptance-evidence.mjs';

const cases = [
  { id: 'csharp', target: 'csharp', subject: 'say-hello-world', input: {}, profile: 'sda-semantic-value-graph-provider.v1' },
  { id: 'node-satisfied', target: 'node', subject: 'version-satisfies-range', input: { version: '1.2.3', range: '^1.0.0' }, profile: 'npm-semver', outcome: 'SATISFIED' },
  { id: 'node-not-satisfied', target: 'node', subject: 'version-satisfies-range', input: { version: '2.0.0', range: '^1.0.0' }, profile: 'npm-semver', outcome: 'NOT_SATISFIED' },
  // Existing greeting has no exclusive Python profile. Keep explicit Python
  // availability proof until an estate capability declares that restriction.
  { id: 'python', target: 'python', explicit: true, subject: 'say-hello-world', input: {}, profile: 'sda-semantic-value-graph-provider.v1' },
];

export async function verifyKernelTargets({ origin, token, write }) {
  assert(token && typeof write === 'function');
  const health = await fetch(origin + '/healthz', { signal: AbortSignal.timeout(30000) }).then(r => { assert(r.ok); return r.json(); });
  assert.deepEqual(Object.keys(health.kernels ?? {}).sort(), ['csharp', 'node', 'python'], 'HOST_TARGET_NOT_CONFIGURED');
  // Same standalone files as the installed API client; no checkout imports or
  // in-process execute/configuration seam. Native credential-store tests remain
  // separate; the consumer machine credential is supplied privately to the child.
  const install = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-smoke-client-'));
  const source = fileURLToPath(new URL('../sfx-api/', import.meta.url));
  for (const name of ['sfx-api.mjs', 'run-response.mjs', 'auth.mjs', 'session-store.mjs', 'session-store.ps1', 'credential.ps1'])
    fs.copyFileSync(path.join(source, name), path.join(install, name));
  const config = path.join(install, 'config.json');
  fs.writeFileSync(config, JSON.stringify({ endpoint: origin }));
  const command = args => new Promise((resolve, reject) => {
    const env = { ...process.env, SFX_API_CONFIG: config, SFX_API_TOKEN: token, SFX_SESSION_HOME: path.join(install, 'sessions') };
    delete env.SFX_API_ENDPOINT; delete env.SFX_API_ARGV_B64; delete env.SDA_API_TOKEN;
    const child = spawn(process.execPath, [path.join(install, 'sfx-api.mjs'), ...args, '--auth', 'machine', '--endpoint', origin, '--timeout', '120'],
      { cwd: install, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', bytes => { out += bytes; });
    child.stderr.on('data', bytes => { err += bytes; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, out, err }));
  });
  const receipts = [];
  try {
    for (const fixture of cases) {
      let output = '', evidence, provider, outcome, delivery;
      const proof = acceptanceEvidence(null, { secrets: () => [token], write: (name, value) => write(`kernel-${fixture.id}-${name}`, value) });
      try {
        const targetArgs = fixture.explicit ? ['--target', fixture.target] : [];
        const execution = await command(['capability', 'observe', fixture.subject, '--input', JSON.stringify(fixture.input), '--json', '--events', ...targetArgs]);
        output = execution.out;
        assert(!output.includes(token) && !execution.err.includes(token), 'Credential must not enter evidence');
        evidence = output ? JSON.parse(output) : null;
        if (evidence) write('kernel-' + fixture.id + '.json', evidence);
        await proof.check('execution', 'Kernel outcome and injected provider', async () => {
          if (execution.err.includes('PROVIDER_LANGUAGE_UNAVAILABLE') || evidence?.state?.failure?.code === 'PROVIDER_LANGUAGE_UNAVAILABLE')
            throw new Error('X14: staging host did not route the declared capability to ' + fixture.target);
          assert.equal(execution.code, 0, fixture.id + ': ' + execution.err.slice(0, 1500));
          await requireCliExecution(evidence, proof);
          assert.equal(evidence.state.state, 'completed');
          assert.deepEqual(evidence.gaps, [], 'Complete execution evidence required');
          provider = evidence.events.find(event => event.payload?.providerProfileId === fixture.profile && event.payload.disposition === 'completed');
          assert(provider, fixture.id + ': expected injected provider must complete');
          const result = evidence.output.result;
          if (result) assert.equal(result.disposition, 'completed');
          outcome = result ? result.outcome : evidence.output;
          if (fixture.outcome) {
            assert.equal(outcome.contractId, 'version-range-satisfaction.v1');
            assert.equal(outcome.status, fixture.outcome); assert.equal(outcome.satisfied, fixture.outcome === 'SATISFIED');
          } else {
            assert.equal(outcome.contractId, 'hello-world-greeting.v1'); assert.equal(outcome.payload.message, 'Hello, World!');
        }
        });
        // Read every run through the unchanged origin, without a target flag.
        await proof.check('retention', 'Same-origin exact-run readback', async () => {
          const reopened = await command(['run', evidence.runId, '--json', '--events']);
          if (reopened.out.trim()) proof.write('readback.json', JSON.parse(reopened.out));
          assert.equal(reopened.code, 0, 'Same-endpoint run read: ' + reopened.err.slice(0, 1000));
          const retained = JSON.parse(reopened.out);
          assert.equal(retained.runId, evidence.runId); assert.equal(retained.state.state, 'completed');
          assert.deepEqual(retained.output, evidence.output);
          assert.deepEqual(retained.events, evidence.events);
        });
        await proof.check('delivery', 'Declared target and release kernel manifest', async () => {
          const response = await fetch(origin + '/v1/runs/' + encodeURIComponent(evidence.runId) + '/delivery', {
            headers: { authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(30000) });
          delivery = await response.json(); proof.write('delivery.json', { status: response.status, delivery });
          assert(response.ok, 'Host delivery record required');
          assert.equal(delivery.contractId, 'sfx-run-delivery.v1'); assert.equal(delivery.runId, evidence.runId);
          assert.equal(delivery.target, fixture.target);
          assert.match(delivery.kernelManifestDigest, /^sha256:[a-f0-9]{64}$/);
          assert.equal(delivery.kernelManifestDigest, health.kernels[fixture.target].manifestDigest, 'This release must supply the delivered kernel');
          assert.equal(delivery.release, health.release);
        });
        receipts.push({ result: 'passed', id: fixture.id, target: fixture.target, kernel: health.kernels[fixture.target],
          runId: evidence.runId, providerProfileId: fixture.profile, providerEvidence: provider.eventId,
          outcome: fixture.outcome ?? outcome.contractId, sameOriginRead: 'passed', delivery });
      } catch (error) {
        proof.failure(error, { runId: evidence?.runId });
        receipts.push({ result: 'failed', id: fixture.id, target: fixture.target,
          runId: evidence?.runId, boundary: error.boundary ?? 'setup',
          classification: error.classification ?? (error.code === 'ERR_ASSERTION' ? 'product' : 'unclassified'),
          error: String(error.message).replaceAll(token, '[private]').slice(0, 2000) });
      }
    }
    const receipt = { case: 'staging-node-delivery', checkedAt: new Date().toISOString(), origin, client: 'installed standalone CLI',
      authentication: 'consumer machine credential', release: health.release, cases: receipts };
    write('kernel-targets.json', receipt);
    const failures = receipts.filter(record => record.result === 'failed');
    if (failures.length) throw Object.assign(new Error(failures.map(record => record.id + ': ' + record.error).join('\n')), {
      boundary: new Set(failures.map(record => record.boundary)).size === 1 ? failures[0].boundary : 'multiple',
      classification: new Set(failures.map(record => record.classification)).size === 1 ? failures[0].classification : 'unclassified',
    });
    return receipt;
  } finally { fs.rmSync(install, { recursive: true, force: true }); }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  let input = ''; for await (const chunk of process.stdin) input += chunk;
  const { origin, token } = JSON.parse(input), directory = path.resolve(process.argv[2] || 'artifacts/kernel-targets');
  fs.mkdirSync(directory, { recursive: true });
  await verifyKernelTargets({ origin, token, write: (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n') });
  console.log('Installed client: declared Node delivery, C# control, Python, same-origin retained reads and manifest custody passed.');
}
