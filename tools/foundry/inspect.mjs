// Local, read-only walkthrough in an isolated client. No upstream access or retained inputs in the image.
import { readFileSync } from 'node:fs';
import { webClient, desktopClient } from '../coverage/clients.mjs';
import { bundle } from '../../live-circuit/circuit/estate-foundry/design.mjs';

const client = process.argv[2] ?? 'web';
if (!['web', 'desktop'].includes(client)) throw Error('Expected web or desktop');
const data = bundle(), address = '/circuit/estate-foundry';
const C = client === 'web' ? await webClient({headless: false}) : await desktopClient();
const host = address + '/capture.js', input = '/circuit/__design__/foundry.json';
const script = readFileSync(new URL('../../live-circuit/circuit/estate-foundry/capture.js', import.meta.url), 'utf8');
try {
  await C.context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== C.origin || request.method() !== 'GET') return route.abort();
    if (url.pathname === host) return route.fulfill({ contentType: 'text/javascript', body: script });
    if (url.pathname === input) return route.fulfill({ json: data });
    if (url.pathname.startsWith('/workspace/') || url.pathname === '/events') return;
    return route.continue();
  });
  const done = new Promise(resolve => C.page.once('close', resolve));
  await C.page.goto(C.origin + address);
  await C.page.waitForSelector('#fy');
  await C.page.evaluate(async ({host, input}) => (await import(host)).walk(input), {host, input});
  console.log(client + ' · ' + C.page.url() + ' · Local inspection only. Alt+Right and Alt+Left step through recorded scenes.');
  await done;
} finally { await C.close(); }
