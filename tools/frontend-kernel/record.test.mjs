// The recorder's retained-input producer. An argument too large to inline is named, not dropped:
// the config says which committed evidence that argument must equal, the row carries the reference,
// and retained.mjs turns it into a $retainedInput digest for the stored document.
//
// Each case runs the recorder in a child process, because SFX_FRONTEND_RECORD is read once at
// preload and the config is cached for the life of the process.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bindInputs, resolveInputs } from './retained.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// Committed evidence, large enough that the recorder drops it unless it is named: a scene deck of
// 3,644 nodes at depth 9 whose embedded artwork also trips the opaque-token heuristic.
const EVIDENCE = 'docs/replay-timing-fidelity/scene.json';
const deck = JSON.parse(fs.readFileSync(path.join(root, EVIDENCE), 'utf8'));
const reference = { file: EVIDENCE, keys: [] };

const workspace = path.join(root, 'artifacts/record-test');
fs.rmSync(workspace, { recursive: true, force: true });
fs.mkdirSync(workspace, { recursive: true });

// A real registered module with a plain-JSON export, called with the evidence itself.
const entry = path.join(workspace, 'entry.mjs');
fs.writeFileSync(entry, [
  "import fs from 'node:fs';",
  "import { scenarioCaller } from '../../live-circuit/circuit/execution-cursor.js';",
  `const deck = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(root, EVIDENCE))}, 'utf8'));`,
  'scenarioCaller(deck, { cellId: null, parentCellId: null });',
].join('\n'));

/** Run the entry under a config, and return the rows it journalled. */
function rows(name, retained) {
  const prefix = `artifacts/record-test/${name}`;
  const settings = path.join(workspace, `${name}.json`);
  fs.writeFileSync(settings, JSON.stringify({
    tests: [path.relative(root, entry).split(path.sep).join('/')],
    output: prefix,
    targets: { 'execution-cursor.js': { scenarioCaller: retained ? { retained: { 0: reference } } : {} } },
  }));
  execFileSync(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', entry],
    { cwd: root, env: { ...process.env, SFX_FRONTEND_RECORD: settings }, stdio: 'pipe' });
  return fs.readdirSync(workspace).filter(f => f.startsWith(`${name}.`) && f.endsWith('.jsonl'))
    .flatMap(f => fs.readFileSync(path.join(workspace, f), 'utf8').split(/\r?\n/).filter(Boolean))
    .map(line => JSON.parse(line));
}

test('an argument over the snapshot caps is dropped when nothing names it', () => {
  assert.deepEqual(rows('plain', false), [], 'The deck exceeds 256 nodes and depth 7, so no row is written');
});

test('a named argument is kept whole, and the row carries the reference it was checked against', () => {
  const kept = rows('pinned', true);
  assert.equal(kept.length, 1);
  const [row] = kept;
  assert.equal(row.export, 'scenarioCaller');
  assert.equal(row.file, 'execution-cursor.js');
  assert.deepEqual(row.args[0], deck, 'The pinned argument is kept whole, not summarised');
  assert.deepEqual(row.args[1], { cellId: null, parentCellId: null });
  assert.equal(row.retained.length, 1);
  assert.equal(row.retained[0].file, EVIDENCE);
  assert.deepEqual(row.retained[0].keys, []);
  assert.match(row.retained[0].hash, /^sha256:[0-9a-f]{64}$/);
});

test('the row the producer writes is what retained.mjs consumes, and it round-trips', () => {
  const [row] = rows('bound', true);
  const evidence = {
    scenario: { calls: [{ name: row.export, from: row.test, args: row.args, result: row.result }] },
    fixtures: [{ id: 'one', given: { deck: row.args[0] } }],
  };
  const bound = bindInputs(evidence, row.retained);
  assert.deepEqual(bound.scenario.calls[0].args[0], { $retainedInput: row.retained[0].hash },
    'The stored document holds the digest, never the value');
  assert.deepEqual(bound.fixtures[0].given.deck, { $retainedInput: row.retained[0].hash });
  assert.equal(bound.retained.length, 1);
  assert.deepEqual(resolveInputs(bound), evidence, 'The reference resolves back to exactly what was recorded');
});

test('evidence beside its record is addressable, so a reference need not be nested under evidence/', () => {
  // docs/replay-timing-fidelity/scene.json predates the docs/<slug>/evidence/ convention and is the
  // retained input the acceptance programs already run against.
  const bound = bindInputs({ scenario: { calls: [{ args: [deck] }] }, fixtures: [] }, [reference]);
  assert.deepEqual(resolveInputs(bound), { scenario: { calls: [{ args: [deck] }] }, fixtures: [] });
  assert.throws(() => bindInputs({ scenario: { calls: [{ args: [deck] }] }, fixtures: [] },
    [{ file: 'docs/../package.json', keys: [] }]), 'A path outside docs/<slug>/ is refused');
});
