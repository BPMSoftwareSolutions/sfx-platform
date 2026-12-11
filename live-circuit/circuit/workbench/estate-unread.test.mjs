// In the estate before every circuit is read: the page stands once the run is read and fills each circuit in as it
// arrives (js/page.js), and one whose reads were refused stays unread. A chip whose circuit is not read says so; it
// never says how the run matched a circuit no one read. Over the design's estate (docs/maintenance/design/
// workbench.json.gz, design reference for these tests only), through the platform's own engine and words (W).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W } from './js/data.js';
import { initial, popupOf } from './js/app.js';
import { drawEstate } from './js/estate.js';
import { fill } from '../sej/js/model.js';
import { loadEngine } from './js/panels.js';

const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));
const D = { ...design, ...W, mcp: design.mcp, review: { ...design.review, checks: W['review-checks'] } };
await loadEngine(D);

/** The estate with one circuit taken out (not read yet) or drawn empty with its reads refused. @param {string} cap @param {boolean} refused */
function without(cap, refused) {
  const S = initial(D, {});
  const circuits = { ...S.E.circuits };
  if (refused) circuits[cap] = { ...circuits[cap], operations: [], then: { variants: [], named: [] }, unread: { '/': 'details-unavailable' } };
  else delete circuits[cap];
  return { ...S, E: { ...S.E, circuits } };
}
/** One chip's drawing. @param {string} svg @param {string} cap */
const chipOf = (svg, cap) => {
  const at = svg.indexOf(`data-t="chip:${cap}"`);
  return svg.slice(svg.lastIndexOf('<g ', at), svg.indexOf('</g>', svg.indexOf('class="chip-end"', at)));
};

for (const refused of [false, true]) {
  test(`a chip whose circuit is ${refused ? 'refused' : 'not read yet'} says it is not read, not how the run matched it`, () => {
    const S0 = initial(D, {});
    const cap = S0.history.estate.cap;
    const S = without(cap, refused);
    const { svg } = drawEstate(S, D);
    const chip = chipOf(svg, cap);
    assert.match(chip, /class="chip end-unread"/);
    assert.ok(chip.includes(fill(W.surface.estate.ends.unread, { id: S.history.estate.outcome.id })), chip.slice(-400));
    for (const end of Object.keys(W.surface.estate.ends).filter((e) => e !== 'unread')) assert.ok(!chip.includes(fill(W.surface.estate.ends[end], { id: S.history.estate.outcome.id })), end);
    const pop = popupOf(S, D, `chip:${cap}`);
    assert.ok(pop.includes(W.surface.popup.unreadCircuit));
    assert.ok(!pop.includes(W.surface.popup.notDeclared) && !pop.includes(W.surface.popup.shape));
    // Every other chip is drawn as its circuit was read.
    const other = drawEstate(S0, D).svg;
    assert.ok(!/end-unread/.test(other));
  });
}
