// Four real executions across the installed profile/dependency boundary.
// No kernel reconformance, browser, model, or estate-wide enumeration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execute, parseCommand } from '../sfx-api/sfx-api.mjs';

const cases = [
  { id: 'csharp', target: 'csharp', subject: 'say-hello-world', input: {}, profile: 'sda-semantic-value-graph-provider.v1' },
  { id: 'node-satisfied', target: 'node', subject: 'version-satisfies-range', input: { version: '1.2.3', range: '^1.0.0' }, profile: 'npm-semver', outcome: 'SATISFIED' },
  { id: 'node-not-satisfied', target: 'node', subject: 'version-satisfies-range', input: { version: '2.0.0', range: '^1.0.0' }, profile: 'npm-semver', outcome: 'NOT_SATISFIED' },
  { id: 'python', target: 'python', subject: 'say-hello-world', input: {}, profile: 'sda-semantic-value-graph-provider.v1' },
];

export async function verifyKernelTargets({ origin, token, write }) {
  assert(token && typeof write === 'function');
  const health = await fetch(origin + '/healthz', { signal: AbortSignal.timeout(30000) }).then(r => { assert(r.ok); return r.json(); });
  assert.deepEqual(Object.keys(health.kernels ?? {}).sort(), ['csharp', 'node', 'python'], 'HOST_TARGET_NOT_CONFIGURED');
  const receipts = [];
  for (const fixture of cases) {
    const endpoint = origin + '/targets/' + fixture.target;
    let output = '';
    try {
    let execution;
    try { execution = await execute(parseCommand(['capability', 'observe', fixture.subject, '--input', JSON.stringify(fixture.input),
      '--events', '--timeout', '90']), { endpoint, token }, { out: text => { output += text; }, err: () => {} }); }
    finally {
      // The CLI emits the actual failed run before throwing when no domain
      // output exists. Retain that evidence before propagating the failure.
      assert(!output.includes(token), 'Credential must not enter evidence');
      if (output) write('kernel-' + fixture.id + '.json', JSON.parse(output));
    }
    const evidence = JSON.parse(output);
    assert.equal(execution.exitCode, 0, fixture.id + ': actual kernel execution must succeed');
    assert.deepEqual(evidence.gaps, [], fixture.id + ': complete execution evidence required');
    const response = await fetch(endpoint + '/v1/runs/' + encodeURIComponent(evidence.runId), {
      headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30000)
    });
    assert(response.ok);
    assert.equal(response.headers.get('x-sfx-kernel-target'), fixture.target, 'The configured API delivery must match the requested target');
    await response.body?.cancel();
    const provider = evidence.events.find(event => event.payload?.providerProfileId === fixture.profile && event.payload.disposition === 'completed');
    assert(provider, fixture.id + ': expected injected provider must complete in the live circuit');
    // The API retains target-native output: Python carries the declared outcome
    // inside its completed execution result; C# returns the outcome directly.
    const result = evidence.output.result;
    if (result) assert.equal(result.disposition, 'completed', fixture.id);
    const outcome = result ? result.outcome : evidence.output;
    if (fixture.outcome) {
      assert.equal(outcome.contractId, 'version-range-satisfaction.v1', fixture.id);
      assert.equal(outcome.status, fixture.outcome, fixture.id);
      assert.equal(outcome.satisfied, fixture.outcome === 'SATISFIED', fixture.id);
    }
    else {
      assert.equal(outcome.contractId, 'hello-world-greeting.v1');
      assert.equal(outcome.payload.message, 'Hello, World!');
    }
    receipts.push({ result: 'passed', id: fixture.id, target: fixture.target, kernel: health.kernels[fixture.target], runId: evidence.runId,
      providerProfileId: fixture.profile, providerEvidence: provider.eventId, outcome: fixture.outcome ?? outcome.contractId });
    } catch (error) {
      receipts.push({ result: 'failed', id: fixture.id, target: fixture.target,
        error: String(error.message).replaceAll(token, '[private]').slice(0, 2000) });
    }
  }
  const receipt = { checkedAt: new Date().toISOString(), release: health.release, cases: receipts };
  write('kernel-targets.json', receipt);
  const failures = receipts.filter(record => record.result === 'failed');
  assert.equal(failures.length, 0, failures.map(record => record.id + ': ' + record.error).join('\n'));
  return receipt;
}

// Same verifier locally and in CI; private stdin supplies the endpoint/token.
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  let input = ''; for await (const chunk of process.stdin) input += chunk;
  const { origin, token } = JSON.parse(input), directory = path.resolve(process.argv[2] || 'artifacts/kernel-targets');
  fs.mkdirSync(directory, { recursive: true });
  await verifyKernelTargets({ origin, token, write: (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n') });
  console.log('C#, Node SATISFIED/NOT_SATISFIED, and Python profile/dependency acceptance passed.');
}
