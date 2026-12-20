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
const editor = process.argv.includes('--editor');
if (editor) options.files[entry] = await readFile(new URL('editor/main.js', import.meta.url), 'utf8');
const { page } = await readPageProject(options);
const standalone = await readPageProject({ ...options, entry: library, files: { [library]: options.files[library] } });
const routes = new Map([
  ['/', ['text/html', `<!doctype html><html><body>
    <h2>Project preview</h2><iframe title="Page" sandbox="allow-scripts" width="360" height="260"></iframe>
    <iframe title="Library exports" sandbox="allow-scripts" width="360" height="260"></iframe>
    <output></output><h2>Original</h2>
    <script type="module" src="/compare.js"></script></body></html>`]],
  ['/index.js', ['text/javascript', stripTypeScriptTypes(options.files[library])]],
  ['/main.js', ['text/javascript', options.files[entry]]],
  ['/checks.js', ['text/javascript', await readFile(new URL('checks.js', import.meta.url))]],
  ['/page.json', ['application/json', JSON.stringify(page)]],
  ['/library.json', ['application/json', JSON.stringify(standalone.page)]],
  ['/compare.js', ['text/javascript', `
    import { runCases } from './checks.js';
    import * as original from './index.js';
    import { fixtureRunOf } from '/circuit/sej/js/from-sej.js';
    import { fixtureRun } from '/circuit/kernel/js/kernel.js';
    import { canonical } from '/circuit/sej/js/declaration.js';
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
      const observations = [];
      const modules = new Map();
      const open = ({ path, written }) => {
        const observe = (port, run, given) => {
          const src = written.sources[written.app.ports[port].source];
          const answers = Object.fromEntries(run.steps.filter(s => s.calls?.length).map(s => [
            s.name, src.steps.find(x => x.name === s.name).each ? s.calls.map(c => c.answer) : s.calls[0].answer
          ]));
          observations.push({ src, world:written.sources, fixture:structuredClone({given, answers}),
            outcome:run.outcome, result:structuredClone(run.result) });
        };
        const api = controllerFactory(written, { modules, registry:policy.registry, observe,
          contracts:page.contracts, profiles:page.profiles, window, policy, url:import.meta.url })();
        modules.set(path, api);
        return api;
      };
      const converted = open(page.modules[0]);
      const reference = runCases(original), readings = runCases(converted);
      for (const [i, r] of reference.entries()) {
        const actual = readings[i], same = JSON.stringify(r) === JSON.stringify(actual);
        report(r.title + ' — ' + (r.ok && actual.ok && same ? 'match' : JSON.stringify([r,actual])));
      }
      // Exercise both event callbacks before loading the independent reference
      // page. Replays use actual provider answers from the observed calls.
      const before = new Set(document.body.children);
      open(page.modules[1]);
      const nodes = [...document.body.children].filter(el => !before.has(el));
      const buttons = nodes.filter(el => el.localName === 'button');
      for (const b of [buttons[0], buttons[1], buttons[1]]) b.click();
      for (const node of nodes) node.remove();
      const kernels = await (await fetch('/circuit/sej/data/kernels.json')).json();
      const covered = new Set();
      let matched = 0;
      for (const { src, world, fixture, outcome, result } of observations) {
        const replay = await fixtureRun(src, fixture, { world, contractsOf: p => page.contracts[p],
          resolutionOf: p => page.profiles[p] });
        const shared = fixtureRunOf(src, fixture, { world, kernels, kernel:'node-page' });
        if ([replay, shared].every(x => !x.caught && x.outcome === outcome && canonical(x.result) === canonical(result))) {
          matched++;
          if (src.outcomes.some(o => o.id === outcome && o.classification === 'success')) covered.add(src.id);
        } else report('Replay differs for ' + src.id);
      }
      report('Matching replays on both runners ' + matched + '/' + observations.length + ', circuits with a successful replay ' + covered.size);
      await import('./main.js');
      const library = await (await fetch('/library.json')).json();
      for (const frame of document.querySelectorAll('iframe')) {
        const channel = new MessageChannel(), revision = frame.title === 'Page' ? page : library;
        channel.port1.onmessage = ({data}) => report(frame.title + ' ' + JSON.stringify(data));
        frame.onload = () => frame.contentWindow.postMessage(revision,'*',[channel.port2]);
        frame.src = '/circuit/kernel/project.html';
      }
    } catch (error) { report(error.stack); }`]],
]);
if (editor) {
  const html = await readFile(resolve(CIRCUIT, 'kernel/project.html'), 'utf8');
  routes.set('/', ['text/html', `<!doctype html><style>
    body {font:14px system-ui} main {display:grid; grid-template-columns: 1fr 1fr; gap: 12px}
    iframe {width:100%;height:545px;border:1px solid #abbaca}
    output {display:block;white-space: pre-wrap}
    </style><main><section><h3>Converted SEJ</h3><iframe title="SEJ" sandbox="allow-scripts"></iframe></section>
    <section><h3>Original</h3><iframe title="Original" src="/original.html"></iframe></section></main>
    <output></output><a href="/checks.html">Run gesture comparisons</a>
    <script type="module">
      const frame = document.querySelector('iframe'), channel = new MessageChannel();
      channel.port1.onmessage = e => document.querySelector('output').textContent = JSON.stringify(e.data);
      const page = await (await fetch('/page.json')).json();
      frame.onload = () => frame.contentWindow.postMessage(page,'*',[channel.port2]);
      frame.src = '/circuit/kernel/project.html';
    </script>`]);
  routes.set('/original.html', ['text/html', html.replace('./js/project-page.js', '/reference.js')]);
  routes.set('/reference.js', ['text/javascript', `import { saveDrawing, openDrawing } from '/main.js';
    window.drawing = (action, rows) => action === 'save' ? saveDrawing() : openDrawing(rows);`]);
  routes.set('/converted.html', ['text/html', html.replace('./js/project-page.js', '/open.js')]);
  routes.set('/open.js', ['text/javascript', `import { openPage } from '/circuit/kernel/js/project-page.js';
    window.drawing = await openPage(JSON.parse(${JSON.stringify(JSON.stringify(page))}), window, () => {});`]);
  routes.set('/checks.html', ['text/html', `<!doctype html><output></output>
    <iframe title="Checks" width="636" height="520"></iframe>
    <script type="module" src="/gestures.js"></script>`]);
  routes.set('/gestures.js', ['text/javascript', await readFile(new URL('editor/gestures.js', import.meta.url))]);
}
for (const file of ['js/from-sej.js','js/published.js','js/feature.js','js/operators.js','data/kernels.json']) {
  routes.set('/circuit/sej/' + file, [file.endsWith('.js') ? 'text/javascript' : 'application/json',
    await readFile(resolve(CIRCUIT, 'sej', file))]);
}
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
