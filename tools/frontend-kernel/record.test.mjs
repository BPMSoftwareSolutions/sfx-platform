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

// Capture is the step past the pin: a large argument that equals no committed file is written into
// the evidence folder the config names, content-addressed, and referenced the same way. The secret
// heuristics stay on for it, because the value is not yet in the repository.
const keeping = path.join(root, 'docs/frontend-kernel/evidence/record-test');
const cleanKeeping = () => {
  fs.rmSync(keeping, { recursive: true, force: true });
  const parent = path.dirname(keeping);
  if (fs.existsSync(parent) && !fs.readdirSync(parent).length) fs.rmSync(parent, { recursive: true });
};

// A value well past the snapshot caps that holds no token, address or long string: what a capture
// may keep. The deck above is the opposite case, and the heuristics refuse it.
const plainEntry = path.join(workspace, 'plain-entry.mjs');
const plainValue = { rows: Array.from({ length: 120 }, (_, i) => ({ at: i, word: 'row ' + i, on: i % 2 === 0 })) };
fs.writeFileSync(plainEntry, [
  "import { scenarioCaller } from '../../live-circuit/circuit/execution-cursor.js';",
  `const value = ${JSON.stringify(plainValue)};`,
  'scenarioCaller(value, { cellId: null, parentCellId: null });',
].join('\n'));

// A capture exists for a value the inline caps turn away, so its row has to survive the row budget
// too. This one is past 8 KiB, the budget a recording with no retained pin runs under.
const wideEntry = path.join(workspace, 'wide-entry.mjs');
const wideValue = { rows: Array.from({ length: 400 }, (_, i) => ({ at: i, word: 'row number ' + i, on: i % 2 === 0 })) };
fs.writeFileSync(wideEntry, [
  "import { scenarioCaller } from '../../live-circuit/circuit/execution-cursor.js';",
  `const value = ${JSON.stringify(wideValue)};`,
  'scenarioCaller(value, { cellId: null, parentCellId: null });',
].join('\n'));

/** Run an entry with a capture config, and return its rows with the files it wrote. */
function captured(name, argument, from = entry) {
  cleanKeeping();
  fs.mkdirSync(keeping, { recursive: true });
  const settings = path.join(workspace, `${name}.json`);
  fs.writeFileSync(settings, JSON.stringify({
    tests: [path.relative(root, from).split(path.sep).join('/')],
    output: `artifacts/record-test/${name}`,
    evidence: 'docs/frontend-kernel/evidence/record-test',
    targets: { 'execution-cursor.js': { scenarioCaller: { capture: [argument] } } },
  }));
  execFileSync(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', from],
    { cwd: root, env: { ...process.env, SFX_FRONTEND_RECORD: settings }, stdio: 'pipe' });
  const rows = fs.readdirSync(workspace).filter(f => f.startsWith(`${name}.`) && f.endsWith('.jsonl'))
    .flatMap(f => fs.readFileSync(path.join(workspace, f), 'utf8').split(/\r?\n/).filter(Boolean))
    .map(line => JSON.parse(line));
  return { rows, files: fs.readdirSync(keeping) };
}

test('a captured argument is written to the evidence folder, content-addressed, and referenced', () => {
  try {
    const { rows, files } = captured('captured', 0, plainEntry);
    assert.equal(rows.length, 1);
    assert.equal(files.length, 1, 'One input, one file');
    const [row] = rows;
    assert.deepEqual(row.args[0], plainValue, 'The captured argument is kept whole');
    assert.equal(row.retained.length, 1);
    assert.equal(row.retained[0].captured, true);
    assert.match(files[0], /^[0-9a-f]{64}\.json$/, 'Named by the digest of its own content');
    assert.equal(row.retained[0].file, 'docs/frontend-kernel/evidence/record-test/' + files[0]);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(keeping, files[0]), 'utf8')), plainValue,
      'The evidence holds exactly what was recorded');
    const evidence = { scenario: { calls: [{ args: row.args }] }, fixtures: [] };
    const bound = bindInputs(evidence, row.retained.map(({ captured: _c, ...ref }) => ref));
    assert.deepEqual(bound.scenario.calls[0].args[0], { $retainedInput: row.retained[0].hash });
    assert.deepEqual(resolveInputs(bound), evidence);
  } finally { cleanKeeping(); }
});

test('a captured argument past the row budget is still written', () => {
  try {
    assert.ok(Buffer.byteLength(JSON.stringify(wideValue)) > 8 * 1024,
      'The case needs a value past the ordinary row budget');
    const { rows, files } = captured('wide', 0, wideEntry);
    assert.equal(files.length, 1, 'The evidence file is written');
    assert.equal(rows.length, 1, 'A capture raises the row budget it is written under');
    assert.deepEqual(rows[0].args[0], wideValue, 'The captured argument is kept whole');
    assert.equal(rows[0].retained[0].captured, true);
  } finally { cleanKeeping(); }
});

test('a capture is held to the secret heuristics, because it is not yet in the repository', () => {
  try {
    // This deck carries three opaque-token matches and six strings over 1,500 characters, all of it
    // embedded base64 artwork. A pin may name it, because it is committed. A capture may not write it.
    const { rows, files } = captured('refused', 0);
    assert.deepEqual(rows, [], 'No row is written for a capture the heuristics refuse');
    assert.deepEqual(files, [], 'And nothing is written into docs/');
  } finally { cleanKeeping(); }
});

test('capturing requires an evidence folder that already exists', () => {
  const settings = path.join(workspace, 'no-folder.json');
  fs.writeFileSync(settings, JSON.stringify({
    tests: [path.relative(root, entry).split(path.sep).join('/')],
    output: 'artifacts/record-test/no-folder',
    evidence: 'docs/frontend-kernel/evidence/record-test',
    targets: { 'execution-cursor.js': { scenarioCaller: { capture: [0] } } },
  }));
  cleanKeeping();
  assert.throws(() => execFileSync(process.execPath,
    ['--import', './tools/frontend-kernel/register.mjs', entry],
    { cwd: root, env: { ...process.env, SFX_FRONTEND_RECORD: settings }, stdio: 'pipe' }),
  'Committing runtime data is the author\'s decision, so the recorder never creates the folder');
});

test('an argument cannot be both captured and named, and a capture needs a folder', () => {
  const bad = (targets, evidence) => {
    const settings = path.join(workspace, 'bad-' + Math.random().toString(36).slice(2) + '.json');
    fs.writeFileSync(settings, JSON.stringify({
      tests: [path.relative(root, entry).split(path.sep).join('/')],
      output: 'artifacts/record-test/bad', ...(evidence ? { evidence } : {}), targets }));
    return () => execFileSync(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', entry],
      { cwd: root, env: { ...process.env, SFX_FRONTEND_RECORD: settings }, stdio: 'pipe' });
  };
  assert.throws(bad({ 'execution-cursor.js': { scenarioCaller: { capture: [0], retained: { 0: reference } } } },
    'docs/frontend-kernel/evidence/record-test'));
  assert.throws(bad({ 'execution-cursor.js': { scenarioCaller: { capture: [0] } } }, undefined),
    'A capture with no evidence folder is refused');
});
