// Transport conformance: exercise both real bridge entrypoints against a fixture
// supervisor with overlapping runs and nested graph captures. No kernel or
// provider execution is claimed.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-observer-bridge-'));
const modules = path.join(temp, 'api/services/sda-api/dist/src');
await fs.mkdir(modules, { recursive: true });
await fs.mkdir(path.join(temp, 'host'));
for (const target of ['estate/demo/circuit', 'live-circuit/circuit']) {
  await fs.mkdir(path.join(temp, target), { recursive: true });
  for (const file of ['observer-record.mjs', 'observer-publisher.mjs', 'kernel-delivery.mjs'])
    await fs.copyFile(new URL('../../live-circuit/circuit/' + file, import.meta.url), path.join(temp, target, file));
}
await fs.mkdir(path.join(temp, 'tools/live-circuit'), { recursive: true });
await fs.writeFile(path.join(temp, 'package.json'), '{"type":"module"}');
await fs.writeFile(path.join(modules, 'config.js'), 'export const resolveHostConfig = () => ({ maxEvents: 100, cli: { deliveryType: "process", deliveryArgs: ["--stdin-envelope"], baseArgs: [] } });');
await fs.writeFile(path.join(modules, 'server.js'), `export const createHost = (_, supervisor) => ({server: {
  listen: (_, __, ready) => { ready(); supervisor.admit('a'); supervisor.admit('b'); }, close() {}, prependListener() {}
}});`);
await fs.writeFile(path.join(modules, 'supervisor.js'), `export class RunSupervisor {
  constructor(options) { if (options.cli.deliveryType !== 'resident' || !options.cli.deliveryArgs.includes('--resident-envelopes')) throw new Error('API_RESIDENT_DELIVERY_REQUIRED'); }
  admit(id) {
    const graph = { observationType: 'execution-graph-captured.v1', graphId: 'graph:same', rootExecutionId: 'parent:' + id, cells: [], edges: [] };
    const children = [1, 2].map(index => ({ ...graph, graphId: 'graph:child', rootExecutionId: 'child:' + id + ':' + index }));
    const marker = projection => ({kind:'graph.captured', payload:{graphId:projection.graphId, rootExecutionId:projection.rootExecutionId}});
    const record = { runId: id, pid: 42, graph, graphs: new Map([graph, ...children].map(g => [g.rootExecutionId, g])), exitCode: 0, buffer: {
      after: () => ({ events: [{kind:'run.admitted'}, {kind:'run.started', at:'fixture-start'}, id === 'a' ? marker(graph) : {kind:'graph.captured'}] }),
      subscribe: callback => {
        setTimeout(() => { for (const child of children) callback(marker(child)); }, 1);
        setTimeout(() => callback({kind:'observation', payload:{ testimonyType:'cell-execution-testimony.v1', cellId:'same-cell', runId:'payload-stays-verbatim' }}), 5);
        setTimeout(() => callback({kind:'delivery-phase', payload:{ observationType:'delivery-phase', phase:'completed' }}), 10);
        setTimeout(() => callback({kind:'run.exited', at:'fixture-end'}), id === 'a' ? 30 : 20);
        return () => {};
      }
    }};
    return { record, replayed: false };
  }
  close() {}
}`);
const received = [];
const server = http.createServer(async (req, res) => {
  let body = ''; for await (const chunk of req) body += chunk;
  const batch = JSON.parse(body);
  assert(Array.isArray(batch), 'Both host entrypoints use the bounded batch publisher');
  received.push(...batch); res.writeHead(202); res.end(JSON.stringify({ accepted: batch.length }));
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
try {
  for (const name of ['packaged', 'local']) {
    received.length = 0;
    const entry = path.join(temp, name === 'packaged' ? 'host' : 'tools/live-circuit', name + '.mjs');
    await fs.copyFile(new URL(name === 'packaged' ? './api.mjs' : '../../tools/live-circuit/api-host.mjs', import.meta.url), entry);
    const child = spawn(process.execPath, [entry, ...(name === 'local' ? [modules] : [])], {
      windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, SFX_OBSERVER_ENDPOINT: `http://127.0.0.1:${server.address().port}/events` }
    });
    const closed = once(child, 'close');
    let error = ''; child.stderr.on('data', chunk => error += chunk);
    try {
      const deadline = Date.now() + 10000;
      while (received.length < 16 && Date.now() < deadline && child.exitCode === null) await new Promise(resolve => setTimeout(resolve, 20));
      assert.equal(received.length, 16, name + ': all events delivered, including API admissions; ' + error);
      assert.deepEqual(received.slice(0, 6).map(r => r.runId), ['sda-api:a', 'sda-api:a', 'sda-api:a', 'sda-api:b', 'sda-api:b', 'sda-api:b']);
      for (const id of ['a', 'b']) {
        const all = received.filter(r => r.runId === 'sda-api:' + id);
        assert.equal(all[0].api.kind, 'run.admitted');
        const frames = all.slice(1);
        assert.deepEqual(frames.map(r => r.kind), ['run-start', 'observation', 'observation', 'observation', 'observation', 'observation', 'run-end']);
        assert.equal(frames[0].apiRunId, id); assert.equal(frames[6].apiRunId, id);
        assert.deepEqual(frames.slice(1, 4).map(r => [r.payload.graphId, r.payload.rootExecutionId]), [
          ['graph:same', 'parent:' + id], ['graph:child', 'child:' + id + ':1'], ['graph:child', 'child:' + id + ':2']
        ], name + ': each graph marker selects its own execution root');
        assert.deepEqual(frames[4].payload, { testimonyType: 'cell-execution-testimony.v1', cellId: 'same-cell', runId: 'payload-stays-verbatim' });
        assert.equal(frames[5].payload.observationType, 'delivery-phase');
      }
      console.log(name + ': concurrent bridge attribution, nested graph ownership and verbatim testimony PASS');
    } finally { child.kill(); await closed; }
  }
} finally {
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await fs.rm(temp, { recursive: true, force: true });
}
