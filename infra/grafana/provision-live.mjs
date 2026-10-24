// Prepare the publishing identity. Only the normal release transaction installs
// its Key Vault reference in staging. Never print token values or API bodies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { az, azure, config as staging, slotUrl } from '../../deploy/staging/common.mjs';
import { config } from './dashboard.mjs';
const monitor=JSON.parse(fs.readFileSync(new URL('../../deploy/staging/observability.json',import.meta.url)));
const origin='https://'+config.appName+'.azurewebsites.net', vault='https://'+staging.keyVault+'.vault.azure.net';
const credential=await az(['account','get-access-token','--resource','https://vault.azure.net']);
const headers={authorization:'Bearer '+credential.accessToken,'content-type':'application/json'};
const route=vault+'/secrets/'+monitor.liveTokenSecret+'?api-version=7.4';
const previous=await fetch(route,{headers,signal:AbortSignal.timeout(30000)});
if(previous.ok) assert.equal((await previous.json()).tags?.managedBy,'sfx-platform-grafana','Preserve independently owned secret');
else {
  assert.equal(previous.status,404);
  const admin=await az(['keyvault','secret','show','--vault-name',staging.keyVault,'--name',config.adminPasswordSecret]);
  const authorization='Basic '+Buffer.from('sidefx-admin:'+admin.value).toString('base64');
  async function api(route,body) {
    const response=await fetch(origin+route,{method:body?'POST':'GET',headers:{authorization,'content-type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
    assert(response.ok,'GRAFANA_SERVICE_ACCOUNT_HTTP_'+response.status);return response.json();
  }
  const name='SideFX OpenTelemetry Live', matches=(await api('/api/serviceaccounts/search?query='+encodeURIComponent(name))).serviceAccounts.filter(a=>a.name===name);
  assert(matches.length<=1);
  const account=matches[0] ?? await api('/api/serviceaccounts',{name,role:'Editor',isDisabled:false});
  assert.equal(account.role,'Editor');
  const token=await api(`/api/serviceaccounts/${account.id}/tokens`,{name:'staging-live',secondsToLive:31536000});
  const saved=await fetch(route,{method:'PUT',headers,signal:AbortSignal.timeout(30000),
    body:JSON.stringify({value:token.key,tags:{managedBy:'sfx-platform-grafana'},attributes:{enabled:true}})});
  assert(saved.ok,'GRAFANA_LIVE_SECRET_WRITE_FAILED');await saved.body?.cancel();
}
const vaultInfo=await az(['keyvault','show','-n',staging.keyVault]);
const slot=await az(['webapp','identity','show','-g',azure.resourceGroup,'-n',azure.appName,'--slot',azure.stagingSlot]);
await az(['role','assignment','create','--assignee-object-id',slot.principalId,'--assignee-principal-type','ServicePrincipal',
  '--role','Key Vault Secrets User','--scope',vaultInfo.id+'/secrets/'+monitor.liveTokenSecret]);
const arm=await az(['account','get-access-token','--resource','https://management.azure.com/']);
const url=slotUrl.replace('/slots/'+azure.stagingSlot,'')+'/config/slotConfigNames?api-version='+azure.appServiceApiVersion;
const armHeaders={authorization:'Bearer '+arm.accessToken,'content-type':'application/json'};
const before=await fetch(url,{headers:armHeaders});assert(before.ok);const sticky=await before.json();
sticky.properties.appSettingNames=[...new Set([...(sticky.properties.appSettingNames ?? []),'SFX_GRAFANA_LIVE_TOKEN'])];
const saved=await fetch(url,{method:'PUT',headers:armHeaders,body:JSON.stringify({properties:sticky.properties})});assert(saved.ok);await saved.body?.cancel();
console.log('Grafana Live publishing identity prepared in Key Vault. Staging settings change through the release transaction.');
