import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run as runVerification, operationName } from '../../tools/live-circuit/verification-support.mjs';
export { operationName, classified, readFailure, DEPENDENCY_READ_CODES, pool } from '../../tools/live-circuit/verification-support.mjs';
export const root = fileURLToPath(new URL('../../', import.meta.url));
import { acceptanceFixture } from '../../tools/live-circuit/acceptance.mjs';
export const config = { ...JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url))), ...acceptanceFixture };
export const azure = JSON.parse(fs.readFileSync(path.join(root, 'infra/azure.json')));
export const slotUrl = `https://management.azure.com/subscriptions/${azure.subscriptionId}/resourceGroups/${azure.resourceGroup}/providers/Microsoft.Web/sites/${azure.appName}/slots/${azure.stagingSlot}`;
export const evidence = path.resolve(process.env.SFX_RELEASE_EVIDENCE || path.join(root, 'artifacts/staging'));
export function write(name, data) { fs.mkdirSync(evidence, { recursive: true }); fs.writeFileSync(path.join(evidence, name), JSON.stringify(data, null, 2) + '\n'); }
export function read(name) { return JSON.parse(fs.readFileSync(path.join(evidence, name))); }
export const run = (command, args, options = {}) => runVerification(command, args, { write, ...options });
export async function az(args, { showWarnings = false, ...options } = {}) {
  const windows = process.platform === 'win32';
  const executable = windows ? (process.env.SFX_AZURE_CLI_PYTHON || 'C:/Program Files/Microsoft SDKs/Azure/CLI2/python.exe') : 'az';
  // Azure CLI exits 3 when the resource a show command names does not exist.
  const result = await run(executable, [...(windows ? ['-IBm', 'azure.cli'] : []), ...args,
    ...(showWarnings ? [] : ['--only-show-errors']), '--output', 'json'],
  { operation: operationName('az', args), exitMeanings: { 3: 'not found' }, ...options,
    env: { ...options.env, ...(showWarnings ? { AZURE_CORE_ONLY_SHOW_ERRORS: 'false' } : {}) } });
  if (!result.trim()) return null;
  try { return JSON.parse(result); } catch { return result.trim(); } // ACR login/build can return plain status text.
}
export const rest = (method, suffix, body) => az(['rest', '--method', method, '--url', `${slotUrl}${suffix}?api-version=${azure.appServiceApiVersion}`, ...(body ? ['--body', JSON.stringify(body)] : [])],
  { operation: `az rest ${method} ${azure.stagingSlot}${suffix}` });
export async function token() {
  const settings = await rest('post', '/config/appsettings/list');
  const value = settings.properties.SDA_API_TOKEN;
  if (!value || value.startsWith('@Microsoft.KeyVault')) throw new Error('DIRECT_MACHINE_TOKEN_REQUIRED');
  return value;
}
export async function privateFixture() {
  const value = await az(['keyvault', 'secret', 'show', '--vault-name', config.keyVault, '--name', config.acceptanceSecret]);
  const fixture = JSON.parse(value.value);
  if (fixture.endpoint !== config.origin || !fixture.identifier?.startsWith('staging-release-') || !fixture.password) throw new Error('ACCEPTANCE_FIXTURE_INVALID');
  return { ...fixture, sessionLifetimeSeconds: config.sessionLifetimeSeconds };
}
export async function logAccess() {
  const resource = await rest('get', '');
  const host = resource.properties.enabledHostNames.find(value => value.includes('.scm.'));
  if (!host?.endsWith('.azurewebsites.net')) throw new Error('DECLARED_SCM_HOST_REQUIRED');
  const credentials = (await rest('post', '/config/publishingcredentials/list')).properties;
  return { url: 'https://' + host + '/api/logstream', authorization: 'Basic ' + Buffer.from(credentials.publishingUserName + ':' + credentials.publishingPassword).toString('base64') };
}
export async function json(url, init = {}) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000), ...init });
  if (!response.ok) {
    let code;
    try { const body = await response.json(); code = typeof body.error === 'string' ? body.error : body.error?.code; } catch {}
    throw new Error(`HTTP_${response.status}: ${new URL(url).pathname}${/^[A-Z0-9_]+$/.test(code || '') ? ' (' + code + ')' : ''}`);
  }
  return response.json();
}
export async function sleep(ms) { await new Promise(resolve => setTimeout(resolve, ms)); }
// Gate ledger: one record per gate in gates/<id>.json with its duration and
// result. Classification is reported only from explicit evidence; anything
// else is 'unclassified', never guessed.
export async function gate(id, work) {
  const startedAt = new Date(), record = result => {
    fs.mkdirSync(path.join(evidence, 'gates'), { recursive: true });
    fs.writeFileSync(path.join(evidence, 'gates', id + '.json'), JSON.stringify({ id, startedAt: startedAt.toISOString(),
      durationMilliseconds: Date.now() - startedAt.getTime(), ...result }, null, 2) + '\n');
  };
  try { const value = await work(); record({ result: 'passed' }); return value; }
  catch (error) {
    // An assertion may concern build inputs or the harness as well as product
    // behavior. Only the owning check can establish that cause.
    const classification = error.classification ?? 'unclassified';
    record({ result: 'failed', classification, boundary: error.boundary, message: String(error.message).slice(0, 2000) });
    throw error;
  }
}
