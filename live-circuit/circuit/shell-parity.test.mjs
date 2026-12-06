// The parity check of the web and desktop apps (sfx-website design sfx-platform-web-desktop-application-parity at
// 566d6a7f): what each app's real pages showed of the one navigation, as the observation helper
// (tools/live-circuit/parity-record.mjs) recorded it from the deployed web app and the desktop app under the observed
// contract, held to what the navigation says, cell by cell: 102 cells in each app, 204 in all. A cell that drifts or is
// missing fails, named with what the navigation says and what the page showed. The recordings are retained evidence
// (docs/app-parity/observed/<client>.json); recording again after a change is how a change reaches them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { problems } from './contract-check.js';
import { OBSERVED, expectedOf, cellsOf, subjectOf } from './shell-parity.mjs';

const read = async at => JSON.parse(await readFile(at, 'utf8'));
const nav = await read(new URL('./shell/data/navigation.json', import.meta.url));
const contract = await read(new URL('./shell/contracts/observed.schema.json', import.meta.url));
const recorded = client => read(new URL(`../../docs/app-parity/observed/${client}.json`, import.meta.url));

test('the subject a page is titled by comes from its address', () => {
  const [explorer, experience] = OBSERVED;
  assert.equal(subjectOf(explorer, explorer.address), explorer.subject);
  assert.equal(subjectOf(experience, '/circuit/experience?capability=x&run=cec8b1a5-0000-4000-8000-000000000000'), 'Run cec8b1a5');
});

for (const client of ['web', 'desktop']) test(`every cell holds in the ${client} app's observed pages, 102 cells`, async () => {
  const record = await recorded(client);
  assert.deepEqual(problems(contract, record), []);
  assert.equal(record.client, client);
  const cells = OBSERVED.flatMap(o => {
    const page = record.pages[o.id], facts = Object.fromEntries(Object.entries(page.facts).map(([k, f]) => [k, f.value]));
    return cellsOf(expectedOf(nav, o, subjectOf(o, page.address)), facts).map(c => ({ page: o.id, ...c }));
  });
  const failing = cells.filter(c => c.state === 'drifts' || c.state === 'missing')
    .map(c => `${c.page} ${c.fact} ${c.state}: the navigation says ${JSON.stringify(c.expected)}, the page showed ${JSON.stringify(c.value)}`);
  assert.deepEqual(failing, [], `${record.read}\n${failing.join('\n')}`);
  assert.equal(cells.filter(c => c.state === 'holds').length, 102);
});
