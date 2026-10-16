// Transport host for the packaged SDA API. The installed kernel owns execution.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
const [built, extra] = process.argv.slice(2);
if (!built || extra !== undefined) throw new Error('Expected built-api-src-directory');
const moduleUrl = name => pathToFileURL(path.resolve(built, name)).href;
const { resolveHostConfig } = await import(moduleUrl('config.js'));
const { createHost } = await import(moduleUrl('server.js'));
const { RunSupervisor } = await import(moduleUrl('supervisor.js'));

const config = resolveHostConfig();
const logDirectory = process.env.SFX_LOCAL_RUN_LOG_DIR;
if (logDirectory) mkdirSync(logDirectory, { recursive: true, mode: 0o700 });
const childEnvironment = { ...process.env };
for (const name of Object.keys(childEnvironment)) {
  if (/^(SDA_API_TOKEN|SFX_VAULT_UNLOCK|IDENTITY_HEADER|MSI_SECRET)$/i.test(name)) delete childEnvironment[name];
}
let pending = Promise.resolve(), bridgeError;
function publish(event) {
  pending = pending.then(async () => {
    const response = await fetch(process.env.SFX_OBSERVER_ENDPOINT || 'http://127.0.0.1:8787/events', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error(`Observer returned ${response.status}`);
  }).catch(error => { bridgeError = error; console.error('OBSERVATION_DELIVERY_FAILED', error.message); });
}

class ObservedRuns extends RunSupervisor {
  admit(request, idempotencyKey) {
    const result = super.admit(request, idempotencyKey);
    if (result.replayed) return result;
    const { record } = result;
    // Transport attribution belongs on every frame, outside kernel testimony.
    const publishRun = event => publish({ ...event, runId: `sda-api:${record.runId}` });
    const receive = event => {
      if (logDirectory) {
        if (!/^[a-f0-9-]{36}$/i.test(record.runId)) throw new Error('LOCAL_RUN_LOG_IDENTITY_INVALID');
        appendFileSync(path.join(logDirectory, record.runId + '.ndjson'), JSON.stringify({ ...event, runId: record.runId }) + '\n', { mode: 0o600 });
        if (event.kind === 'graph.captured') {
          const graph = record.graphs?.get(event.payload?.rootExecutionId) ?? record.graph;
          if (graph) writeFileSync(path.join(logDirectory, `${record.runId}-graph-${event.cursor}.json`), JSON.stringify(graph), { mode: 0o600 });
        }
      }
      if (event.kind === 'run.started') publishRun({ kind: 'run-start', at: event.at, pid: record.pid, apiRunId: record.runId });
      else if (event.kind === 'graph.captured') {
        const rootExecutionId = event.payload?.rootExecutionId;
        const projection = (rootExecutionId && record.graphs?.get(rootExecutionId)) || record.graph;
        publishRun({ kind: 'observation', payload: projection ?? event.payload });
      }
      else if (event.kind === 'run.exited') publishRun({ kind: 'run-end', at: event.at, exitCode: record.exitCode, apiRunId: record.runId });
      else if (event.kind !== 'run.admitted') publishRun({ kind: 'observation', payload: event.payload });
    };
    for (const event of record.buffer.after(0, { limit: config.maxEvents }).events) receive(event);
    const unsubscribe = record.buffer.subscribe(event => {
      receive(event);
      if (event.kind === 'run.exited') unsubscribe();
    });
    return result;
  }
}
const supervisor = new ObservedRuns({ cli: config.cli, runTimeoutMs: config.runTimeoutMs,
  outputByteCap: config.outputByteCap, eventPayloadByteBound: config.eventPayloadByteBound,
  eventKeyPreservedFields: config.eventKeyPreservedFields, maxEvents: config.maxEvents, runRetention: config.runRetention,
  env: childEnvironment });
const host = createHost(config, supervisor);
host.server.listen(config.port, config.host, () => console.log('SDA_API_READY'));
process.on('SIGTERM', () => { supervisor.close(); host.server.close(); });
// A failed stream is visible to the process supervisor instead of silently
// claiming a healthy demo with missing execution receipts.
setInterval(() => { if (bridgeError) process.exit(1); }, 1000).unref();
