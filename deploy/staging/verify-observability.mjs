// Prove telemetry from this Azure release, never from a developer process or a
// previous release. Smoke supplies a bounded success and an unknown-capability
// refusal. Querying telemetry does not invoke any estate-wide readers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { az, azure, read, write, gate, sleep } from './common.mjs';
const selection = JSON.parse(fs.readFileSync(new URL('./observability.json', import.meta.url)));
export function telemetryQuery(release) {
  assert.match(release, /^[A-Za-z0-9._-]{1,128}$/);
  const scope = `TimeGenerated > ago(30m) and AppRoleName == 'sidefx-staging' and AppVersion == '${release}'`;
  return `let spans = AppDependencies | where ${scope} and Name == 'circuit.capability-details';\n` +
    `union (spans | summarize value=countif(Success == true) | extend signal='successful-reads'),\n` +
    `(spans | summarize value=countif(Success == false) | extend signal='failed-reads'),\n` +
    `(AppMetrics | where ${scope} and Name == 'sfx.reader.duration' | summarize value=count() | extend signal='metrics')\n` +
    `| project signal, value`;
}
export function telemetryObserved(result) {
  const table = result.tables?.[0];
  if (!table || table.columns?.map(c => c.name).join(',') !== 'signal,value') return false;
  const counts = Object.fromEntries(table.rows);
  return ['successful-reads', 'failed-reads', 'metrics'].every(name => Number(counts[name]) > 0);
}
export async function verifyObservability() {
  const release = read('release.json').id;
  const workspace = await az(['monitor', 'log-analytics', 'workspace', 'show', '-g', azure.resourceGroup, '-n', selection.workspace]);
  const credential = await az(['account', 'get-access-token', '--resource', 'https://api.loganalytics.io']);
  const query = telemetryQuery(release), deadline = Date.now() + 600000;
  let lastStatus, lastResult;
  do {
    const response = await fetch(`https://api.loganalytics.azure.com/v1/workspaces/${workspace.customerId}/query`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { authorization: 'Bearer ' + credential.accessToken, 'content-type': 'application/json' }, body: JSON.stringify({ query }) });
    lastStatus = response.status;
    if ([401, 403].includes(lastStatus)) throw new Error(`OBSERVABILITY_QUERY_AUTH_${lastStatus}`);
    lastResult = response.ok ? await response.json() : null;
    if (!response.ok) await response.body?.cancel();
    if (telemetryObserved(lastResult ?? {})) {
      write('observability.json', { checkedAt: new Date().toISOString(), release, workspaceId: workspace.id, query,
        counts: Object.fromEntries(lastResult.tables[0].rows), qualification: 'Azure staging reader success, refusal and OTLP metrics ingested for this release' });
      console.log('Azure staging OpenTelemetry verified: successful read, failed read and metrics from ' + release); return;
    }
    if (Date.now() < deadline) await sleep(10000);
  } while (Date.now() < deadline);
  write('observability.json', { checkedAt: new Date().toISOString(), release, lastStatus, observed: lastResult?.tables?.[0]?.rows ?? [], qualified: false });
  throw new Error(`AZURE_READER_TELEMETRY_NOT_OBSERVED: ${release}; last query HTTP ${lastStatus}`);
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { await gate('observability', verifyObservability); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
