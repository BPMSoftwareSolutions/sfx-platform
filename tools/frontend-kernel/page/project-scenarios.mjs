// Project code's scenarios (docs/frontend-kernel/project-scenarios.md), checked in a visible signed-in client by the controls a person uses.
// It opens Coding agent › Frontend kernel › Project code and the project's code in the shell's list, and presses Run circuit where the board
// has no circuit yet, which admits the project's reading. With --propose it presses Propose scenarios (beside the circuits, or in the
// cell's tools where the project keeps scenarios), which admits one run of propose-project-scenarios and keeps its answer as an edit of
// the project. Then, for each scenario
// in the picker, it presses Run fixtures and reads what the cell says of each outcome variant and each fixture, as the person sees it:
// each fixture runs in the preview's frame, one at a time. It never presses Accept or Reject: those are the person's.
// It fails if the page sends anything but the reading, the proposal and the edit that keeps it.
//   node tools/frontend-kernel/page/project-scenarios.mjs desktop [--project <id>] [--propose]
//   node tools/frontend-kernel/page/project-scenarios.mjs web [local|origin] [--project <id>] [--propose]
// Leave the window alone while it runs. It prints one line per step and exits 1 when a step does not hold.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openClient, openProject, stagingToken } from './client.mjs';

const root = new URL('../../../', import.meta.url);
const args = process.argv.slice(2), take = (/** @type {string} */ f) => { const i = args.indexOf(f); return i >= 0 ? args.splice(i, f === '--project' ? 2 : 1).at(-1) : null; };
const project = take('--project') ?? 'f6180f81-a232-3d96-fcf1-87a678e95529', propose = take('--propose') !== null;
const [client, given] = args;
if (!['web', 'desktop'].includes(client)) throw new Error('Expected web or desktop');
const Ws = JSON.parse(await readFile(new URL('live-circuit/circuit/agent/frontend/data/ide.json', root), 'utf8')).scenarios;
const ALLOWED = new Set(['parse-frontend-syntax', 'propose-project-scenarios', 'send-agent-message']);

const { page, origin, source, close } = await openClient(/** @type {'web' | 'desktop'} */ (client), given, stagingToken(), 'project-scenarios');
/** @type {{ step: string, holds: boolean }[]} */
const results = [];
/** @param {string} step @param {boolean} holds @param {any} [seen] */
const say = (step, holds, seen = {}) => { results.push({ step, holds }); console.log(JSON.stringify({ step, holds, ...seen })); };
/** Every request that isn't a read: its path and the command an admission names, never its input. */
const writes = /** @type {{ what: string, subject: string | null }[]} */ ([]);
/** The proposal's own run: what was asked (kept beside the check's other evidence, never printed) and the run that answered. */
const proposal = /** @type {{ request: any, run: string | null }} */ ({ request: null, run: null });
page.on('request', (r) => {
  if (r.method() === 'GET' || /\/workspace\/session$/.test(r.url())) return;
  let body = null; try { body = JSON.parse(r.postData() ?? 'null'); } catch { /* not JSON */ }
  writes.push({ what: `${r.method()} ${new URL(r.url()).pathname}`, subject: body?.subject ?? null });
  if (body?.subject === 'propose-project-scenarios') proposal.request = body.input;
});
page.on('response', async (r) => {
  if (r.request().method() !== 'POST' || !/\/workspace\/runs$/.test(new URL(r.url()).pathname)) return;
  try { const subject = JSON.parse(r.request().postData() ?? 'null')?.subject; if (subject === 'propose-project-scenarios') proposal.run = (await r.json())?.runId ?? null; } catch { /* a body the page reads */ }
});

const board = page.locator('.fk-idboard');
/** What the cell says: each outcome variant with its standing, and each fixture with what it proves and what each expectation saw. */
const cell = () => page.evaluate(() => ({
  scenario: document.querySelector('.fk-idscn [data-t^="scn:"].on')?.textContent?.trim() ?? null,
  identity: document.querySelector('.fk-sc-id')?.textContent?.trim() ?? null,
  variants: [...document.querySelectorAll('.fk-sc-v')].map((li) => ({ label: li.querySelector('.fk-sc-vh b')?.textContent?.trim(), says: li.querySelector('.fk-sc-vh')?.textContent?.replace(/\s+/g, ' ').trim() })),
  fixtures: [...document.querySelectorAll('.fk-sc-f')].map((li) => ({ label: li.querySelector('.fk-sc-fh b')?.textContent?.trim(), head: li.querySelector('.fk-sc-fh')?.textContent?.replace(/\s+/g, ' ').trim(),
    rows: [...li.querySelectorAll('.fk-sc-rows li')].map((r) => ({ holds: r.classList.contains('is-held'), says: r.textContent?.replace(/\s+/g, ' ').trim() })) })),
}));

try {
  await openProject(page, origin, project);
  await board.waitFor({ timeout: 120000 });
  // The preview runs the revision only once it is read: Run circuit reads the draft and runs it, as a person would.
  await page.locator('[data-t="run:go"]').first().click();
  say('Run circuit pressed', true, { source, project });
  const scenarios = page.locator('.fk-idscn');
  // Either the project keeps scenarios and opens on a cell, or the circuits are drawn beside Propose scenarios.
  await Promise.race([scenarios.waitFor({ timeout: 300000 }), board.locator('.fk-cam > svg[viewBox]').waitFor({ timeout: 300000 })]);
  // With --propose, Propose scenarios is pressed where it stands: beside the circuits, or in the cell's tools, where a new proposal replaces
  // what was only proposed and keeps what the person accepted.
  if (!(await scenarios.count()) || propose) {
    const offered = board.locator('[data-t="sca:propose"]');
    await offered.waitFor({ timeout: 60000 }).catch(() => {});
    say('Propose scenarios is offered: the active catalogue serves propose-project-scenarios', await offered.count() > 0,
      { why: await offered.count() ? null : await board.locator(`button[disabled][aria-label="${Ws.propose}"]`).first().getAttribute('title').catch(() => null) });
    if (!propose) throw new Error('The project keeps no scenarios: run again with --propose to press Propose scenarios');
    const began = Date.now();
    await offered.first().click();
    // The page looks at the revision in a fresh preview frame, then asks; it says it is proposing until the answer is kept or refused.
    const busy = board.locator('.fk-sc-busy'), failed = board.locator('.fk-sc-fail[role="alert"]');
    await busy.first().waitFor({ timeout: 30000 }).catch(() => {});
    await page.waitForFunction(() => !document.querySelector('.fk-idboard .fk-sc-busy'), null, { timeout: 600000 });
    await Promise.race([scenarios.waitFor({ timeout: 60000 }), failed.waitFor({ timeout: 60000 })]).catch(() => {});
    const why = await failed.count() ? await failed.first().textContent() : null;
    say('the proposal is kept and opens on a scenario', !why && await scenarios.count() > 0, { run: proposal.run, seconds: Math.round((Date.now() - began) / 1000), why });
    if (proposal.request) {
      const file = fileURLToPath(new URL(`artifacts/frontend-kernel/project-scenarios/${proposal.run ?? 'unanswered'}.request.json`, root));
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify({ run: proposal.run, request: proposal.request }));
    }
    if (why) throw new Error(why);
  }
  const ids = await board.locator('[data-t^="scn:"]').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-t')));
  say('the scenarios are picked from the cell', ids.length > 0, { scenarios: ids.length });
  // Each circuit no scenario names is a row of its own: where it stands in the code, never a circuit's id at this altitude.
  const left = await page.evaluate(() => [...document.querySelectorAll('.fk-idboard .fk-sc-left li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim() ?? ''));
  say('each circuit no scenario names is told apart by its place in the code', left.length > 0 && new Set(left).size === left.length && !left.some((r) => /src-[a-z]+-/.test(r)),
    { rows: left.length, first: left.slice(0, 3) });
  for (const id of ids) {
    await board.locator(`[data-t="${id}"]`).first().click();
    const run = board.locator('[data-t="scfx:run"]');
    await run.waitFor({ timeout: 120000 }).catch(() => {});
    if (!(await run.count())) { say(`${id}: Run fixtures is offered`, false, await cell()); continue; }
    await run.first().click();
    // While fixtures run the button is drawn waiting; it is offered again once the last has reported.
    await page.waitForFunction(() => !document.querySelector('.fk-idscn [data-t="scfx:run"]'), null, { timeout: 10000 }).catch(() => {});
    await run.waitFor({ timeout: 600000 });
    const seen = await cell();
    say(`${id}: its fixtures ran in the preview`, seen.fixtures.every((f) => f.rows.length > 0), seen);
  }
} catch (e) {
  say('the check ran to its end', false, { error: String(/** @type {any} */ (e)?.message ?? e).split('\n')[0] });
  const shot = fileURLToPath(new URL(`artifacts/frontend-kernel/project-scenarios/${client}-failed.png`, root));
  await mkdir(dirname(shot), { recursive: true });
  await page.screenshot({ path: shot }).catch(() => {});
} finally {
  const stray = writes.filter((w) => !w.subject || !ALLOWED.has(w.subject));
  say('the page sent only the reading, the proposal and the edit that keeps it', stray.length === 0, { writes: writes.map((w) => `${w.what} ${w.subject ?? ''}`.trim()) });
  await close();
}
const held = results.filter((r) => r.holds).length;
console.log(JSON.stringify({ source, held, of: results.length }));
process.exitCode = held === results.length ? 0 : 1;
