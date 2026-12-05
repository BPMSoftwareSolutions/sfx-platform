import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import validators from './hosted-validators.cjs';
import { strictJson } from './strict-json.mjs';

export const hostedCapabilities = new Set(['accept-hosted-execution-profile', 'read-hosted-execution-acceptance']);
const sha = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
const route = '/sfx/v1/hosted-execution/acceptance';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const parse = bytes => strictJson(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
const gkeOrigin = 'https://api-staging.sidefx.io';
const gkeV5 = 'sha256:ac325e15e1d13dfdfc5e676f1b34c8172bcfbb86c6c46882f9226a0c91df1eb6';
export function validate(kind, value) {
  if (value?.contractId?.endsWith('.v2') && ['profile','receipt','readResult','proof'].includes(kind)) kind += 'V2';
  else if (['receipt','readResult','proof'].includes(kind) && (value.profileDigest ?? value.receipt?.profileDigest) === gkeV5) kind += 'Gke';
  if (!validators[kind](value)) throw new Error('HOSTED_PAYLOAD_INVALID');
  return value;
}

function verifyLanguages(receipt, profile) {
  const pins = Object.fromEntries(profile.runtime.languages.map(x => [x.language, 'sha256:' + x.kernel.artifactDigest]));
  const limits = Object.fromEntries(profile.executionPaths.worker.languages.map(({language, ...limit}) => [language, limit]));
  const { T6, T8, T9 } = receipt.checks;
  const { platformBoundMs, ...request } = profile.executionPaths.request;
  if (receipt.deployment.host !== profile.host.deployment || !isDeepStrictEqual(receipt.deployment.kernelArtifactDigests, pins) ||
      !isDeepStrictEqual(Object.keys(pins).sort(), Object.keys(limits).sort()) ||
      !isDeepStrictEqual([...profile.runtime.runs.preference].sort(), Object.keys(pins).sort()) ||
      (T6.status === 'PASSED' && (!isDeepStrictEqual(T6.observed.worker.languages, limits) || !isDeepStrictEqual(T6.observed.request, request)))) throw new Error('DEPLOYMENT_MISMATCH');
  if (T8.status === 'PASSED') {
    if (!isDeepStrictEqual(Object.keys(T8.observed).sort(), Object.keys(pins).sort()) ||
        !isDeepStrictEqual([...T8.runIds].sort(), Object.values(T8.observed).map(x => x.runId).sort()) ||
        Object.entries(pins).some(([name, pin]) => T8.observed[name].kernelArtifactDigest !== pin))
      throw new Error('LANGUAGE_EVIDENCE_MISMATCH');
  }
  if (T9.status === 'PASSED') {
    const x = T9.observed;
    if (x.bridge !== profile.providers.crossings.bridge || (x.bridge === 'deployed' &&
        (!isDeepStrictEqual(T9.runIds, [x.runId]) || x.bridgeKernelArtifactDigest !== pins[x.crossedTo])))
      throw new Error('CROSSING_EVIDENCE_MISMATCH');
  }
}

export function verifyReceipt(receipt, profileDigest, attemptId, profile) {
  validate('receipt', receipt);
  if (receipt.profileVersion === 6) {
    if (profile?.profileVersion !== 6 || receipt.invocation.expectedProfileDigest !== profileDigest) throw new Error('PROFILE_MISMATCH');
    verifyLanguages(receipt, profile);
  }
  const origin = profile?.host.endpoint ?? (profileDigest === gkeV5 ? gkeOrigin : 'https://sfx-api-test.azurewebsites.net');
  if (receipt.profileDigest !== profileDigest || receipt.invocation.attemptId !== attemptId ||
      receipt.invocation.requestExecutionId !== receipt.evaluator.executionId) throw new Error('RECEIPT_IDENTITY_MISMATCH');
  const ids = [];
  for (const check of Object.values(receipt.checks)) {
    if (check.runIds.includes(receipt.evaluator.executionId) || check.runIds.some(id => ids.includes(id)))
      throw new Error('PROBE_IDENTITY_MISMATCH');
    ids.push(...check.runIds);
  }
  const t4 = receipt.checks.T4, t7 = receipt.checks.T7;
  if (t4.kind === 'OBSERVED' && (t4.runIds.length !== 1 ||
      t4.observed.url !== origin + '/sfx/v1/runs/' + t4.runIds[0] + '/output'))
    throw new Error('PAYLOAD_RUN_MISMATCH');
  if (t7.kind === 'OBSERVED') {
    const runs = t7.observed.runs;
    if (!isDeepStrictEqual([...t7.runIds].sort(), runs.map(run => run.runId).sort())) throw new Error('HOLD_RUN_MISMATCH');
    const intervals = runs.map(run => [Date.parse(run.startedAt), Date.parse(run.endedAt)]).sort((a,b) => a[0]-b[0]);
    if (intervals.some(([start,end]) => !Number.isFinite(start) || !Number.isFinite(end) || end <= start)) throw new Error('INTERVAL_INVALID');
    const events = intervals.flatMap(([start,end]) => [[start,1], [end,-1]]).sort((a,b) => a[0]-b[0] || a[1]-b[1]);
    let active = 0, maximum = 0;
    for (const [,change] of events) { active += change; maximum = Math.max(maximum,active); }
    if (t7.observed.maxConcurrent !== maximum || t7.observed.admitted !== runs.length ||
        t7.observed.thirdStartedAfterAnEnd !== (intervals[2][0] >= Math.min(intervals[0][1], intervals[1][1])))
      throw new Error('CONCURRENCY_MISMATCH');
  }
  return receipt;
}

export function verifyReadback(record, digest, attemptId, profile) {
  if (profile?.host.endpoint === gkeOrigin && record.contractId === 'hosted-execution-acceptance-read-result.v1') digest = gkeV5;
  validate('readResult', record);
  if (record.attemptId !== attemptId || (record.profileDigest && record.profileDigest !== digest) ||
      (record.error && record.error.attemptId !== attemptId)) throw new Error('READBACK_IDENTITY_MISMATCH');
  if (record.status !== 'RECEIPT_AVAILABLE') return null;
  const bytes = Buffer.from(record.receiptBytesBase64, 'base64');
  if (bytes.toString('base64') !== record.receiptBytesBase64 || bytes.length !== record.receiptByteLength ||
      sha(bytes) !== record.receiptSha256 || !isDeepStrictEqual(parse(bytes), record.receipt)) throw new Error('READBACK_BYTES_MISMATCH');
  verifyReceipt(record.receipt, digest, attemptId, profile);
  if (record.requestExecutionId !== record.receipt.invocation.requestExecutionId) throw new Error('READBACK_EXECUTION_MISMATCH');
  return bytes;
}

export function invocationError(attemptId, stage, code, httpStatus = 0, requestExecutionId = null) {
  return validate('error', { contractId: 'hosted-execution-invocation-error.v1', attemptId,
    outcome: code === 'ACCEPTANCE_TRANSPORT_UNCERTAIN' ? 'UNKNOWN' : 'FAILED', stage, code, httpStatus,
    requestExecutionId, message: code === 'ACCEPTANCE_TRANSPORT_UNCERTAIN'
      ? 'The request may have executed. Read the retained attempt and investigate before an explicit new attempt.'
      : 'The hosted acceptance invocation could not complete: ' + code + '.', automaticRetry: false, receipt: null });
}

function clientIdentity() {
  const digest = createHash('sha256');
  for (const name of ['sfx-api.mjs', 'hosted-acceptance.mjs', 'hosted-validators.cjs', 'strict-json.mjs', 'run-response.mjs',
    'auth.mjs', 'session-store.mjs', 'session-store.ps1', 'credential.ps1']) {
    digest.update(name).update(fs.readFileSync(fileURLToPath(new URL('./' + name, import.meta.url))));
  }
  const version = digest.digest('hex');
  return { product: 'sfx-api', version: 'hosted-v6-' + version.slice(0,16), artifactDigest: 'sha256:' + version,
    surface: 'capability observe', capabilityId: 'accept-hosted-execution-profile', input: {}, authentication: 'existing-operator-session' };
}

export async function executeHosted(options, config, io, discover) {
  const reading = options.submission.subject === 'read-hosted-execution-acceptance';
  const attemptId = reading && uuid.test(options.submission.input?.attemptId) ? options.submission.input.attemptId : randomUUID();
  let stage = 'dispatch', code = 'ACCEPTANCE_REQUEST_INVALID', status = 0, executionId = null, sent = false;
  let directory, receiptBytes, receipt, digest, controller, timer;
  const save = (name, bytes) => fs.writeFileSync(path.join(directory, name), bytes, { mode: 0o600, flag: 'wx' });
  const emit = value => io.out(JSON.stringify(value) + '\n');
  const interrupt = () => controller?.abort();
  const startWait = () => {
    clearTimeout(timer); controller = new AbortController();
    timer = setTimeout(() => controller.abort(), Math.min(options.timeout, 230000));
  };
  const request = async (url, init = {}) => {
    const response = await fetch(url, { ...init, signal: controller.signal, redirect: 'error',
      headers: { authorization: 'Bearer ' + config.token, ...init.headers } });
    status = response.status;
    const raw = Buffer.from(await response.arrayBuffer());
    if (raw.length > 4 * 1024 * 1024) throw new Error('RESPONSE_TOO_LARGE');
    return { response, raw, value: parse(raw) };
  };
  process.once('SIGINT', interrupt);
  try {
    validate(reading ? 'readRequest' : 'request', options.submission.input);
    if (options.namespace || options['idempotency-key'] || options.trace || options.events) throw new Error('OPTIONS_UNSUPPORTED');
    stage = 'caller'; code = 'CALLER_REQUIRED';
    if (config.authentication !== 'user') throw new Error('USER_SESSION_REQUIRED');
    // A durable, non-secret attempt exists locally even if the response is lost.
    directory = path.join(config.traceDirectory, 'hosted-acceptance', attemptId + '-' + randomUUID());
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    save('attempt.json', JSON.stringify({ attemptId, capabilityId: options.submission.subject, endpoint: config.endpoint, recordedAt: new Date().toISOString() }) + '\n');
    io.err(`[sfx-api] Acceptance attempt ${attemptId}; evidence: ${directory}\n`);
    stage = 'discovery'; code = 'PROFILE_DISCOVERY_FAILED';
    const discovery = await discover(Math.min(options.timeout, 230000));
    save('discovery.json', JSON.stringify(discovery) + '\n');
    code = 'CLIENT_DISPATCH_UNSUPPORTED';
    if (discovery?.contractId !== 'hosted-execution-profile-reading.v1' || typeof discovery.profileText !== 'string') throw new Error('DISCOVERY_INVALID');
    digest = sha(Buffer.from(discovery.profileText, 'utf8'));
    code = 'PROFILE_IDENTITY_MISMATCH';
    if (digest !== discovery.profileDigest) throw new Error('PROFILE_HASH_MISMATCH');
    const profile = strictJson(discovery.profileText);
    if (profile.profileId !== discovery.profileId || profile.profileVersion !== discovery.profileVersion ||
        profile.host?.endpoint !== config.endpoint) throw new Error('PROFILE_ORIGIN_MISMATCH');
    code = 'CLIENT_DISPATCH_UNSUPPORTED'; validate('profile', profile);
    if (![5, 6].includes(profile.profileVersion) || profile.acceptance.invocation.dispatch.path !== route ||
        profile.acceptance.invocation.readback.path !== route + '/{attemptId}') throw new Error('DISPATCH_UNSUPPORTED');
    startWait(); stage = 'dispatch'; code = 'ACCEPTANCE_TRANSPORT_UNCERTAIN'; status = 0;
    save('dispatch.json', JSON.stringify({ attemptId, method: reading ? 'GET' : 'POST', profileDigest: digest,
      url: config.endpoint + route + (reading ? '/' + attemptId : ''), dispatchedAt: new Date().toISOString() }) + '\n');
    sent = true;
    const exchange = await request(config.endpoint + route + (reading ? '/' + attemptId : ''), reading ? {} : {
      method: 'POST', body: '{}', headers: { 'content-type': 'application/json',
        'X-SFX-Acceptance-Attempt-Id': attemptId, 'X-SFX-Hosted-Profile-Digest': digest } });
    stage = 'verification'; code = 'ACCEPTANCE_RECEIPT_INVALID';
    if (exchange.value.contractId === 'hosted-execution-invocation-error.v1') {
      validate('error', exchange.value);
      if (exchange.value.attemptId !== attemptId || exchange.value.httpStatus !== status) throw new Error('ERROR_IDENTITY_MISMATCH');
      save('error.json', exchange.raw); emit(exchange.value);
      return { attemptId, exitCode: exchange.value.outcome === 'UNKNOWN' ? 3 : 1 };
    }
    if (status !== 200) throw new Error('HTTP_STATUS_INVALID');
    if (reading) {
      verifyReadback(exchange.value, digest, attemptId, profile); save('readback.json', exchange.raw); emit(exchange.value);
      return { attemptId, exitCode: 0 };
    }
    // Keep the received bytes even when their schema or identities are invalid.
    // Only verified bytes may be emitted as a receipt or included in a proof.
    receiptBytes = exchange.raw; save('receipt.json', receiptBytes);
    receipt = verifyReceipt(exchange.value, digest, attemptId, profile);
    executionId = receipt.evaluator.executionId;
    // The returned receipt stays unchanged even when separate readback is unavailable.
    io.out(receiptBytes.toString('utf8') + (receiptBytes.at(-1) === 10 ? '' : '\n'));
    try {
      startWait(); const readback = await request(config.endpoint + route + '/' + attemptId);
      if (readback.response.status !== 200) throw new Error('READBACK_UNAVAILABLE');
      const retained = verifyReadback(readback.value, digest, attemptId, profile);
      if (!retained || !retained.equals(receiptBytes)) throw new Error('READBACK_DIFFERS');
      save('readback.json', readback.raw);
      const proof = validate('proof', { contractId: profile.profileVersion === 6 ? 'hosted-execution-delivery-proof.v2' : 'hosted-execution-delivery-proof.v1',
        status: receipt.status === 'ACCEPTED' ? 'FULFILLED' : 'UNFULFILLED', attemptId, observedAt: new Date().toISOString(),
        client: clientIdentity(), exchange: { method: 'POST', url: config.endpoint + route, httpStatus: 200,
          redirected: false, dispatch: 'declared-request-route', coordinatorWorkerSlots: 0, attemptId },
        receiptArtifact: { reference: config.endpoint + route + '/' + attemptId, sha256: sha(retained),
          byteLength: retained.length, readbackVerified: true }, receipt });
      save('delivery-proof.json', JSON.stringify(proof, null, 2) + '\n');
      io.err(`[sfx-api] ${proof.status}; verified delivery proof: ${path.join(directory, 'delivery-proof.json')}\n`);
    } catch {
      io.err(`[sfx-api] Receipt preserved; readback is unverified. Host fulfillment is incomplete. Read attempt ${attemptId}.\n`);
    }
    return { attemptId, exitCode: receipt.status === 'ACCEPTED' ? 0 : 2 };
  } catch {
    if (sent && stage === 'dispatch') code = 'ACCEPTANCE_TRANSPORT_UNCERTAIN';
    const failure = invocationError(attemptId, stage, code, status, executionId);
    if (directory) { try { save('error.json', JSON.stringify(failure) + '\n'); } catch { /* stdout still carries recovery identity */ } }
    emit(failure); return { attemptId, exitCode: failure.outcome === 'UNKNOWN' ? 3 : 1 };
  } finally { clearTimeout(timer); process.removeListener('SIGINT', interrupt); }
}
