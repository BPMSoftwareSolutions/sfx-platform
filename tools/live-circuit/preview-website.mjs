// Local review of the actual website host. Default: public pages, no runtime
// credentials. --fixtures adds an explicitly labelled, in-memory identity
// service for trying enrollment; it never enrolls an account on a live host.
import http from 'node:http';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { authorizeEnrollment } from '../sfx-api/sfx-api.mjs';

const args = process.argv.slice(2);
if (args.some(arg => !/^--(?:fixtures|port=\d+)$/.test(arg))) throw new Error('Use: node tools/live-circuit/preview-website.mjs [--fixtures] [--port=8790]');
const port = Number(args.find(arg => arg.startsWith('--port='))?.slice(7) ?? 8790);
const identity = args.includes('--fixtures') ? await startIdentityFixture() : null;
const observer = await startFixtureObserver(identity ? { SFX_IDENTITY_ENDPOINT: identity.endpoint, SDA_API_TOKEN: identity.machine } : {});
const base = `http://localhost:${port}`;
const server = http.createServer(async (req, res) => {
  try {
    if (req.headers.host !== `localhost:${port}` || req.headers['sec-fetch-site'] === 'cross-site') { res.writeHead(403).end(); return; }
    const url = new URL(req.url, base);
    if (identity && req.method === 'GET' && url.pathname === '/__review/operator') {
      const session = identity.issue();
      const cookie = `__Host-sfx-session=${session.token}`;
      const created = await fetch(observer.base + '/api/operator/v1/admission', { method: 'POST',
        headers: { cookie, origin: observer.base, 'content-type': 'application/json' }, body: '{}' });
      if (created.status !== 201) throw new Error('Fixture admission failed');
      await authorizeEnrollment({ endpoint: observer.base, token: identity.machine }, (await created.json()).requestId);
      res.writeHead(303, { location: '/operator/enrollment', 'cache-control': 'no-store',
        'set-cookie': `${cookie}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600` }).end(); return;
    }
    const headers = { ...req.headers, host: new URL(observer.base).host, 'x-forwarded-host': req.headers.host, 'x-forwarded-proto': 'http' };
    const upstream = http.request(observer.base + req.url, { method: req.method, headers }, incoming => {
      if (identity && incoming.headers['content-type']?.startsWith('text/html') && incoming.statusCode === 200) {
        const chunks = [];
        incoming.on('data', chunk => chunks.push(chunk));
        incoming.on('end', () => {
          const html = Buffer.concat(chunks).toString('utf8').replace('<body>', '<body><aside class="notice" aria-label="Review environment">Local review fixture · accounts exist only in memory; no live circuits or real enrollment. <a href="/__review/operator">Review operator flow</a></aside>');
          res.writeHead(incoming.statusCode, { ...incoming.headers, 'content-length': Buffer.byteLength(html) }).end(html);
        });
      } else { res.writeHead(incoming.statusCode, incoming.headers); incoming.pipe(res); }
    });
    upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    res.on('close', () => upstream.destroy()); req.pipe(upstream);
  } catch { if (!res.headersSent) res.writeHead(502); res.end('Local preview unavailable.'); }
});
server.listen(port, '127.0.0.1', () => console.log(`WEBSITE_PREVIEW ${base}/ (${identity ? 'labelled synthetic identity; no real enrollment' : 'public pages; no identity configured'})`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { server.closeAllConnections(); server.close(); observer.stop(); identity?.stop(); process.exit(0); });
