// The figures a composed page is previewed with (js/evidence-of.js), read as the circuit maintenance design's scripts/evidence.mjs reads
// them: the kept run data/experience.json preview names, its output and its events, here as the page reads them through the published
// reads (the retained API evidence in docs/maintenance/evidence/2026-12-07/experience-preview-run). Each bind's kept value, every call the
// run made with the operation that made it, its depth, its time and its end, and each call's outcome kept inline at the preview's cells.
// Nothing expected is typed here: every value is checked against the run's own output and events.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { evidenceOf, callsOf } from './js/evidence-of.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/experience-preview-run/', import.meta.url);
const gz = async (/** @type {string} */ name) => JSON.parse(gunzipSync(await readFile(new URL(name, EVIDENCE))).toString('utf8'));
const index = JSON.parse(await readFile(new URL('reads.json', EVIDENCE), 'utf8'));
const output = await gz('output.json.gz');
const events = (await gz('events.json.gz')).flatMap((/** @type {any} */ p) => p.events);
const preview = JSON.parse(await readFile(new URL('data/experience.json', import.meta.url), 'utf8')).preview;
const at = (/** @type {any} */ doc, /** @type {string} */ p) => p.split('/').slice(1).reduce((/** @type {any} */ o, k) => (o == null ? undefined : Array.isArray(o) ? o[Number(k)] : o[k]), doc);
const ev = evidenceOf(preview, { output, events, at: '2026-12-07T20:00:00.000Z', through: 'the published reads' });

test('the kept run is the one the preview names, read through the published reads', () => {
  assert.equal(index.runId, preview.run);
  assert.equal(ev.because, null);
  assert.deepEqual(ev.read, { run: preview.run, label: preview.label, at: '2026-12-07T20:00:00.000Z', through: 'the published reads' });
});

test('each bind reads the value its pointer keeps in the run\'s output, once', () => {
  const kept = preview.binds.filter((/** @type {any} */ b) => at(output, b.kept) !== undefined);
  assert(kept.length > 0);
  assert.deepEqual(Object.keys(ev.values).sort(), [...new Set(kept.map((/** @type {any} */ b) => b.kept))].sort());
  for (const b of kept) assert.deepEqual(ev.values[b.kept], at(output, b.kept), b.kept);
});

test('every call the run made is read, with the operation that made it, its parent, its time and the end it reached', () => {
  const invoked = events.filter((/** @type {any} */ e) => e.kind === 'nested-capability-invocation.v1');
  assert.equal(ev.calls.length, invoked.length);
  const calls = callsOf(events);
  ev.calls.forEach((/** @type {any} */ c, /** @type {number} */ i) => {
    const e = invoked[i], p = e.payload;
    assert.equal(c.capability, p.capabilityId);
    assert.equal(c.by, String(p.invokingCellId ?? '').replace(/^cell:[a-z]+:/, '').split('.').slice(-1)[0] || null);
    const back = events.find((/** @type {any} */ r) => r.kind === 'execution-outcome-returned.v1' && r.payload.rootExecutionId === p.rootExecutionId);
    assert.equal(c.ms, back ? Math.max(0, Date.parse(back.at) - Date.parse(e.at)) : null);
    assert.equal(c.variant, back ? back.payload.outcomeVariant ?? back.payload.disposition : null);
    const parent = invoked.findIndex((/** @type {any} */ x) => x.payload.rootExecutionId === p.parentRootExecutionId);
    assert.equal(c.parent, parent >= 0 ? parent : null);
    assert.equal(c.depth, calls[i].depth);
  });
});

test('each call\'s outcome kept inline at the preview\'s cells is read as it was kept', () => {
  assert(ev.kept.length > 0);
  for (const k of ev.kept) {
    const c = ev.calls[k.call];
    assert.equal(k.capability, c.capability);
    assert(preview.cells.includes(k.cell));
    const root = events.filter((/** @type {any} */ e) => e.kind === 'nested-capability-invocation.v1')[k.call].payload.rootExecutionId;
    assert(events.some((/** @type {any} */ e) => e.payload?.rootExecutionId === root && String(e.payload.cellId).split('.').slice(-1)[0] === k.cell && JSON.stringify(e.payload.outcomeShape?.payload) === JSON.stringify(k.outcome)));
  }
});

test('with no output read, nothing is read, and it says why', () => {
  const none = evidenceOf(preview, { output: null, events: [], at: 'x', through: 'y', because: 'The run could not be read.' });
  assert.deepEqual(none, { read: null, because: 'The run could not be read.', values: {}, calls: [], kept: [] });
});
