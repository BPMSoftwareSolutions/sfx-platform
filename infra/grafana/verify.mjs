// Verify the deployed Grafana itself, including its managed-identity queries.
// Key Vault credentials are used only in memory; the receipt contains counts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { az, config as staging } from '../../deploy/staging/common.mjs';
import { config, dashboard, historyDashboard } from './dashboard.mjs';
const origin = 'https://' + config.appName + '.azurewebsites.net';
const health = await fetch(origin+'/api/health',{signal:AbortSignal.timeout(30000)});
assert.equal(health.status,200,'Grafana must be healthy');
const version=await health.json();assert.equal(version.database,'ok');assert.equal(version.version,config.version);
const anonymous=await fetch(origin+'/api/dashboards/uid/'+config.dashboardUid,{redirect:'manual',signal:AbortSignal.timeout(30000)});
assert.equal(anonymous.status,401,'Anonymous dashboard access must be refused');
const login=await fetch(origin+'/login/azuread',{redirect:'manual',signal:AbortSignal.timeout(30000)});
assert.equal(login.status,302);const destination=new URL(login.headers.get('location'));assert.equal(destination.hostname,'login.microsoftonline.com');
const secret=await az(['keyvault','secret','show','--vault-name',staging.keyVault,'--name',config.adminPasswordSecret]);
const authorization='Basic '+Buffer.from('sidefx-admin:'+secret.value).toString('base64');
async function api(route,body) {
  const res=await fetch(origin+route,{method:body?'POST':'GET',headers:{authorization,'content-type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(90000)});
  const data=await res.json();assert(res.ok,`GRAFANA_HTTP_${res.status}: ${route}`);return data;
}
const saved=await api('/api/dashboards/uid/'+config.dashboardUid);
assert.equal(saved.dashboard.panels.length,dashboard.panels.length);
assert.equal(saved.dashboard.refresh,'');
assert(saved.dashboard.panels.every(p=>p.targets.every(t=>t.queryType==='measurements' && t.channel==='stream/sidefx-staging/readers')));
const history=await api('/api/dashboards/uid/'+config.historyDashboardUid);
assert.equal(history.dashboard.refresh,'');
assert.equal(history.dashboard.panels.length,historyDashboard.panels.length);
const source=await api('/api/datasources/uid/'+config.dataSourceUid);
assert.equal(source.jsonData.azureAuthType,'msi');
const checked=[];let traceId='';
for(const panel of historyDashboard.panels) {
  const queries=structuredClone(panel.targets).map(q=>({...q,intervalMs:60000,maxDataPoints:1000}));
  for(const q of queries) if(q.azureLogAnalytics) q.azureLogAnalytics.query=q.azureLogAnalytics.query
    .replaceAll('${release:singlequote}',"'*'").replaceAll('${reader:singlequote}',"'*'").replaceAll('${trace:singlequote}',"'"+traceId+"'");
  const data=await api('/api/ds/query',{from:String(Date.now()-86400000),to:String(Date.now()),queries});
  const result=data.results?.A;assert(result && !result.error,`${panel.title}: ${result?.error ?? 'missing query result'}`);
  const rows=(result.frames ?? []).reduce((n,f)=>n+(f.data?.values?.[0]?.length ?? 0),0);
  if(panel.title==='Recent reader failures') for(const frame of result.frames ?? []) {
    const column=frame.schema?.fields?.findIndex(field=>field.name==='TraceId');
    const candidate=frame.data?.values?.[column]?.[0];if(/^[a-f0-9]{32}$/.test(candidate ?? '')) traceId=candidate;
  }
  if(panel.title==='Trace inspection' && traceId) assert(rows>0,'Recorded trace must be queryable by its ID');
  checked.push({panel:panel.title,frames:result.frames?.length ?? 0,rows});
  console.log(JSON.stringify(checked.at(-1)));
}
assert(checked.find(r=>r.panel==='Reader completions').rows>0,'Live reader data required');
assert(checked.find(r=>r.panel==='Staging memory working set').rows>0,'Live App Service metric data required');
const receipt={verifiedAt:new Date().toISOString(),origin,version:version.version,dashboardUrl:origin+saved.meta.url,
  anonymousAccess:'refused',signIn:'Microsoft Entra redirect verified',dataSource:'Azure Monitor using managed identity',panels:checked};
fs.mkdirSync('artifacts/grafana',{recursive:true});fs.writeFileSync('artifacts/grafana/verified.json',JSON.stringify(receipt,null,2)+'\n');
console.log('Grafana integration verified: '+receipt.dashboardUrl);
