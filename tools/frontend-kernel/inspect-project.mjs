// Project code's local inspection: the design's scenes, kept as design evidence, walked beat by beat in this checkout's own client
// (the web image on its own gateway, or the desktop app), its window in sight. Read-only and isolated: the page is handed the scenes
// through its capture module, every read of the workspace is held unanswered, and nothing reaches an API host. No run is admitted.
//   node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/inspect-project.mjs [web|desktop] [scene] [beat]     Alt+Right and Alt+Left step through the scenes; close the window to end.
import { readFileSync } from 'node:fs';
import { webClient, desktopClient } from '../coverage/clients.mjs';
import { bundle } from '../../live-circuit/circuit/agent/frontend/resolution-design.mjs';

const client = process.argv[2] ?? 'web';
if (!['web', 'desktop'].includes(client)) throw Error('Expected web or desktop');
const data = bundle();
const address = data.surface.address.replace('{project}', encodeURIComponent(data.project.id)).replace('{view}', data.surface.views[0].id);
const C = client === 'web' ? await webClient({ headless: false }) : await desktopClient();
const host = '/circuit/agent/project-capture.js', input = '/circuit/__design__/project-code.json';
const script = readFileSync(new URL('../../live-circuit/circuit/agent/project-capture.js', import.meta.url), 'utf8');
try {
  await C.context.route('**/*', (route) => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== C.origin || request.method() !== 'GET') return route.abort();
    if (url.pathname === host) return route.fulfill({ contentType: 'text/javascript', body: script });
    if (url.pathname === input) return route.fulfill({ json: data });
    // Every read of the workspace is held unanswered: the page reads nothing and admits nothing.
    if (url.pathname.startsWith('/workspace/') || url.pathname === '/events') return;
    return route.continue();
  });
  const done = new Promise((resolve) => C.page.once('close', resolve));
  const target = new URL(address, C.origin);
  const args = { host, input, scene: process.argv[3], beat: process.argv[4] };
  async function mount(reload) {
    const current = new URL(C.page.url());
    if (current.origin !== target.origin || current.pathname !== target.pathname ||
        current.searchParams.get('project') !== data.project.id) return;
    await C.page.waitForSelector('.ca-root');
    await C.page.evaluate(async ({ host, input, scene, beat, view }) => (await import(host)).walk(input, scene, beat, view),
      { ...args, view: reload ? current.searchParams.get('view') : null });
  }
  await C.page.goto(target.href);
  await mount(false);
  C.page.on('load', () => mount(true).catch(error => console.error(error.message)));
  console.log(`${client} · ${C.page.url()} · Local inspection only. Alt+Right and Alt+Left step through the kept scenes; close the window to end.`);
  await done;
} finally { await C.close(); }
