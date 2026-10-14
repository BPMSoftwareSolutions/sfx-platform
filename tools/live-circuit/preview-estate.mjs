// Explicit synthetic review environment, isolated from installed credentials.
// Real reads: start-explorer.mjs <hosted HTTPS origin>, then /circuit/estate.
import http from 'node:http';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { estateFixture, startEstateFixtureService } from '../../live-circuit/circuit/estate-fixture.mjs';
const args = process.argv.slice(2);
if (!args.includes('--fixtures') || args.some(a => !/^--(?:fixtures|port=\d+)$/.test(a))) throw new Error('Use --fixtures [--port=8792] for labelled synthetic review. Use start-explorer.mjs for hosted reads.');
const port = Number(args.find(a => a.startsWith('--port='))?.slice(7) ?? 8792);
const identity = await startIdentityFixture(), session = identity.issue(), fixture = await estateFixture();
const projection = await startEstateFixtureService(fixture, identity);
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SFX_ESTATE_PROJECTION_ENDPOINT: projection.endpoint });
const server = http.createServer(async (req, res) => {
  if (req.headers.host !== `localhost:${port}` || req.headers['sec-fetch-site'] === 'cross-site') { res.writeHead(403).end(); return; }
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname === '/' && req.method === 'GET') {
    const retained = new URLSearchParams({ mode: 'retained', ...fixture.template.interval, at: fixture.template.asOf });
    res.writeHead(303, { location: '/circuit/estate?' + retained, 'set-cookie': `__Host-sfx-session=${session.token}; Path=/; Secure; HttpOnly; SameSite=Strict`, 'cache-control': 'no-store' }).end(); return;
  }
  const authenticated = req.headers.cookie?.split(';').some(c => c.trim() === `__Host-sfx-session=${session.token}`);
  const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  if (url.pathname === '/api/circuit/v1/scenario' || url.pathname.startsWith('/api/circuit/v1/runs/')) {
    if (!authenticated) return json(401, { error: 'SYNTHETIC_SESSION_REQUIRED' });
    if (req.method !== 'GET') return json(405, { error: 'REVIEW_IS_READ_ONLY' });
    if (url.pathname.endsWith('/scenario')) {
      const cap = url.searchParams.get('capabilityId');
      const scene = [fixture.parent, fixture.child].find(d => d.capabilityId === cap);
      return json(scene ? 200 : 404, scene ?? { error: 'FIXTURE_SCENE_UNAVAILABLE' });
    }
    if (!url.pathname.startsWith(`/api/circuit/v1/runs/${fixture.runId}/`)) return json(404, { error: 'FIXTURE_DETAIL_NOT_CAPTURED' });
    if (url.pathname.endsWith('/events')) return json(200, { runId: fixture.runId, events: fixture.apiEvents.filter(e => e.cursor > Number(url.searchParams.get('after') ?? 0)).slice(0, 128), latestCursor: fixture.apiEvents.length, gap: null });
    if (url.pathname.endsWith('/graph')) { const graph = fixture.graphs.get(url.searchParams.get('rootExecutionId')); return json(graph ? 200 : 409, graph ?? { error: 'GRAPH_UNAVAILABLE' }); }
  }
  const upstream = http.request(observer.base + req.url, { method: req.method, headers: { ...req.headers, host: new URL(observer.base).host, 'x-forwarded-host': req.headers.host } }, incoming => {
    res.writeHead(incoming.statusCode, incoming.headers); incoming.pipe(res);
  });
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); }); res.on('close', () => upstream.destroy()); req.pipe(upstream);
});
server.on('error', error => { observer.stop(); projection.stop(); identity.stop(); console.error(error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`ESTATE_SYNTHETIC_REVIEW http://localhost:${port}/ (fixture identity and telemetry; no live invocation)`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { server.closeAllConnections(); server.close(); observer.stop(); projection.stop(); identity.stop(); });
