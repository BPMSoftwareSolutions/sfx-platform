// The experience playback export, held to the kept evidence of two runs (experience-kept.mjs), each read as the experience
// page reads a retained run. Each run's folder also keeps the export made from those reads at adoption (export.json).
//   For each run the export made again from the reads is the kept one, and the kept one verifies from its sources
//   alone: it reproduces, was made with this checkout's data, and its tie-out is the one recorded in it (a recorded
//   finding is a fact of that run, not a failure). The verifier says so with its exit code.
// When the engine or the data changes on purpose, make the kept exports again from the same reads and review the
// difference: node live-circuit/circuit/experience-export.test.mjs --write
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { experienceExport, verifyExport } from './experience-export.js';
import { RUNS, pageReads, maybe } from './experience-kept.mjs';

const WRITE = process.argv.includes('--write');
const verifier = fileURLToPath(new URL('verify-experience-export.mjs', import.meta.url));
const exitOf = file => new Promise(resolve => execFile(process.execPath, [verifier, file], { maxBuffer: 64 << 20 }, e => resolve(e ? e.code : 0)));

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
  test(`run ${short}: the export made from its kept reads is the kept one`, async () => {
    const was = await kept;
    assert(was, `No kept export for run ${short}: make it with node live-circuit/circuit/experience-export.test.mjs --write`);
    const doc = await experienceExport({ ...(await pageReads(R)), at: was.exported.at });
    assert.deepEqual(doc, was);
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
