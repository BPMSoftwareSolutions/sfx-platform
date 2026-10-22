// Separate, explicit Grafana OSS deployment. Never creates or scales a hosting
// plan, and never changes the API app. Tokens and generated secrets stay in memory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { az, azure, config as staging } from '../../deploy/staging/common.mjs';
import { config, workspace, component, slot } from './dashboard.mjs';
const tag = 'sfx-platform-grafana';
const group = `/subscriptions/${azure.subscriptionId}/resourceGroups/${azure.resourceGroup}`;
const siteId = group + '/providers/Microsoft.Web/sites/' + config.appName;
const planId = group + '/providers/Microsoft.Web/serverfarms/' + azure.planName;
const tokens = new Map();
async function request(audience, base, method, route, body, optional = false) {
  if (!tokens.has(audience)) tokens.set(audience, (await az(['account','get-access-token','--resource',audience])).accessToken);
  const res = await fetch(base + route, { method, redirect:'error', signal:AbortSignal.timeout(90000),
    headers:{authorization:'Bearer '+tokens.get(audience),'content-type':'application/json'}, ...(body ? {body:JSON.stringify(body)} : {}) });
  if (optional && res.status === 404) return null;
  if (!res.ok) { let code;try {code=(await res.json()).error?.code;}catch{} throw new Error(`${method} ${route.split('?')[0]}: ${res.status} ${code ?? ''}`); }
  return res.status === 204 ? null : res.json();
}
const arm = (method,id,body,optional=false,api=azure.appServiceApiVersion) => request('https://management.azure.com/','https://management.azure.com',method,id+'?api-version='+api,body,optional);
const graph = (method,route,body) => request('https://graph.microsoft.com/','https://graph.microsoft.com/v1.0',method,route,body);
const vault = `https://${staging.keyVault}.vault.azure.net`;
async function secret(name, make) {
  const route='/secrets/'+name+'?api-version=7.4';
  const old=await request('https://vault.azure.net',vault,'GET',route,undefined,true);
  if (old) {assert.equal(old.tags?.managedBy,tag,'Preserve independently owned secret');return old;}
  return request('https://vault.azure.net',vault,'PUT',route,{value:await make(),tags:{managedBy:tag},attributes:{enabled:true}});
}
const plan=await arm('GET',planId);
assert.equal(plan.sku.capacity,1,'Single-instance SQLite deployment requires one existing worker');
assert.equal(plan.properties.reserved,true,'Existing Linux plan required');
const old=await arm('GET',siteId,undefined,true);
if(old) assert.equal(old.tags?.managedBy,tag,'Preserve independently owned app');
else await arm('PUT',siteId,{location:azure.location,kind:'app,linux,container',identity:{type:'SystemAssigned'},
  tags:{project:'sidefx',environment:'staging',managedBy:tag},properties:{serverFarmId:planId,httpsOnly:true,enabled:false,
  siteConfig:{alwaysOn:true,minTlsVersion:'1.2',ftpsState:'Disabled',http20Enabled:true,acrUseManagedIdentityCreds:true}}});
const site=await arm('GET',siteId), principal=site.identity?.principalId;
assert(principal,'Grafana managed identity required');
assert.equal(site.properties.serverFarmId.toLowerCase(),planId.toLowerCase());
const origin='https://'+site.properties.defaultHostName;
console.log('Grafana app prepared on the existing hosting plan: '+origin);
const account=await az(['account','show']), operator=await graph('GET','/me?$select=id');
const apps=await graph('GET',`/applications?$filter=${encodeURIComponent("displayName eq 'SideFX Grafana OSS'")}`);
assert(apps.value.length<=1,'Ambiguous Grafana application registration');
let app=apps.value[0];
if(app) assert(app.tags?.includes(tag),'Preserve independently owned Entra app');
else app=await graph('POST','/applications',{displayName:'SideFX Grafana OSS',signInAudience:'AzureADMyOrg',tags:[tag],
  web:{redirectUris:[origin+'/login/azuread'],implicitGrantSettings:{enableIdTokenIssuance:true}},
  appRoles:['Admin','Editor','Viewer'].map(value=>({id:randomUUID(),allowedMemberTypes:['User'],displayName:'Grafana '+value,description:'SideFX Grafana '+value,isEnabled:true,value}))});
assert(app.web.redirectUris.includes(origin+'/login/azuread'),'Entra redirect URI differs');
const services=await graph('GET',`/servicePrincipals?$filter=${encodeURIComponent("appId eq '"+app.appId+"'")}`);
const sp=services.value[0] ?? await graph('POST','/servicePrincipals',{appId:app.appId,appRoleAssignmentRequired:true});
await graph('PATCH','/servicePrincipals/'+sp.id,{appRoleAssignmentRequired:true});
const role=app.appRoles.find(r=>r.value==='Admin');assert(role);
const assignments=await graph('GET',`/servicePrincipals/${sp.id}/appRoleAssignedTo`);
if(!assignments.value.some(r=>r.principalId===operator.id && r.appRoleId===role.id))
  await graph('POST',`/servicePrincipals/${sp.id}/appRoleAssignedTo`,{principalId:operator.id,resourceId:sp.id,appRoleId:role.id});
await secret(config.adminPasswordSecret,()=>randomBytes(36).toString('base64url'));
await secret('sidefx-grafana-secret-key',()=>randomBytes(48).toString('base64url'));
await secret(config.oauthSecret,async()=>{
  const end=new Date();end.setUTCFullYear(end.getUTCFullYear()+1);
  return (await graph('POST',`/applications/${app.id}/addPassword`,{passwordCredential:{displayName:'SideFX Grafana',endDateTime:end.toISOString()}})).secretText;
});
const vaultInfo=await az(['keyvault','show','-n',staging.keyVault]);
const registry=await az(['acr','show','-g',azure.registryResourceGroup,'-n',azure.registryName]);
const grants=[... [workspace,component,slot].map(scope=>['Monitoring Reader',scope]),['AcrPull',registry.id],
  ...[config.adminPasswordSecret,config.oauthSecret,'sidefx-grafana-secret-key'].map(name=>['Key Vault Secrets User',vaultInfo.id+'/secrets/'+name])];
for(const [roleName,scope] of grants) await az(['role','assignment','create','--assignee-object-id',principal,'--assignee-principal-type','ServicePrincipal','--role',roleName,'--scope',scope]);
console.log('Microsoft sign-in and scoped Azure monitoring access configured.');
const image=await az(['acr','repository','show','-n',azure.registryName,'--image',process.argv[2] || 'sidefx/grafana:13.2.4-staging-1']);
assert(image.digest?.startsWith('sha256:'));
const ref=name=>`@Microsoft.KeyVault(SecretUri=${vault}/secrets/${name})`;
await arm('PUT',siteId+'/config/appsettings',{properties:{
  WEBSITES_PORT:'3000',WEBSITES_ENABLE_APP_SERVICE_STORAGE:'true',WEBSITES_CONTAINER_START_TIME_LIMIT:'600',
  GF_SERVER_ROOT_URL:origin,GF_SECURITY_ADMIN_USER:'sidefx-admin',GF_SECURITY_ADMIN_PASSWORD:ref(config.adminPasswordSecret),
  GF_SECURITY_SECRET_KEY:ref('sidefx-grafana-secret-key'),GF_SECURITY_COOKIE_SECURE:'true',GF_SECURITY_STRICT_TRANSPORT_SECURITY:'true',
  GF_USERS_ALLOW_SIGN_UP:'false',GF_AUTH_ANONYMOUS_ENABLED:'false',GF_AUTH_DISABLE_LOGIN_FORM:'true',
  GF_AUTH_AZUREAD_ENABLED:'true',GF_AUTH_AZUREAD_NAME:'Microsoft',GF_AUTH_AZUREAD_ALLOW_SIGN_UP:'true',GF_AUTH_AZUREAD_CLIENT_ID:app.appId,
  GF_AUTH_AZUREAD_CLIENT_SECRET:ref(config.oauthSecret),GF_AUTH_AZUREAD_CLIENT_AUTHENTICATION:'client_secret_post',
  GF_AUTH_AZUREAD_AUTH_URL:`https://login.microsoftonline.com/${account.tenantId}/oauth2/v2.0/authorize`,
  GF_AUTH_AZUREAD_TOKEN_URL:`https://login.microsoftonline.com/${account.tenantId}/oauth2/v2.0/token`,
  GF_AUTH_AZUREAD_SCOPES:'openid email profile',GF_AUTH_AZUREAD_ALLOWED_ORGANIZATIONS:account.tenantId,
  GF_AUTH_AZUREAD_ROLE_ATTRIBUTE_STRICT:'true',GF_AUTH_AZUREAD_USE_PKCE:'true',GF_USERS_DEFAULT_THEME:'dark',
  GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH:'/opt/sidefx-dashboards/staging.json'
}});
await arm('PUT',siteId+'/config/web',{properties:{linuxFxVersion:'DOCKER|'+azure.registryServer+'/'+config.imageRepository+'@'+image.digest,
  acrUseManagedIdentityCreds:true,alwaysOn:true,minTlsVersion:'1.2',ftpsState:'Disabled',healthCheckPath:'/api/health'}});
const receipt={checkedAt:new Date().toISOString(),origin,siteId,principalId:principal,planId,image:image.digest,
  appRegistrationId:app.id,clientId:app.appId,operatorId:operator.id,dashboardUrl:origin+'/d/'+config.dashboardUid,hosting:'Existing App Service plan; Grafana OSS; no Managed Grafana resource'};
fs.mkdirSync('artifacts/grafana',{recursive:true});fs.writeFileSync('artifacts/grafana/provisioned.json',JSON.stringify(receipt,null,2)+'\n');
const references=await arm('GET',siteId+'/config/configreferences/appsettings');
assert.equal(references.value.length,3,'All three Key Vault references must be present');
assert(references.value.every(item=>item.properties.status==='Resolved'),'Key Vault references must resolve before Grafana starts');
await arm('PATCH',siteId,{properties:{enabled:true}});
await az(['webapp','start','-g',azure.resourceGroup,'-n',config.appName]);
console.log('Grafana started with resolved secrets: '+receipt.dashboardUrl);
