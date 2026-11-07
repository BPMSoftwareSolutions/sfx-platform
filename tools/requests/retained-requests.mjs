// Generic local transport bookkeeping around the installed CLI. Input and output
// remain opaque; this module does not decide workflow completion or fulfillment.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { digest, fail } from '../slo/catalogue.mjs';

const bytesDigest = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const json = value => JSON.stringify(value, null, 2) + '\n';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, json(value), { flag: 'wx', mode: 0o600 });
const text = value => typeof value === 'string' && value.trim().length > 0;
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const runPattern = /^[A-Za-z0-9-]+$/;
function inputBytes(directory, request) {
  const input = fs.readFileSync(path.join(directory, request.inputFile));
  if (bytesDigest(input) !== request.inputDigest) fail('REQUEST_INPUT_CHANGED', request.id);
  JSON.parse(input.toString('utf8'));
  return input;
}

function endpoint(value) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    !(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) fail('REQUEST_ENDPOINT_INVALID');
  return url.origin;
}
function validateRequests(requests) {
  if (!Array.isArray(requests) || !requests.length) fail('REQUESTS_REQUIRED');
  const seen = new Set();
  for (const request of requests) {
    if (!request || !text(request.id) || !idPattern.test(request.id) || seen.has(request.id) || !text(request.capability) || request.capability.startsWith('-') ||
      request.namespace !== undefined && !text(request.namespace) || request.runId !== undefined && (!text(request.runId) || !runPattern.test(request.runId))) fail('REQUEST_INVALID');
    seen.add(request.id);
  }
}

export function prepareBatch(specification, directory) {
  if (specification?.schema !== 'sidefx.request-batch.v1' || !text(specification.principalId)) fail('REQUEST_SPECIFICATION_INVALID');
  const origin = endpoint(specification.endpoint);
  validateRequests(specification.requests);
  if (specification.requests.some(request => !Object.hasOwn(request, 'input'))) fail('REQUEST_INPUT_REQUIRED');
  // New store only. Publishing the immutable manifest last makes partial preparation unusable.
  fs.mkdirSync(directory, { mode: 0o700 });
  fs.mkdirSync(path.join(directory, 'inputs')); fs.mkdirSync(path.join(directory, 'attempts'));
  const requests = specification.requests.map(request => {
    const input = Buffer.from(JSON.stringify(request.input));
    const inputFile = `inputs/${request.id}.json`;
    fs.writeFileSync(path.join(directory, inputFile), input, { flag: 'wx', mode: 0o600 });
    const body = { id: request.id, capability: request.capability, ...(request.namespace !== undefined ? { namespace: request.namespace } : {}),
      ...(request.runId !== undefined ? { runId: request.runId } : {}),
      endpoint: origin, principalId: specification.principalId, inputFile, inputDigest: bytesDigest(input) };
    return { ...body, requestDigest: digest(body), idempotencyKey: randomUUID() };
  });
  const body = { schema: 'sidefx.retained-request-batch.v1', createdAt: new Date().toISOString(), requests };
  const manifest = { ...body, manifestDigest: digest(body) };
  write(path.join(directory, 'manifest.json'), manifest);
  return manifest;
}

export function readBatch(directory) {
  const manifest = read(path.join(directory, 'manifest.json'));
  const { manifestDigest, ...body } = manifest;
  if (manifest.schema !== 'sidefx.retained-request-batch.v1' || manifestDigest !== digest(body)) fail('REQUEST_MANIFEST_CHANGED');
  validateRequests(manifest.requests);
  for (const request of manifest.requests) {
    const { requestDigest, idempotencyKey, ...bound } = request;
    if (requestDigest !== digest(bound) || !text(idempotencyKey) || !text(request.principalId) || endpoint(request.endpoint) !== request.endpoint ||
      request.inputFile !== `inputs/${request.id}.json`) fail('REQUEST_BINDING_INVALID');
    inputBytes(directory, request);
  }
  return manifest;
}

export function cliCommand(cli) {
  if (!cli && process.platform === 'win32') {
    cli = (process.env.PATH ?? '').split(path.delimiter).map(directory => path.join(directory, 'sfx-api.ps1')).find(file => fs.existsSync(file));
    if (!cli) fail('INSTALLED_CLI_NOT_FOUND', 'sfx-api.ps1');
  }
  cli ??= 'sfx-api';
  if (/\.mjs$/i.test(cli)) return { command: process.execPath, prefix: [path.resolve(cli)] };
  if (/\.ps1$/i.test(cli) && process.platform === 'win32') return { command: 'powershell.exe', prefix: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.resolve(cli)] };
  if (/\.(cmd|bat|ps1)$/i.test(cli)) fail('CLI_LAUNCHER_UNSUPPORTED', 'Use the installed .ps1 launcher on Windows or the installed .mjs entry.');
  return { command: cli, prefix: [] };
}

export function invokeCli(args, { cli, input = '', timeout = 630, onStdout = () => {}, onStderr = () => {} } = {}) {
  const { command, prefix } = cliCommand(cli);
  // The installed CLI reads stdin synchronously. Node-created pipes can be
  // nonblocking on Unix and return EAGAIN for large inputs. A private regular
  // file preserves exact stdin bytes without shell redirection or argv limits.
  let inputDirectory, inputFile, inputFd;
  const releaseInput = () => {
    if (inputFd !== undefined) { fs.closeSync(inputFd); inputFd = undefined; }
    if (inputFile && fs.existsSync(inputFile)) fs.unlinkSync(inputFile);
    if (inputDirectory) fs.rmdirSync(inputDirectory);
  };
  try {
    inputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-request-stdin-'));
    inputFile = path.join(inputDirectory, 'stdin');
    fs.writeFileSync(inputFile, input, { flag: 'wx', mode: 0o600 });
    inputFd = fs.openSync(inputFile, 'r');
  } catch (error) { releaseInput(); throw error; }
  return new Promise(resolve => {
    const env = { ...process.env }; delete env.SFX_API_ARGV_B64;
    let child;
    try { child = spawn(command, [...prefix, ...args], { shell: false, windowsHide: true, stdio: [inputFd, 'pipe', 'pipe'], env }); }
    catch (error) { releaseInput(); resolve({ code: null, signal: null, error: error.message }); return; }
    let error;
    const stop = () => { error = 'CLIENT_INTERRUPTED'; child.kill(); };
    const timer = setTimeout(() => { error = 'CLIENT_PROCESS_TIMEOUT'; child.kill(); }, (timeout + 15) * 1000);
    process.once('SIGINT', stop);
    const stream = (channel, callback) => child[channel].on('data', bytes => {
      try { callback(bytes); } catch (failure) { error = failure.message; child.kill(); }
    });
    stream('stdout', onStdout); stream('stderr', onStderr);
    child.on('error', failure => { error = failure.message; });
    child.on('close', (code, signal) => {
      clearTimeout(timer); process.removeListener('SIGINT', stop);
      try { releaseInput(); } catch (failure) { error ??= failure.message; }
      resolve({ code, signal, error: error ?? null });
    });
  });
}

function history(directory, request) {
  const root = path.join(directory, 'attempts', request.id);
  if (!fs.existsSync(root)) return { runId: request.runId ?? null, attempted: false };
  const ids = new Set(request.runId ? [request.runId] : []); let attempted = false;
  for (const name of fs.readdirSync(root)) {
    const folder = path.join(root, name), start = read(path.join(folder, 'started.json'));
    if (start.requestDigest !== request.requestDigest || start.idempotencyKey !== request.idempotencyKey) fail('REQUEST_HISTORY_MISMATCH');
    attempted = true;
    const file = path.join(folder, 'admission.json');
    if (fs.existsSync(file)) {
      const admission = read(file);
      if (admission.requestDigest !== request.requestDigest || !text(admission.runId) || !runPattern.test(admission.runId)) fail('REQUEST_HISTORY_MISMATCH');
      ids.add(admission.runId);
    }
  }
  if (ids.size > 1) fail('REQUEST_RUN_ID_CONFLICT');
  return { runId: [...ids][0] ?? null, attempted };
}

export async function runBatch(directory, { cli, timeout = 630, replayUncertain = false, invoke = invokeCli } = {}) {
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 86400) fail('REQUEST_TIMEOUT_INVALID');
  const lock = path.join(directory, 'runner.lock');
  try { write(lock, { pid: process.pid, host: os.hostname(), createdAt: new Date().toISOString() }); }
  catch (error) { if (error.code === 'EEXIST') fail('REQUEST_STORE_LOCKED'); throw error; }
  try {
    const manifest = readBatch(directory), results = [];
    const inputs = manifest.requests.map(request => inputBytes(directory, request));
    // Validate the whole batch before any admission, including uncertain histories.
    const prior = manifest.requests.map(request => history(directory, request));
    if (!replayUncertain && prior.some(item => item.attempted && !item.runId)) fail('REQUEST_ADMISSION_UNCERTAIN', 'Inspect retained evidence; --replay-uncertain reuses the same key without promising cross-host deduplication.');
    for (const [index, request] of manifest.requests.entries()) {
      let identityText = '';
      const identity = await invoke(['whoami', '--endpoint', request.endpoint, '--json'], { cli, timeout,
        onStdout: bytes => { identityText += bytes.toString('utf8'); if (Buffer.byteLength(identityText) > 1024 * 1024) fail('IDENTITY_RESPONSE_TOO_LARGE'); } });
      let account; try { account = JSON.parse(identityText); } catch { fail('REQUEST_IDENTITY_UNAVAILABLE'); }
      if (identity.code !== 0 || identity.error || account.disposition !== 'AUTHENTICATED' || account.endpoint !== request.endpoint || account.principalId !== request.principalId) fail('REQUEST_IDENTITY_MISMATCH');
      const folder = path.join(directory, 'attempts', request.id, randomUUID());
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      let runId = prior[index].runId;
      const operation = runId ? 'read-run' : 'submit';
      write(path.join(folder, 'started.json'), { schema: 'sidefx.request-attempt.v1', requestDigest: request.requestDigest,
        idempotencyKey: request.idempotencyKey, operation, runId, startedAt: new Date().toISOString(), principalId: account.principalId });
      const retainRun = value => {
        if (runId && value !== runId) fail('REQUEST_RUN_ID_CONFLICT');
        runId = value;
        const file = path.join(folder, 'admission.json');
        if (!fs.existsSync(file)) write(file, { requestDigest: request.requestDigest, runId });
      };
      if (runId) retainRun(runId);
      const stdout = fs.openSync(path.join(folder, 'stdout.json'), 'wx', 0o600), stderr = fs.openSync(path.join(folder, 'stderr.txt'), 'wx', 0o600);
      const args = operation === 'read-run' ? ['run', runId] : ['capability', 'observe', request.capability,
        ...(request.namespace === undefined ? [] : ['--namespace', request.namespace]), '--input=-', '--input-type', 'json', '--idempotency-key', request.idempotencyKey];
      args.push('--endpoint', request.endpoint, '--auth', 'user', '--timeout', String(timeout), '--json', '--events');
      let execution, tail = '';
      try {
        execution = await invoke(args, { cli, timeout, input: operation === 'submit' ? inputs[index] : '',
          onStdout: bytes => fs.writeSync(stdout, bytes),
          onStderr: bytes => {
            fs.writeSync(stderr, bytes); tail += bytes.toString('utf8');
            for (const match of tail.matchAll(/(?:^|\n)\[sfx-api\] Run ([A-Za-z0-9-]+)[;\r\n]/g)) retainRun(match[1]);
            tail = tail.slice(-4096);
          } });
      } catch (error) { execution = { code: null, signal: null, error: error.message }; }
      finally { fs.closeSync(stdout); fs.closeSync(stderr); }
      const result = { schema: 'sidefx.request-attempt-result.v1', requestDigest: request.requestDigest, operation, runId,
        clientExitCode: execution.code, signal: execution.signal ?? null, clientError: execution.error ?? null, finishedAt: new Date().toISOString() };
      write(path.join(folder, 'result.json'), result);
      results.push({ id: request.id, attempt: path.relative(directory, folder), ...result });
    }
    return { schema: 'sidefx.request-batch-result.v1', manifestDigest: manifest.manifestDigest, results };
  } finally { fs.unlinkSync(lock); }
}
