import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { azure, config as staging } from '../../deploy/staging/common.mjs';
import { liveDashboard } from './live-dashboard.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
export const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json')));
const group = `/subscriptions/${azure.subscriptionId}/resourceGroups/${azure.resourceGroup}`;
export const workspace = group + '/providers/Microsoft.OperationalInsights/workspaces/sidefx-staging-monitor';
export const component = group + '/providers/Microsoft.Insights/components/sidefx-staging';
export const slot = group + `/providers/Microsoft.Web/sites/${azure.appName}/slots/${azure.stagingSlot}`;
const ds = { type: 'grafana-azure-monitor-datasource', uid: config.dataSourceUid };
const scope = `| where $__timeFilter(TimeGenerated) and AppRoleName == 'sidefx-staging'
| where \${release:singlequote} == '*' or AppVersion == \${release:singlequote}`;
const spans = `AppDependencies\n${scope}\n| where \${reader:singlequote} == '*' or Name == \${reader:singlequote}`;
const metrics = `AppMetrics\n${scope}\n| where Name == 'sfx.reader.duration'`;
export const queries = {
  completed: `${spans}\n| summarize Completed=sum(ItemCount)`,
  failed: `${spans}\n| summarize Failed=sumif(ItemCount, Success == false)`,
  p95: `${spans}\n| summarize ['p95 latency']=percentile(DurationMs, 95)`,
  latest: `${metrics}\n| summarize Last=max(TimeGenerated)\n| project ['Metric age']=datetime_diff('second', now(), Last)`,
  volume: `${spans}\n| summarize Reads=sum(ItemCount) by bin(TimeGenerated, $__interval), Outcome=tostring(Properties['sfx.reader.outcome'])\n| order by TimeGenerated asc`,
  latency: `${spans}\n| summarize ['p50 latency']=percentile(DurationMs, 50), ['p95 latency']=percentile(DurationMs, 95) by bin(TimeGenerated, $__interval)\n| order by TimeGenerated asc`,
  readers: `${spans}\n| summarize Reads=sum(ItemCount), Failures=sumif(ItemCount, Success == false), AverageMs=avg(DurationMs), P95Ms=percentile(DurationMs, 95) by Reader=Name\n| order by Reads desc`,
  failures: `${spans}\n| where Success == false\n| project TimeGenerated, Reader=Name, Outcome=tostring(Properties['sfx.reader.outcome']), Phase=tostring(Properties['sfx.reader.phase']), Error=tostring(Properties['error.type']), DurationMs, TraceId=OperationId, RunId=tostring(Properties['sfx.run.id']), Release=AppVersion\n| order by TimeGenerated desc\n| take 100`,
  releases: `${spans}\n| summarize LastSeen=max(TimeGenerated), Reads=sum(ItemCount), Failures=sumif(ItemCount, Success == false) by Release=AppVersion\n| order by LastSeen desc`,
  trace: `AppDependencies\n| where $__timeFilter(TimeGenerated) and AppRoleName == 'sidefx-staging'\n| where isnotempty(\${trace:singlequote}) and OperationId == \${trace:singlequote}\n| project TimeGenerated, Reader=Name, DurationMs, Success, SpanId=Id, ParentId, RunId=tostring(Properties['sfx.run.id']), Release=AppVersion\n| order by TimeGenerated asc`,
  http: `AppServiceHTTPLogs\n| where $__timeFilter(TimeGenerated) and _ResourceId =~ '${slot}'\n| summarize Requests=count(), ServerErrors=countif(ScStatus >= 500) by bin(TimeGenerated, $__interval)\n| order by TimeGenerated asc`
};
export function logTarget(query, resultFormat = 'table') {
  return { refId: 'A', datasource: ds, queryType: 'Azure Log Analytics', subscription: azure.subscriptionId,
    azureLogAnalytics: { resources: [workspace], query, resultFormat, dashboardTime: true, timeColumn: 'TimeGenerated', mode: 'raw' } };
}
const panels = [];
function panel(title, type, target, x, y, w, h, unit = 'short', description = '') {
  panels.push({ id: panels.length + 1, title, type, datasource: ds, gridPos: { x,y,w,h }, description,
    targets: [target], interval: '1m', fieldConfig: { defaults: { unit, color: { mode: 'palette-classic' },
      custom: type === 'timeseries' ? { drawStyle: 'line', lineWidth: 2, fillOpacity: 12, spanNulls: false } : {} }, overrides: [] },
    options: type === 'stat' ? { reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false }, colorMode: 'value', graphMode: 'none' }
      : type === 'table' ? { showHeader: true, cellHeight: 'sm' } : { legend: { displayMode: 'list', placement: 'bottom' }, tooltip: { mode: 'multi' } } });
}
panel('Completed reader calls', 'stat', logTarget(queries.completed), 0,0,6,4);
panel('Failed reader calls', 'stat', logTarget(queries.failed), 6,0,6,4);
panel('Reader latency · p95', 'stat', logTarget(queries.p95), 12,0,6,4,'ms');
panel('Time since last metric', 'stat', logTarget(queries.latest), 18,0,6,4,'s','Age of the latest collector metric in the selected range. It does not prove API availability.');
panel('Reader completions', 'timeseries', logTarget(queries.volume,'time_series'), 0,4,12,8,'short','Completed calls per displayed time bucket, from received reader spans.');
panel('Reader latency', 'timeseries', logTarget(queries.latency,'time_series'), 12,4,12,8,'ms');
panel('Readers', 'table', logTarget(queries.readers), 0,12,12,8);
panel('Observed releases', 'table', logTarget(queries.releases), 12,12,12,8);
panel('Recent reader failures', 'table', logTarget(queries.failures), 0,20,24,9,'short','Copy a TraceId into the trace filter below to inspect its reader spans. RunId links back to authoritative SDA run evidence.');
function metric(name, aggregation) {
  return { refId:'A', datasource:ds, queryType:'Azure Monitor', subscription:azure.subscriptionId,
    azureMonitor: { resources: [{ subscription:azure.subscriptionId, resourceGroup:azure.resourceGroup,
      resourceName:`${azure.appName}/${azure.stagingSlot}`, metricNamespace:'Microsoft.Web/sites/slots', region:azure.location }],
    metricNamespace:'Microsoft.Web/sites/slots', metricName:name, aggregation, timeGrain:'auto', dimensionFilters:[], alias:name } };
}
panel('Staging HTTP requests and 5xx', 'timeseries', logTarget(queries.http,'time_series'), 0,29,8,8);
panel('Staging CPU time', 'timeseries', metric('CpuTime','Total'), 8,29,8,8,'s');
panel('Staging memory working set', 'timeseries', metric('AverageMemoryWorkingSet','Average'), 16,29,8,8,'bytes');
panel('Trace inspection', 'table', logTarget(queries.trace), 0,37,24,9,'short','Enter a TraceId in the trace filter. This shows the instrumented platform reader spans, not full kernel/provider tracing.');
export const historyDashboard = { uid:config.historyDashboardUid, title:'SideFX · Staging history', schemaVersion:39, version:2, editable:true,
  tags:['sidefx','staging','opentelemetry'], timezone:'browser', refresh:'', time:{from:'now-6h',to:'now'},
  description:'Retained Azure Monitor reader traces, metrics and infrastructure. Query on opening or manual refresh; Azure ingestion has its own collection delay.',
  links:[{title:'Live staging',url:'/d/'+config.dashboardUid,type:'link'},{title:'Staging application',url:staging.origin,type:'link',targetBlank:true}],
  templating:{list:[['release','Release','*'],['reader','Reader','*'],['trace','Trace ID','']].map(([name,label,value])=>({name,label,type:'textbox',query:value,current:{text:value,value},options:[{text:value,value,selected:true}],hide:0,skipUrlSync:false}))}, panels };
export const dashboard = liveDashboard(config, staging.origin);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out=path.resolve(process.argv[2] || path.join(here,'generated'));fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'staging.json'),JSON.stringify(dashboard,null,2)+'\n');
  fs.writeFileSync(path.join(out,'history.json'),JSON.stringify(historyDashboard,null,2)+'\n');
  fs.writeFileSync(path.join(out,'datasources.yaml'),`apiVersion: 1\ndatasources:\n  - name: SideFX Azure Monitor\n    uid: ${config.dataSourceUid}\n    type: grafana-azure-monitor-datasource\n    access: proxy\n    isDefault: true\n    editable: false\n    jsonData:\n      azureAuthType: msi\n      cloudName: azuremonitor\n      subscriptionId: ${azure.subscriptionId}\n`);
  fs.writeFileSync(path.join(out,'dashboards.yaml'),`apiVersion: 1\nproviders:\n  - name: SideFX staging\n    orgId: 1\n    folder: SideFX\n    type: file\n    disableDeletion: true\n    allowUiUpdates: true\n    updateIntervalSeconds: 60\n    options:\n      path: /opt/sidefx-dashboards\n`);
  console.log('Generated staging dashboard and Azure managed-identity data source.');
}
