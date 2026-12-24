// The experience playback export, held to the kept evidence of two runs (experience-kept.mjs), each read as the experience
// page reads a retained run. Each run's folder also keeps the export made from those reads at adoption (export.json).
//   For each run the export made again from the reads is the kept one, and the kept one verifies from its sources
//   alone: it reproduces, was made with this checkout's data, and its tie-out is the one recorded in it (a recorded
//   finding is a fact of that run, not a failure). The verifier says so with its exit code.
//   In the playback made from each run's reads, everything a tile or an end panel holds stands inside it, and nothing
//   it holds stands on anything else it holds: its words measured at the vocabulary's advance (how wide a character
//   stands, as a share of its size).
// When the engine or the data changes on purpose, make the kept exports again from the same reads and review the
// difference: node live-circuit/circuit/experience-export.test.mjs --write
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { experienceExport, verifyExport, playbackOf } from './experience-export.js';
import { timelineOf } from './experience-timeline.js';
import { runStage } from './experience-stage.js';
import { valuesOf } from './experience-values.js';
import { RUNS, pageReads, maybe } from './experience-kept.mjs';
import { K } from './experience-data.js';
import { sheets } from './experience-print.js';

const WRITE = process.argv.includes('--write');
const verifier = fileURLToPath(new URL('verify-experience-export.mjs', import.meta.url));
const exitOf = file => new Promise(resolve => execFile(process.execPath, [verifier, file], { maxBuffer: 64 << 20 }, e => resolve(e ? e.code : 0)));

// What a frame holds, each as the box it stands in. A word stands from its x as wide as its characters at the
// vocabulary's advance, and rises four fifths of its size above its line and falls the last fifth below it. A ring's
// glyph or emblem stands within the ring, as one with it.
const boxesIn = (P, f) => {
  const within = (x, y) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
  const rings = P.rings.filter(r => within(r.cx, r.cy)).map(r => ({ what: 'ring', x: r.cx - r.r, y: r.cy - r.r, w: 2 * r.r, h: 2 * r.r }));
  const inRing = g => rings.some(r => g.x >= r.x && g.y >= r.y && g.x + g.size <= r.x + r.w && g.y + g.size <= r.y + r.h);
  return [
    ...P.words.filter(w => within(w.x, w.y)).map(w => ({ what: w.text, x: w.x, y: w.y - w.size * 0.8, w: w.text.length * w.size * K.stage.advance, h: w.size })),
    ...rings,
    ...[...P.glyphs, ...P.marks].filter(g => within(g.x + g.size / 2, g.y + g.size / 2) && !inRing(g)).map(g => ({ what: g.name ?? g.asset, x: g.x, y: g.y, w: g.size, h: g.size })),
  ];
};
const inside = (a, f) => a.x >= f.x - 0.5 && a.y >= f.y - 0.5 && a.x + a.w <= f.x + f.w + 0.5 && a.y + a.h <= f.y + f.h + 0.5;
const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const crowded = P => P.frames.filter(f => ['cx-tile', 'cx-end'].includes(f.class.split(' ')[0])).flatMap(f => {
  const held = boxesIn(P, f), at = `${f.class.split(' ')[0]} at ${f.x},${f.y} (${f.w} wide)`;
  return [
    ...held.filter(a => !inside(a, f)).map(a => `${at}: "${a.what}" stands outside it`),
    ...held.flatMap((a, i) => held.slice(i + 1).filter(b => meet(a, b)).map(b => `${at}: "${a.what}" stands on "${b.what}"`)),
  ];
});

for (const R of RUNS) {
  const short = R.id.slice(0, 8), file = new URL('export.json', R.kept);
  if (WRITE) {
    test(`run ${short}: its export is made again from its kept reads`, async () => {
      const doc = await experienceExport({ ...(await pageReads(R)), at: new Date().toISOString() });
      await writeFile(file, JSON.stringify(doc) + '\n');
    });
    continue;
  }
  const kept = maybe(file);
  test(`run ${short}: print sheets cover the entire drawing and keep panels, tiles and values together`, async () => {
    const stage = (await kept).layers.playback, pages = sheets(stage);
    assert.equal(pages[0].top, 0);
    assert.equal(pages.at(-1).end, Number(stage.box.split(' ').at(-1)));
    for (const [i, page] of pages.entries()) {
      assert.ok(page.end > page.top);
      if (i) assert.equal(page.top, pages[i - 1].end);
    }
    const boxes = [...stage.values, ...stage.frames.filter(f => ['cx-panel', 'cx-tile'].includes(f.class))];
    for (const box of boxes) assert.ok(pages.some(p => p.top <= box.y && p.end >= box.y + box.h));
  });
  let once;
  const made = () => (once ??= kept.then(async was => experienceExport({ ...(await pageReads(R)), at: was?.exported.at ?? new Date().toISOString() })));
  test(`run ${short}: the export made from its kept reads is the kept one`, async () => {
    const was = await kept;
    assert(was, `No kept export for run ${short}: make it with node live-circuit/circuit/experience-export.test.mjs --write`);
    assert.deepEqual(await made(), was);
  });
  test(`run ${short}: each tile and end panel holds its words, and nothing it holds stands on anything else`, async () => {
    assert.equal(typeof K.stage.advance, 'number', 'The vocabulary says how wide a character stands');
    assert.deepEqual(crowded((await made()).layers.playback), []);
  });
  test(`run ${short}: the kept export verifies from its sources alone`, async () => {
    const was = await kept, v = await verifyExport(was);
    assert.equal(v.reproduces, true, 'Every layer is derived again from its sources');
    assert.equal(v.digests, true, "It was made with this checkout's vocabulary and authored contracts");
    assert.equal(v.recorded, true, 'Its tie-out is the one found again');
    assert.equal(await exitOf(fileURLToPath(file)), v.tieOut.tiedOut ? 0 : 1);
  });
  test(`run ${short}: a kept export whose layer was changed does not reproduce`, async () => {
    const was = structuredClone(await kept), at = was.layers.evidence.executions.at(-1);
    at.returned = (at.returned ?? 0) + 1;
    const v = await verifyExport(was);
    assert.equal(v.reproduces, false);
    const changed = join(tmpdir(), `experience-export-${short}-changed-${process.pid}.json`);
    await writeFile(changed, JSON.stringify(was));
    assert.equal(await exitOf(changed), 2);
  });
}

// A run whose own capability is the executive financial report (run 8de5b103 on staging, 2026-12-24) lays the report's
// steps on the run's own track. The kept run 321bffd5 holds that report as a nested execution; standing it as the run's
// root lays the same track from kept evidence. Its Company step holds a panel of facts: every fact is a value at its own
// pointer, as a card's panel lays it, and the stage names no value it cannot read (stage.schema.json: a pointer or a chart).
test('run 321bffd5 re-rooted at its executive report: every fact of a root panel is a value at its own pointer', async () => {
  const reads = await pageReads(RUNS[0]), built = timelineOf(reads.records), T = built.timeline;
  const report = T.executions.find(x => x.capability === 'generate-executive-financial-report');
  const under = new Set([report.key]);
  for (let grew = true; grew;) { grew = false; for (const x of T.executions) if (!under.has(x.key) && under.has(x.parent)) { under.add(x.key); grew = true; } }
  const timeline = { ...T, executions: T.executions.filter(x => under.has(x.key)).map(x => (x.key === report.key ? { ...x, parent: null } : x)) };
  const { M } = playbackOf({ built, circuits: reads.circuits, output: reads.output, at: '2026-12-24T00:00:00.000Z' });
  const stage = runStage(M, timeline, { running: false, elapsed: 0 });
  assert.deepEqual(Object.entries(stage.pointers).filter(([, ref]) => !ref.pointer && !ref.chart).map(([id]) => id), [], 'Every value is read at a pointer or drawn as a chart');
  const facts = M.experiences.get(report.capability).steps.flatMap(s => s.shows ?? []).find(v => v.label === 'Company profile').facts;
  const laid = stage.values.map(v => v.label);
  for (const f of facts) assert.ok(laid.includes(f.label), `The fact "${f.label}" is laid as its own value`);
  assert.doesNotThrow(() => valuesOf(stage, { output: reads.output, built: { ...built, timeline }, at: '2026-12-24T00:00:00.000Z' }));
});
