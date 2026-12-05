import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { strictJson } from './strict-json.mjs';
import { executeHosted, verifyReadback, verifyReceipt } from './hosted-acceptance.mjs';

// The host supplies its published contracts/fixtures for integration checks.
const contracts = process.env.SFX_HOST_CONTRACTS;
test('strict JSON rejects escaped/nested duplicate keys and malformed values', () => {
  for (const input of ['{"a":1,"\\u0061":2}', '{"x":{"a":1,"a":2}}', '[1,]', '01', '{"a":NaN}', '{"a":"unterminated}'])
    assert.throws(() => strictJson(input));
  assert.deepEqual(strictJson('{"a":[1,true,null,"\\\""],"__proto__":{}}'), JSON.parse('{"a":[1,true,null,"\\\""],"__proto__":{}}'));
});
test('hosted request protocol and recovery', { skip: !contracts }, async t => {
  const profileText = fs.readFileSync(path.join(contracts, 'sfx-api-hosted-csharp.v1.profile.json'), 'utf8');
  const profile = JSON.parse(profileText), endpoint = profile.host.endpoint;
  const digest = 'sha256:' + createHash('sha256').update(profileText).digest('hex');
  const reading = { contractId: 'hosted-execution-profile-reading.v1', profileId: profile.profileId, profileVersion: 5, profileDigest: digest, profileText };
  const fixture = JSON.parse(fs.readFileSync(path.join(contracts, 'examples/hosted-execution-v5/receipt-accepted.json')));
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-hosted-'));
  const originalFetch = globalThis.fetch;
  async function run({ input = {}, mutateDiscovery, exchange, subject = 'accept-hosted-execution-profile' } = {}) {
    const calls = []; let stdout = '', stderr = '';
    globalThis.fetch = async (url, init) => { calls.push({ url, init }); return exchange(url,init,calls.length); };
    const result = await executeHosted({ timeout: 1000, submission: { subject, input } },
      { endpoint, authentication: 'user', token: 'private-test-token', traceDirectory: temporary },
      { out: text => { stdout += text; }, err: text => { stderr += text; } }, async () => mutateDiscovery ? mutateDiscovery(structuredClone(reading)) : reading);
    assert.ok(!stdout.includes('private-test-token')); assert.ok(!stderr.includes('private-test-token'));
    return { result, calls, value: JSON.parse(stdout), stderr };
  }
  try {
    await t.test('forged input is rejected before discovery or HTTP', async () => {
      const r = await run({ input: { principalId: 'spoofed' } });
      assert.equal(r.value.code,'ACCEPTANCE_REQUEST_INVALID'); assert.equal(r.calls.length,0);
    });
    await t.test('tampered digest and foreign origin never dispatch', async () => {
      for (const change of [d => ({ ...d, profileDigest: 'sha256:' + '0'.repeat(64) }), d => {
        const p = JSON.parse(d.profileText); p.host.endpoint = 'https://foreign.invalid'; d.profileText = JSON.stringify(p);
        d.profileDigest = 'sha256:' + createHash('sha256').update(d.profileText).digest('hex'); return d;
      }]) { const r = await run({ mutateDiscovery: change }); assert.equal(r.value.code,'PROFILE_IDENTITY_MISMATCH'); assert.equal(r.calls.length,0); }
    });
    await t.test('unsupported descriptors never reach /runs or coordinator', async () => {
      const r = await run({ mutateDiscovery: d => { const p=JSON.parse(d.profileText); delete p.acceptance.invocation;
        d.profileText=JSON.stringify(p); d.profileDigest='sha256:'+createHash('sha256').update(d.profileText).digest('hex'); return d; } });
      assert.equal(r.value.code,'CLIENT_DISPATCH_UNSUPPORTED'); assert.equal(r.calls.length,0);
    });
    await t.test('an uncertain POST keeps one attempt and never retries', async () => {
      const r = await run({ exchange: async () => { throw new Error('connection lost'); } });
      assert.equal(r.result.exitCode,3); assert.equal(r.value.outcome,'UNKNOWN'); assert.equal(r.calls.length,1);
      assert.equal(r.calls[0].init.headers['X-SFX-Acceptance-Attempt-Id'],r.value.attemptId);
      assert.equal(r.calls[0].init.redirect,'error');
    });
    await t.test('ACCEPTED bytes are returned unchanged, independently read, and proved', async () => {
      let raw, receipt;
      const r = await run({ exchange: async (url,init,n) => {
        if (n===1) { receipt=structuredClone(fixture); receipt.invocation.attemptId=init.headers['X-SFX-Acceptance-Attempt-Id'];
          raw=Buffer.from(JSON.stringify(receipt)); return new Response(raw); }
        return Response.json({ contractId:'hosted-execution-acceptance-read-result.v1', status:'RECEIPT_AVAILABLE',
          attemptId:receipt.invocation.attemptId, requestExecutionId:receipt.evaluator.executionId, profileDigest:digest,
          receiptByteLength:raw.length, receiptSha256:'sha256:'+createHash('sha256').update(raw).digest('hex'), receiptBytesBase64:raw.toString('base64'), receipt });
      } });
      assert.equal(r.result.exitCode,0); assert.equal(r.calls.length,2); assert.deepEqual(r.value,receipt);
      assert.match(r.stderr,/FULFILLED/); assert.equal(r.calls[0].init.body,'{}'); assert.match(r.calls[1].url,new RegExp('/'+r.result.attemptId+'$'));
    });
    await t.test('REJECTED receipt survives readback failure with exit 2', async () => {
      const rejected=JSON.parse(fs.readFileSync(path.join(contracts,'examples/hosted-execution-v5/receipt-rejected.json')));
      const r=await run({exchange: async (url,init,n)=>{if(n===2) throw new Error('offline'); rejected.invocation.attemptId=init.headers['X-SFX-Acceptance-Attempt-Id']; return Response.json(rejected);}});
      assert.equal(r.result.exitCode,2); assert.deepEqual(r.value,rejected); assert.match(r.stderr,/unverified/);
    });
    await t.test('invalid receipt bytes survive verification failure without a proof', async () => {
      const raw = Buffer.from('{"contractId":"hosted-execution-acceptance.v1","status":"ACCEPTED"}');
      const r = await run({exchange: async () => new Response(raw)});
      assert.equal(r.result.exitCode,1); assert.equal(r.value.code,'ACCEPTANCE_RECEIPT_INVALID');
      assert.equal(r.calls.length,1);
      const root = path.join(temporary,'hosted-acceptance');
      const directory = path.join(root,fs.readdirSync(root).find(name=>name.startsWith(r.result.attemptId+'-')));
      assert.deepEqual(fs.readFileSync(path.join(directory,'receipt.json')),raw);
      assert.ok(!fs.existsSync(path.join(directory,'delivery-proof.json')));
    });
    await t.test('readback refuses changed bytes and swapped identities',()=>{
      const record=JSON.parse(fs.readFileSync(path.join(contracts,'examples/hosted-execution-v5/read-result-receipt.json')));
      verifyReadback(record,digest,record.attemptId);
      record.receiptByteLength++; assert.throws(()=>verifyReadback(record,digest,record.attemptId));
      const bad=structuredClone(fixture); bad.invocation.requestExecutionId='11111111-1111-4111-8111-000000000099';
      assert.throws(()=>verifyReceipt(bad,digest,bad.invocation.attemptId));
    });
  } finally { globalThis.fetch=originalFetch; fs.rmSync(temporary,{recursive:true,force:true}); }
});

test('v6 binds all four resolutions, the crossing, and payload readback to authenticated discovery', { skip: !contracts }, () => {
  const receipt = JSON.parse(fs.readFileSync(path.join(contracts, 'examples/hosted-execution-v5/receipt-accepted.json')));
  const endpoint = 'https://authenticated.example';
  const digest = 'sha256:' + 'a'.repeat(64);
  const names = ['csharp', 'node', 'python', 'java'];
  const languages = names.map((language, i) => ({ language, kernel: { artifactDigest: String(i).repeat(64) } }));
  const limits = names.map(language => ({ language, concurrentRuns: language === 'csharp' ? 2 : 1, waitingRuns: 64 }));
  const profile = { profileVersion: 6, host: { endpoint, deployment: 'fixture' }, runtime: { languages, runs: { preference: names } },
    providers: { crossings: { bridge: 'deployed' } }, executionPaths: { request: receipt.checks.T6.observed.request, worker: { languages: limits } } };
  Object.assign(receipt, { contractId: 'hosted-execution-acceptance.v2', profileId: 'sfx-api-hosted', profileVersion: 6, profileDigest: digest });
  receipt.invocation.expectedProfileDigest = digest;
  receipt.deployment.host = 'fixture';
  delete receipt.deployment.kernelArtifactDigest;
  const pins = receipt.deployment.kernelArtifactDigests = Object.fromEntries(languages.map(x => [x.language, 'sha256:' + x.kernel.artifactDigest]));
  const checks = receipt.checks;
  const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const observed = (runIds, observed) => ({ kind: 'OBSERVED', status: 'PASSED', runIds, observed });
  checks.T3 = observed([], { admissionExecutionId: id(100), errorCode: 'PROVIDER_LANGUAGE_UNAVAILABLE',
    capabilityId: 'probe-hosted-execution-language-refusal', registeredRun: false,
    providers: ['node', 'python'].map(n => ({ providerProfileId: 'sfx-api-acceptance-' + n + '-only', declaredLanguages: [n] })) });
  checks.T4.observed.url = endpoint + '/sfx/v1/runs/' + checks.T4.runIds[0] + '/output';
  checks.T6.observed.worker = { deliveryBoundMs: 3600000, answerBoundMs: 3605000,
    languages: Object.fromEntries(limits.map(({ language, ...limit }) => [language, limit])) };
  checks.T8 = observed(names.map((_, i) => id(101+i)), Object.fromEntries(names.map((n,i) => [n, {
    runId: id(101+i), capabilityId: 'probe-hosted-execution-' + n, runStatus: 'COMPLETED', kernelLanguage: n,
    kernelArtifactDigest: pins[n], providerProfileId: 'sfx-api-acceptance-' + n + '-only', providerLanguage: n }])));
  checks.T9 = observed([id(105)], { runId: id(105), bridge: 'deployed', capabilityId: 'probe-hosted-execution-crossing',
    outcome: 'COMPLETED', kernelLanguage: 'node', crossedTo: 'python', bridgeKernelArtifactDigest: pins.python,
    nestedProviderProfileId: 'sfx-api-acceptance-python-only' });
  const verify = value => verifyReceipt(value, digest, receipt.invocation.attemptId, profile);
  assert.equal(verify(receipt), receipt);
  for (const change of [
    r => delete r.checks.T8.observed.java,
    r => r.checks.T8.observed.java.kernelArtifactDigest = pins.node,
    r => r.checks.T8.observed.java.runId = id(300),
    r => r.checks.T8.observed.java.providerLanguage = 'node',
    r => r.checks.T9.observed.bridgeKernelArtifactDigest = pins.java,
    r => r.checks.T4.observed.url = r.checks.T4.observed.url.replace(endpoint, 'https://other.example'),
    r => r.invocation.expectedProfileDigest = pins.node,
    r => r.checks.T6.observed.worker.languages.java.waitingRuns++
  ]) {
    const altered = structuredClone(receipt);
    change(altered);
    assert.throws(() => verify(altered));
  }
});
