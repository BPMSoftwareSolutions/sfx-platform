// One-time Azure staging setup. Image and app settings change only through the
// release transaction. No local collector, production slot or Grafana purchase.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { az, azure, config, slotUrl, rest, write } from './common.mjs';
const selection = JSON.parse(fs.readFileSync(new URL('./observability.json', import.meta.url)));
const group = `/subscriptions/${azure.subscriptionId}/resourceGroups/${azure.resourceGroup}`;
const workspaceId = group + '/providers/Microsoft.OperationalInsights/workspaces/' + selection.workspace;
const componentId = group + '/providers/Microsoft.Insights/components/' + selection.applicationInsights;
const credential = await az(['account', 'get-access-token', '--resource', 'https://management.azure.com/']);
async function arm(method, id, api, body) {
  const response = await fetch(`https://management.azure.com${id}?api-version=${api}`, {
    method, redirect: 'error', signal: AbortSignal.timeout(90000), headers: { authorization: 'Bearer ' + credential.accessToken, 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  if (method === 'GET' && response.status === 404) return null;
  assert(response.ok, `OBSERVABILITY_ARM_${method}_${response.status}`); return response.json();
}
const tags = { project: 'sidefx', environment: 'staging', managedBy: 'sfx-platform-observability' };
async function create(id, api, body) {
  const old = await arm('GET', id, api);
  if (old) { assert.equal(old.tags?.managedBy, tags.managedBy, 'Preserve independently owned resource'); return old; }
  return arm('PUT', id, api, { location: azure.location, tags, ...body });
}
await create(workspaceId, '2023-09-01', { properties: { sku: { name: 'PerGB2018' }, retentionInDays: selection.retentionDays,
  workspaceCapping: { dailyQuotaGb: selection.dailyQuotaGb } } });
const component = await create(componentId, '2020-02-02', { kind: 'web', properties: { Application_Type: 'web', WorkspaceResourceId: workspaceId,
  IngestionMode: 'LogAnalytics', RetentionInDays: selection.retentionDays, publicNetworkAccessForIngestion: 'Enabled', publicNetworkAccessForQuery: 'Enabled' } });
assert(component.properties.ConnectionString, 'Application Insights connection string required');
const vault = await az(['keyvault', 'show', '-n', config.keyVault]);
assert.equal(vault.properties.enableRbacAuthorization, true);
const vaultCredential = await az(['account', 'get-access-token', '--resource', 'https://vault.azure.net']);
const secretUrl = `https://${config.keyVault}.vault.azure.net/secrets/${selection.connectionSecret}?api-version=7.4`;
const headers = { authorization: 'Bearer ' + vaultCredential.accessToken, 'content-type': 'application/json' };
const existing = await fetch(secretUrl, { headers, signal: AbortSignal.timeout(30000) });
if (existing.ok) assert.equal((await existing.json()).value, component.properties.ConnectionString, 'Preserve a different connection secret');
else {
  assert.equal(existing.status, 404);
  const saved = await fetch(secretUrl, { method: 'PUT', headers, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ value: component.properties.ConnectionString, attributes: { enabled: true } }) });
  assert(saved.ok, 'Observability secret write failed'); await saved.body?.cancel();
}
const slot = await rest('get', ''); assert(slot.identity?.principalId);
await az(['role', 'assignment', 'create', '--assignee-object-id', slot.identity.principalId, '--assignee-principal-type', 'ServicePrincipal',
  '--role', 'Key Vault Secrets User', '--scope', vault.id + '/secrets/' + selection.connectionSecret]);
const workflowIdentity = await az(['identity', 'show', '-g', azure.resourceGroup, '-n', azure.deploymentIdentityName]);
await az(['role', 'assignment', 'create', '--assignee-object-id', workflowIdentity.principalId, '--assignee-principal-type', 'ServicePrincipal',
  '--role', 'Log Analytics Reader', '--scope', workspaceId]);
const stickyId = slotUrl.replace('https://management.azure.com', '').replace('/slots/' + azure.stagingSlot, '') + '/config/slotConfigNames';
const sticky = await arm('GET', stickyId, azure.appServiceApiVersion);
sticky.properties.appSettingNames = [...new Set([...(sticky.properties.appSettingNames ?? []), 'APPLICATIONINSIGHTS_CONNECTION_STRING'])];
await arm('PUT', stickyId, azure.appServiceApiVersion, { properties: sticky.properties });
const slotId = slotUrl.replace('https://management.azure.com', '');
const categories = await arm('GET', slotId + '/providers/Microsoft.Insights/diagnosticSettingsCategories', '2021-05-01-preview');
const available = new Set(categories.value.map(c => c.name));
const logs = ['AppServiceConsoleLogs', 'AppServiceHTTPLogs', 'AppServicePlatformLogs'].filter(name => available.has(name));
assert(logs.includes('AppServiceConsoleLogs'), 'Console diagnostic category required');
const diagnosticId = slotId + '/providers/Microsoft.Insights/diagnosticSettings/' + selection.diagnosticSetting;
const priorDiagnostic = await arm('GET', diagnosticId, '2021-05-01-preview');
if (priorDiagnostic) assert.equal(priorDiagnostic.properties.workspaceId.toLowerCase(), workspaceId.toLowerCase(), 'Preserve different diagnostic destination');
await arm('PUT', diagnosticId, '2021-05-01-preview', { properties: { workspaceId, logAnalyticsDestinationType: 'Dedicated',
  logs: logs.map(category => ({ category, enabled: true })), metrics: [] } });
const workspace = await arm('GET', workspaceId, '2023-09-01');
write('observability-provisioned.json', { checkedAt: new Date().toISOString(), componentId, workspaceId, workspaceCustomerId: workspace.properties.customerId,
  logs, retentionDays: selection.retentionDays, dailyQuotaGb: selection.dailyQuotaGb, appSettingsChanged: false });
console.log('Azure staging observability provisioned. The release transaction installs the private connection reference.');
