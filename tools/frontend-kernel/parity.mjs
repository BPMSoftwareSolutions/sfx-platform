// @ts-check
/**
 * Parity, run in a real browser: each converted file's original (the console's own file, imported as the console imports it) and its SEJ
 * run by the frontend kernel, side by side in one headless Chrome page (live-circuit/circuit/kernel/parity.html) served exactly as the
 * clients serve it (web-assets.mjs), on the module's examples, driven the same way:
 *   - a view module's tree, links and buttons pressed with the browser's own mouse on each side in turn;
 *   - a machine module's methods called with the same time and the same timer ids handed to both.
 * After every action it compares what each side drew (the region's markup), what each handed out of its ports, its timers and every
 * fault. Each revision of the SEJ the scene writes is run, so the first reading's real differences are kept beside the mended one's. The
 * results are kept by the digests of the file and of each revision's sources (stale when either changes), with the input each example
 * ran on, so the bench can open it again from what the client serves.
 *
 *   node tools/frontend-kernel/parity.mjs [module ...]     default: every module in kernel/modules
 *   → live-circuit/circuit/kernel/parity/<module>.json
 *   node tools/frontend-kernel/parity.mjs --serve [port]   serves the clients' files at http://127.0.0.1:<port> (default 4791) and prints the
 *                                                          bench's address for each example, for a person to open; runs nothing
 */
import fs from 'node:fs';
import { beginLocal } from '../verification/attempt-log.mjs';
import http from 'node:http';
import path from 'node:path';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, KERNEL, modules, moduleOf, revisionsOf, exampleOf, hostsOf, text } from './compose.mjs';

const args = process.argv.slice(2), serve = args.includes('--serve');
const ids = serve ? [] : args.length ? args : modules();
const hostsDigest = sha256(text(path.join(KERNEL, 'js/hosts.js')));
const kernelDigest = sha256(text(path.join(KERNEL, 'js/kernel.js')));
const KS = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'sej/data/kernels.json'), 'utf8'));
const { K, contracts } = hostsOf(hostsDigest);
// Each host provider's profile as the kernels document pins it; parity never runs hosts whose code is not the code the profile names.
const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, KS.profiles[h.id]]));
const stale = Object.values(profiles).filter((p) => p?.digest !== hostsDigest);
if (stale.length) throw new Error(`sej/data/kernels.json pins hosts.js at another digest than ${hostsDigest}: write its profiles again`);

/** The first place two texts part, with a little of each around it. @param {string} a @param {string} b */
function parting(a, b) {
  if (a === b) return null;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 80);
  return { at: i, a: a.slice(from, i + 160), b: b.slice(from, i + 160) };
}

// The client's files, exactly as both clients serve them, and nothing else.
const server = http.createServer((req, res) => {
  const asset = CIRCUIT_FILES.get(new URL(req.url ?? '/', 'http://local').pathname);
  if (!asset || !fs.existsSync(path.join(CIRCUIT, asset[0]))) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': asset[1], 'cache-control': 'no-store' });
  if (asset[2]) return res.end(asset[2]);
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
});
await new Promise((r) => server.listen(serve ? Number(args.find((a) => /^\d+$/.test(a)) ?? 4791) : 0, '127.0.0.1', () => r(undefined)));
const origin = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
if (serve) {
  for (const id of modules()) moduleOf(id).examples.forEach((/** @type {any} */ ex, /** @type {number} */ e) => console.log(`${origin}/circuit/kernel/parity.html?module=${id}&example=${e}   ${ex.label}`));
  await new Promise(() => {});
}
const { chromium } = await import('../../desktop/node_modules/playwright/index.mjs');
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const id of ids) {
    const m = moduleOf(id);
    const copy = fs.readFileSync(path.join(CIRCUIT, m.copy), 'utf8');
    const kind = m.original.kind ?? 'view';
    const revisions = [];
    for (const rev of revisionsOf(id)) {
      const finish = beginLocal('parity', m.file, { original:sha256(copy), revision:rev.digest });
      const examples = [];
      try {
      for (const [e, ex] of m.examples.entries()) {
        const input = exampleOf(id, e);
        const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
        /** @type {string[]} */
        const errors = [];
        page.on('pageerror', (err) => errors.push(String(err.message)));
        page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
        await page.goto(`${origin}/circuit/kernel/parity.html`);
        await page.waitForFunction('window.P && true', null, { timeout: 20000 });
        const { original, app } = rev;
        const job = { kind, original: `/circuit/${m.copy}`, call: original.call, construct: original.construct, args: original.open ?? [], out: original.out ?? {}, region: original.region, stateAt: original.state, throws: original.throws ?? {}, app, sources: rev.sources, profiles, contracts, example: kind === 'view' ? input.data : null };
        await page.evaluate(`P.load(${JSON.stringify(job)})`);
        const steps = [];
        for (const a0 of ex.actions) {
          // A machine's load step is handed the timeline the example names, as it was composed when the evidence was kept.
          const a = a0.method === 'new' ? { ...a0, with: { ...a0.with, timeline: input.timeline } } : a0;
          const pressed = { a: true, b: true };
          if (a.do === 'open') await page.evaluate('P.open()');
          else if (a.method || a.get) await page.evaluate(`P.call(${JSON.stringify(a)})`);
          else if (a.do === 'fire') await page.evaluate(`P.fire(${JSON.stringify(a)})`);
          else {
            for (const side of /** @type {const} */ (['a', 'b'])) {
              const at = await page.evaluate(`P.where(${JSON.stringify(side)}, ${JSON.stringify(a)})`);
              pressed[side] = !!at;
              if (!at) continue;
              await page.mouse.move(at.x, at.y);
              await page.mouse.down();
              await page.mouse.up();
              await sleep(60);
            }
          }
          await page.waitForFunction('P.settled()', null, { timeout: 5000 });
          await sleep(40);
          const s = await page.evaluate('P.snapshot()');
          const drew = parting(s.a ?? '', s.b ?? ''), out = parting(JSON.stringify(s.outA), JSON.stringify(s.outB)), timers = parting(JSON.stringify(s.timersA), JSON.stringify(s.timersB));
          const same = !drew && !out && !timers && pressed.a && pressed.b && !s.faults.length && !s.href;
          steps.push({ action: a0, same, pressed, drew: { a: sha256(s.a ?? ''), b: sha256(s.b ?? ''), parting: drew }, out: { a: s.outA, b: s.outB, parting: out }, ...(s.timersA.length || s.timersB.length ? { timers: { a: s.timersA, b: s.timersB, parting: timers } } : {}), faults: s.faults, followedHref: s.href });
        }
        if (errors.length) steps.push({ errors });
        examples.push({ label: ex.label, input: kind === 'view' ? input.data : { timeline: input.timeline }, holds: steps.every((x) => x.same) && !errors.length, steps });
        await page.close();
      }
      revisions.push({ n: rev.n, ...(rev.again ? { again: true } : {}), beat: rev.beat, digest: rev.digest, holds: examples.every((x) => x.holds), examples });
      } catch (error) {
        finish('failed', { points:examples.length });
        throw error;
      }
      finish(!examples.length ? 'incomplete' : revisions.at(-1).holds ? 'matched' : 'different', {
        points:examples.length, inputs:sha256(JSON.stringify(examples.map(x => x.input))), candidate:rev.digest });
      console.log(`${id} revision ${rev.n} (${rev.beat}): ${examples.map((x) => `${x.label}: ${x.holds ? 'same' : `differs at step ${x.steps.findIndex((s) => !s.same) + 1} of ${x.steps.length}`}`).join('; ')}`);
    }
    if (!revisions.filter((x) => !x.again).at(-1)?.holds || revisions.some((x) => x.again && !x.holds)) process.exitCode = 1;
    const out = { $schema: '../contracts/parity.schema.json', module: id, file: m.file, copy: { path: m.copy, digest: sha256(copy), bytes: Buffer.byteLength(copy) }, hosts: hostsDigest, kernel: kernelDigest, ran: new Date().toISOString(), browser: `Chromium ${browser.version()}, headless`, revisions };
    fs.mkdirSync(path.join(KERNEL, 'parity'), { recursive: true });
    fs.writeFileSync(path.join(KERNEL, `parity/${id}.json`), JSON.stringify(out, null, 1) + '\n');
  }
} finally {
  await browser.close();
  server.close();
}
