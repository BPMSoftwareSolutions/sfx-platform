import { kernelTargets, kernelPorts, targetRoute } from '../estate/demo/circuit/kernel-targets.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { startOtelCollector } from './otel-supervisor.mjs';
import { startGrafanaLive } from './grafana-live.mjs';

const release = JSON.parse(fs.readFileSync('/opt/sfx/release.json', 'utf8'));
for (const target of kernelTargets) if (!release.sda?.kernels?.[target]) throw new Error('HOST_TARGET_NOT_CONFIGURED: ' + target);
const endpoints = Object.fromEntries(kernelTargets.map(target => [target, 'http://127.0.0.1:' + kernelPorts[target]]));
const bootId = randomUUID();
const unlock = process.env.SFX_VAULT_UNLOCK;
const token = process.env.SDA_API_TOKEN;
const retrievalConnection = process.env.PROCEDURE_EXTRACT_CONNECTION_STRING;
const identityConnection = process.env.SFX_IDENTITY_CONNECTION_STRING;
const identityServiceKey = process.env.SFX_IDENTITY_SERVICE_KEY;
const evidenceServiceKey = process.env.SFX_EVIDENCE_SERVICE_KEY;
const evidenceCallers = process.env.SFX_EVIDENCE_CALLERS;
const telemetryConnection = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;
const grafanaToken = process.env.SFX_GRAFANA_LIVE_TOKEN;
delete process.env.SFX_GRAFANA_LIVE_TOKEN;
const grafanaLive = await startGrafanaLive({ origin: 'https://sidefx-grafana-878efc24.azurewebsites.net', token: grafanaToken })
  .catch(() => { console.error('GRAFANA_LIVE_UNAVAILABLE'); return null; });
if (telemetryConnection?.startsWith('@Microsoft.KeyVault(')) console.error('OTEL_BACKEND_REFERENCE_UNRESOLVED');
delete process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;
// Only the observer sends OTLP. Child kernels never inherit exporter settings.
for (const name of Object.keys(process.env)) if (name.startsWith('OTEL_')) delete process.env[name];
const stopTelemetry = startOtelCollector(telemetryConnection?.startsWith('@Microsoft.KeyVault(') ? undefined : telemetryConnection);
delete process.env.PROCEDURE_EXTRACT_CONNECTION_STRING;
delete process.env.SFX_IDENTITY_CONNECTION_STRING;
delete process.env.SFX_IDENTITY_SERVICE_KEY;
delete process.env.SFX_EVIDENCE_SERVICE_KEY;
delete process.env.SFX_EVIDENCE_CALLERS;
if (!unlock || unlock.startsWith('@Microsoft.KeyVault(') || !token) throw new Error('VAULT_OR_API_AUTH_NOT_CONFIGURED');
delete process.env.SFX_VAULT_UNLOCK;
const data = path.join(process.env.HOME, '.local/share');
fs.mkdirSync(data, { recursive: true, mode: 0o700 });
if (!fs.existsSync(path.join(data, 'sfx/vault/vault.json'))) {
  // This bundle contains ciphertext and key references only. The unlock secret
  // is supplied independently by the staging identity's Key Vault reference.
  const restored = spawnSync('tar', ['-xzf', '/opt/sfx/vault-bootstrap.tar.gz', '-C', data]);
  if (restored.status !== 0) throw new Error('VAULT_BOOTSTRAP_FAILED');
}
const bus = spawnSync('dbus-daemon', ['--session', '--fork', '--print-address=1'], { encoding: 'utf8' });
if (bus.status !== 0) throw new Error('SECRET_SERVICE_BUS_FAILED');
process.env.DBUS_SESSION_BUS_ADDRESS = bus.stdout.trim();
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  // Let the observer flush its bounded final batch before closing the collector.
  setTimeout(() => { stopTelemetry(); void grafanaLive?.close(); }, 2500);
  setTimeout(() => process.exit(code), 4000).unref();
}
function launch(command, args, cwd, additions = {}, omit = []) {
  const environment = { ...process.env, ...additions };
  for (const name of omit) delete environment[name];
  const child = spawn(command, args, { cwd, env: environment, stdio: 'inherit' });
  children.push(child);
  child.on('error', () => stop(1));
  child.on('exit', code => { if (!stopping) stop(code || 1); });
  return child;
}
// Unix sockets belong on the container's local filesystem. App Service's
// persistent /home mount holds ciphertext, but cannot host the control socket.
const control = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-keyring-'));
process.env.XDG_RUNTIME_DIR = control;
const keyring = spawn('gnome-keyring-daemon', ['--foreground', '--unlock', '--components=secrets', '--control-directory=' + control],
  { env: process.env, stdio: ['pipe', 'inherit', 'inherit'] });
children.push(keyring);
keyring.on('error', () => stop(1));
keyring.on('exit', () => { if (!stopping) stop(1); });
keyring.stdin.end(unlock);
const keyReference = createHash('sha256').update(path.join(data, 'sfx/vault').toLowerCase()).digest('hex').slice(0, 32);
let vaultReady = false;
for (let attempt = 0; attempt < 10 && !vaultReady; attempt++) {
  await new Promise(resolve => setTimeout(resolve, 200));
  const probe = spawnSync('secret-tool', ['lookup', 'service', 'sfx-credential-vault', 'key', keyReference],
    { encoding: 'utf8', timeout: 3000 });
  vaultReady = probe.status === 0 && probe.stdout.trim().length > 0;
}
if (!vaultReady) { stop(1); throw new Error('VAULT_MASTER_KEY_UNAVAILABLE'); }
if (!retrievalConnection || retrievalConnection.startsWith('@Microsoft.KeyVault(')) throw new Error('RETRIEVAL_CONNECTION_NOT_CONFIGURED');
const retrievalPolicy = JSON.parse(fs.readFileSync('/opt/sfx/host/retrieval-policy.json', 'utf8'));
launch('/opt/sfx/procedure-extract/procedure-extract', ['--serve', '--url', 'http://127.0.0.1:8791'], '/opt/sfx/procedure-extract', {
  'sidefx-connection-string': retrievalConnection,
  PROCEDURE_EXTRACT_ALLOWED_PROCEDURES: retrievalPolicy.allowedProcedures.join(',')
}, ['SDA_API_TOKEN', 'IDENTITY_HEADER', 'MSI_SECRET']);
launch(process.execPath, ['demo/dispatch-pair/observe-server.mjs'], '/opt/sfx/estate',
  { SDA_API_ENDPOINT: endpoints.csharp, SDA_API_TARGETS: JSON.stringify(endpoints), PROCEDURE_EXTRACT_ENDPOINT: 'http://127.0.0.1:8791',
    SFX_ESTATE_CAPTURE_DIR: path.join(data, 'sfx/estate-capture'),
    SFX_RUN_DELIVERY_DIR: path.join(data, 'sfx/run-delivery'),
    SFX_KERNEL_DELIVERIES: JSON.stringify({ release: release.id, kernels: release.sda.kernels }),
    ...(telemetryConnection && !telemetryConnection.startsWith('@Microsoft.KeyVault(') ? {
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
      OTEL_SERVICE_NAME: 'sidefx-staging', SFX_DEPLOYMENT_ENVIRONMENT: 'staging', SFX_RELEASE_ID: release.id
    } : {}),
    // Browser sign-in and the Observe session gate call the identity host on loopback.
    SFX_IDENTITY_ENDPOINT: 'http://127.0.0.1:8793',
    // Run evidence goes through the declared evidence capabilities on the SDA API,
    // under the writer identity the staging evidence store already holds.
    SFX_EVIDENCE_WRITER_ID: 'staging-circuit-capture-v1' }, ['IDENTITY_HEADER', 'MSI_SECRET']);
async function waitFor(url, headers = {}, expected = 200) {
  for (let i = 0; i < 60; i++) {
    try { const response = await fetch(url, { headers, signal: AbortSignal.timeout(1000) }); if (response.status === expected) return; } catch {}
    if (stopping) throw new Error('SERVICE_START_FAILED');
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('SERVICE_START_TIMEOUT');
}
await waitFor('http://127.0.0.1:8787/health');
await waitFor('http://127.0.0.1:8791/health');
if (!identityConnection || identityConnection.startsWith('@Microsoft.KeyVault(') || !/^[a-fA-F0-9]{64}$/.test(identityServiceKey || ''))
  throw new Error('IDENTITY_SERVICE_NOT_CONFIGURED');
const identityPolicy = JSON.parse(fs.readFileSync('/opt/sfx/host/identity-policy.json', 'utf8'));
launch('/opt/sfx/identity/sfx-identity-host', [], '/opt/sfx/identity', {
  ASPNETCORE_URLS: 'http://127.0.0.1:8793', SDA_ESTATE_DIR: '/opt/sfx/estate',
  SFX_IDENTITY_CAPABILITY: identityPolicy.capability,
  SFX_IDENTITY_INPUT_CONTRACT: identityPolicy.inputContract,
  SFX_IDENTITY_OUTCOME_CONTRACT: identityPolicy.outcomeContract,
  SFX_ENROLLMENT_CAPABILITY: identityPolicy.enrollment.capability,
  SFX_ENROLLMENT_INPUT_CONTRACT: identityPolicy.enrollment.inputContract,
  SFX_ENROLLMENT_OUTCOME_CONTRACT: identityPolicy.enrollment.outcomeContract,
  SFX_IDENTITY_ENROLLMENT_TOKEN: token,
  SFX_IDENTITY_REALM: identityPolicy.realm,
  SFX_IDENTITY_PROVIDER_ORIGIN: identityPolicy.providerOrigin,
  SFX_OBSERVER_ENDPOINT: 'http://127.0.0.1:8787/events', SFX_IDENTITY_LOCAL_GATEWAY: '1',
  SFX_IDENTITY_CONNECTION_STRING: identityConnection, SFX_IDENTITY_SERVICE_KEY: identityServiceKey,
  ...(evidenceCallers ? { SFX_EVIDENCE_CALLERS: evidenceCallers } : {})
}, ['SDA_API_TOKEN', 'IDENTITY_HEADER', 'MSI_SECRET']);
await waitFor('http://127.0.0.1:8793/health');
// The frontdoor hosts the declared API at /sfx/v1. It reads its operations and
// admission from estate rows and keeps the machine credential from its kernels.
launch(process.execPath, ['/opt/sfx/host/frontdoor.mjs'], '/opt/sfx', {
  SDA_ESTATE_DIR: '/opt/sfx/estate', SFX_FRONTDOOR_PORT: '8796', SFX_IDENTITY_ENDPOINT: 'http://127.0.0.1:8793',
  SFX_EVIDENCE_WRITER_ID: 'staging-circuit-capture-v1',
  ...(evidenceServiceKey ? { SFX_EVIDENCE_SERVICE_KEY: evidenceServiceKey } : {}),
  // Declared reads report to the same collector as the circuit host's readers.
  ...(telemetryConnection && !telemetryConnection.startsWith('@Microsoft.KeyVault(') ? {
    OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
    OTEL_SERVICE_NAME: 'sidefx-staging', SFX_DEPLOYMENT_ENVIRONMENT: 'staging', SFX_RELEASE_ID: release.id
  } : {})
}, ['IDENTITY_HEADER', 'MSI_SECRET']);
for (const target of kernelTargets) {
launch(process.execPath, ['/opt/sfx/host/api.mjs'], '/opt/sfx', {
  SDA_ESTATE_DIR: '/opt/sfx/estate', SDA_API_HOST: '127.0.0.1', SDA_API_PORT: String(kernelPorts[target]), SDA_DELIVERY_TARGET: target,
  SDA_API_AUTHORITY: '/opt/sfx/api/interfaces/sda-api/sda-api-v1.authority.json', SDA_RUN_EVENT_RETENTION: '20000',
  // Azure Key Vault supplies the private provider credential to the execution
  // host. Declared bindings reference its name; clients never receive its value.
  ...(evidenceServiceKey ? { SFX_EVIDENCE_SERVICE_KEY: evidenceServiceKey } : {}),
  // Evidence completion carries JSON-text graphs and output. Match the retained
  // material transport bound instead of SDA's 1 MiB default request envelope.
  SDA_REQUEST_BYTE_CAP: '16777216', SDA_OUTPUT_BYTE_CAP: '16777216'
});
await waitFor(endpoints[target] + '/v1/runs/ready', { authorization: `Bearer ${token}` }, 404);
}
// No website process: the platform home page is served by the circuit host
// (revamp P2). Paths the retired Next.js website used now answer 404.
const notFound = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>Not found · SFX Live Circuit Platform</title><body style="margin:0;padding:48px 24px;background:#06111F;color:#F4F7FB;font:16px Arial,sans-serif">'
  + '<h1 style="font-size:28px">Not found</h1><p><a style="color:#72D7EE" href="/">Go to the Live Circuit Platform home</a></p></body></html>';

http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/readyz' || url.pathname === '/healthz') {
    response.writeHead(stopping ? 503 : 200, { 'content-type': 'application/json', 'x-sidefx-release': release.id, 'cache-control': 'no-store' });
    response.end(JSON.stringify({ ready: !stopping, release: release.id, bootId, kernelDigest: release.kernelDigest, kernelLanguage: release.kernelLanguage ?? null, kernels: release.sda.kernels })); return;
  }
  // Deployment verification reads identity and ciphertext fingerprint only.
  // This is never a public vault read or a credential export.
  if (url.pathname === '/internal/deployment') {
    const supplied = createHash('sha256').update(request.headers.authorization || '').digest();
    const expected = createHash('sha256').update(`Bearer ${token}`).digest();
    if (!timingSafeEqual(supplied, expected)) { response.writeHead(401); response.end(); return; }
    if (request.method !== 'GET') { response.writeHead(405); response.end(); return; }
    const ciphertext = fs.readFileSync(path.join(data, 'sfx/vault/vault.json'));
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    response.end(JSON.stringify({ bootId, release, vault: { bytes: ciphertext.length,
      sha256: createHash('sha256').update(ciphertext).digest('hex') } })); return;
  }
  let route;
  try { route = targetRoute(url.pathname); }
  catch { response.writeHead(503, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: 'HOST_TARGET_NOT_CONFIGURED' })); return; }
  url.pathname = route.pathname;
  const api = url.pathname.startsWith('/v1/');
  const runApi = url.pathname === '/v1/runs' || url.pathname.startsWith('/v1/runs/');
  const suppliedBearer = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization || '')?.[1] || '';
  const machine = timingSafeEqual(createHash('sha256').update(suppliedBearer).digest(),
    createHash('sha256').update(token).digest());
  const hostedRun = runApi;
  const frontdoor = url.pathname === '/sfx/v1' || url.pathname.startsWith('/sfx/v1/');
  const identity = url.pathname.startsWith('/auth/') || url.pathname.startsWith('/evidence/v1/flights/');
  if (identity && !identityPolicy.routes.some(route => route.method === request.method && route.path === url.pathname)) {
    response.writeHead(404, { 'cache-control': 'no-store' }); response.end(); return;
  }
  const retrieval = url.pathname.startsWith('/procedure-extract/');
  if (retrieval) {
    const supplied = createHash('sha256').update(request.headers.authorization || '').digest();
    const expected = createHash('sha256').update(`Bearer ${token}`).digest();
    if (!timingSafeEqual(supplied, expected)) {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'UNAUTHORIZED' })); return;
    }
    if (request.method !== 'POST' || !['/procedure-extract/json', '/procedure-extract/excel'].includes(url.pathname)) {
      response.writeHead(404); response.end(); return;
    }
  }
  const circuit = url.pathname === '/circuit' || url.pathname.startsWith('/circuit/') || url.pathname.startsWith('/api/circuit/') || url.pathname === '/events';
  const operator = url.pathname === '/operator' || url.pathname === '/operator/enrollment' || url.pathname.startsWith('/api/operator/');
  // Both consumer authentication modes use platform dispatch and delivery custody.
  // The observer validates the caller before reading declarations or admitting a run.
  // Other SDA API routes remain target-specific.
  // Circuit POSTs are Observe and the browser session (sign-in, sign-out); the
  // observer applies the same-origin JSON and session checks to each.
  const circuitPost = request.method === 'POST' &&
    ['/api/circuit/v1/runs', '/api/circuit/v1/session', '/api/circuit/v1/session/logout'].includes(url.pathname);
  if (circuit && request.method !== 'GET' && !circuitPost) { response.writeHead(405); response.end(); return; }
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (url.pathname === '/robots.txt' && read) {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
    response.end(process.env.SIDEFX_INDEXING === 'disabled' ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nDisallow:\n'); return;
  }
  // "/" is the platform home page and /favicon.ico its emblem, both served by the circuit host.
  const home = url.pathname === '/' && read, icon = url.pathname === '/favicon.ico' && read;
  const access = url.pathname === '/get-started' && read;
  const downloads = url.pathname === '/download' || url.pathname.startsWith('/download/') ||
    url.pathname === '/releases/desktop' || url.pathname.startsWith('/releases/desktop/') || url.pathname === '/api/desktop/releases';
  if (downloads && !read) { response.writeHead(405, { allow: 'GET, HEAD' }); response.end(); return; }
  const port = frontdoor ? 8796 : identity ? 8793 : retrieval ? 8791 : hostedRun ? 8787 : api ? kernelPorts[route.target] : (circuit || home || icon || downloads || access || operator) ? 8787 : 0;
  if (!port) {
    response.writeHead(404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
    response.end(request.method === 'HEAD' ? undefined : notFound); return;
  }
  const upstreamPath = retrieval ? url.pathname.slice('/procedure-extract'.length)
    : home ? '/circuit/home' + url.search : icon ? '/circuit/assets/sfx-emblem.png' : api && !hostedRun ? url.pathname + url.search : request.url;
  const upstream = http.request({ hostname: '127.0.0.1', port,
    path: upstreamPath, method: request.method, headers: { ...request.headers, host: 'localhost', 'x-forwarded-host': request.headers.host } }, incoming => {
    response.writeHead(incoming.statusCode, { ...incoming.headers, 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' });
    incoming.pipe(response);
  });
  upstream.on('error', () => { if (!response.headersSent) response.writeHead(502); response.end(); });
  response.on('close', () => upstream.destroy());
  request.pipe(upstream);
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('STAGING_GATEWAY_READY', release.id));
process.on('SIGTERM', () => stop());
process.on('SIGINT', () => stop());
