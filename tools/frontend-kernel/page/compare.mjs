// Open the printed loopback address in a browser. Only the independent reference
// loads library JavaScript. The isolated frame receives SEJ and bindings only.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import { CIRCUIT } from '../compose.mjs';
import { CIRCUIT_FILES, previewScripts } from '../../../live-circuit/circuit/web-assets.mjs';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { parameters, library, entry } from './project.mjs';

const options = await parameters();
const { page } = await readPageProject(options);
const routes = new Map([
  ['/', ['text/html', `<!doctype html><html><body>
    <h2>Project preview</h2><iframe sandbox="allow-scripts" width="360" height="260"></iframe>
    <output></output><h2>Original</h2>
    <script type="module" src="/compare.js"></script></body></html>`]],
  ['/index.js', ['text/javascript', stripTypeScriptTypes(options.files[library])]],
  ['/main.js', ['text/javascript', options.files[entry]]],
  ['/checks.js', ['text/javascript', await readFile(new URL('checks.js', import.meta.url))]],
  ['/page.json', ['application/json', JSON.stringify(page)]],
  ['/compare.js', ['text/javascript', `
    import { runCases } from './checks.js';
    import * as original from './index.js';
    import { controllerFactory } from '/circuit/kernel/js/controller.js';
    import { pagePolicy } from '/circuit/kernel/js/page-policy.js';
    const output = document.querySelector('output');
    const report = text => {
      const p = document.createElement('p');
      p.textContent = text; output.append(p);
    };
    try {
      const page = await (await fetch('/page.json')).json();
      const policy = pagePolicy(window);
      const converted = controllerFactory(page.modules[0].written, { modules:new Map(), registry:policy.registry,
        contracts:page.contracts, profiles:page.profiles, window, policy, url:import.meta.url })();
      const reference = runCases(original), readings = runCases(converted);
      for (const [i, r] of reference.entries()) {
        const actual = readings[i], same = JSON.stringify(r) === JSON.stringify(actual);
        report(r.title + ' — ' + (r.ok && actual.ok && same ? 'match' : JSON.stringify([r,actual])));
      }
      await import('./main.js');
      const frame = document.querySelector('iframe'), channel = new MessageChannel();
      channel.port1.onmessage = ({data}) => report(JSON.stringify(data));
      frame.onload = () => frame.contentWindow.postMessage(page,'*',[channel.port2]);
      frame.src = '/circuit/kernel/project.html';
    } catch (error) { report(error.stack); }`]],
]);
const server = http.createServer(async (req,res) => {
  if (req.headers.host !== '127.0.0.1:' + server.address().port || req.method !== 'GET') return res.writeHead(403).end();
  const path = req.url;
  if (routes.has(path)) {
    const [type, body] = routes.get(path);
    return res.writeHead(200, { 'content-type': type + '; charset=utf-8' }).end(body);
  }
  if (previewScripts.has(path)) res.setHeader('access-control-allow-origin','*');
  else if (path !== '/circuit/kernel/project.html') return res.writeHead(404).end();
  const [file, type] = CIRCUIT_FILES.get(path);
  res.writeHead(200, { 'content-type': type }).end(await readFile(resolve(CIRCUIT, file)));
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
