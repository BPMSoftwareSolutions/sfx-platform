// Exercise the page's preserved drawing in Chromium with two real retained drawings.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '../../desktop/node_modules/playwright/index.mjs';
import { RUNS, keptReads } from '../../live-circuit/circuit/experience-kept.mjs';
import { runCircuits } from '../../live-circuit/circuit/workbench/js/run-circuits.js';
import { W } from '../../live-circuit/circuit/workbench/js/data.js';

const drawings = await Promise.all(RUNS.map(async r => (await runCircuits(await keptReads(r), r.id, W)).svg));
const module = await readFile(new URL('../../live-circuit/circuit/workbench/js/morph.js', import.meta.url), 'utf8');
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async ({ module, drawings }) => {
    const { morph, paintOnce } = await import(URL.createObjectURL(new Blob([module], { type: 'text/javascript' })));
    let parses = 0;
    function tick(time, svg) {
      morph(document.body, '<time>' + time + '</time><div data-t="drawing" data-preserve-children></div>');
      const box = document.querySelector('[data-preserve-children]');
      paintOnce(box, svg, source => { parses++; return source; });
      return box.querySelector('svg');
    }
    const first = tick(0, drawings[0]);
    const start = performance.now();
    for (let i = 1; i <= 40; i++) if (!first || tick(i, drawings[0]) !== first) throw Error('Drawing replaced on tick');
    const elapsedMs = performance.now() - start, unchangedParses = parses - 1;
    const changed = tick(41, drawings[1]);
    return { ticks: 40, unchangedParses, elapsedMs, changedReplaced: !!changed && changed !== first, parses };
  }, { module, drawings });
  assert.equal(result.unchangedParses, 0);
  assert.equal(result.changedReplaced, true);
  assert.equal(result.parses, 2);
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
