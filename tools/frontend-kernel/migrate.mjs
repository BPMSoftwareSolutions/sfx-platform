// Status and check are read-only. Proof and retirement cannot approve a file
// or admit a reader.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { ROOT, CIRCUIT } from './compose.mjs';
import { retire, checkDelta } from './retire.mjs';
import { inspect, inventoryOf, proofFile, documentFile } from './migration.mjs';
import { beginLocal } from '../verification/attempt-log.mjs';

// Exercise an approved use case as a whole. Only the qualified patterns have checks.
const required = {
  values: ['values'],
  script: ['script'],
  panes: ['panes'],
  'mounted-view': ['mounted-view'],
  'playback-clock': ['stand-in', 'console-replay', 'desktop-console'],
  navigation: ['navigation', 'desktop-console'],
};
const checks = {
  navigation: ['tools/frontend-kernel/navigation.mjs'],
  'stand-in': ['--test', 'live-circuit/circuit/kernel/stand-in.test.mjs'],
  'console-replay': ['tools/frontend-kernel/replay.mjs'],
  'desktop-console': ['desktop/test/maintenance-desktop.mjs'],
};
function run(...args) {
  const result = spawnSync(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', ...args], { cwd: ROOT, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Check failed: ' + args.join(' '));
}

function requireChecks(row) {
  if (!['prove', 'approval', 'retire', 'retired'].includes(row.stage)) throw Error(row.file + ': ' + row.next);
  const expected = required[row.pattern ?? row.use];
  if (!expected || row.checks.length !== expected.length || expected.some(name => !row.checks.includes(name)))
    throw Error('No qualified client checks for this use case: ' + row.use);
}

function prove(batch) {
  for (const row of batch) requireChecks(row);
  const pending = new Map(batch.map(row => [row, beginLocal('proof', row.file, { original:row.digest, revision:row.writing })]));
  try {
    checkClients(batch, pending);
  } finally {
    // A failed common prerequisite or an earlier failure leaves the other files unverified.
    for (const finish of pending.values()) finish('incomplete');
  }
}

function checkClients(batch, pending) {
  run('--test', 'live-circuit/circuit/kernel/contracts.test.mjs', 'live-circuit/circuit/kernel/parity.test.mjs',
    'live-circuit/circuit/kernel/fixtures.test.mjs', 'deploy/frontend/prepare.test.mjs');
  const needed = new Set(batch.flatMap(row => row.checks));
  for (const name of Object.keys(checks).filter(name => needed.has(name))) {
    if (name === 'desktop-console') run('desktop/scripts/prepare.mjs');
    run(...checks[name]);
  }
  for (const row of batch) {
    const finish = pending.get(row);
    pending.delete(row);
    try {
      if (['script', 'panes', 'values'].includes(row.pattern)) run('tools/frontend-kernel/script.mjs', row.file);
      if (row.pattern === 'mounted-view') run('tools/frontend-kernel/mounted-view.mjs', row.file);
      record(row);
    } catch (error) {
      finish('failed', {inputs:row.fingerprint});
      throw error;
    }
    finish('checked', {inputs:row.fingerprint});
  }
}

function record(row) {
  // Read through a new process so no cached module, inventory or authority can mask a change.
  const current = spawnSync(process.execPath, [process.argv[1], 'status', row.file, '--json'], { cwd: ROOT, encoding: 'utf8' });
  const after = current.status === 0 && JSON.parse(current.stdout)[0];
  if (!after || !row.fingerprint || row.fingerprint !== after.fingerprint || after.problem || after.retired !== row.retired) throw Error('Inputs changed during proof');
  requireChecks(after);
  const file = proofFile(row.module);
  const receipt = { file: row.file, fingerprint: row.fingerprint, original: row.digest, writing: row.writing,
    revision: row.revision, boundary: row.boundary, sources: row.sources, fixtures: row.fixtures, passed: row.checks };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(receipt, null, 2) + '\n');
  console.log('Recorded ' + path.relative(ROOT, file));
}

const args = process.argv.slice(2);
const [action = 'status', file, ...extra] = args.filter(arg => arg !== '--json');
const json = args.includes('--json');
const files = file ? [file, ...(action === 'prove' ? extra : [])] : [];
const selected = inventoryOf().filter(r => !file || files.includes(r.file));
if ((extra.length && action !== 'prove' && !(action === 'diff' && extra.length === 1)) || (file && selected.length !== files.length) || !selected.length || !['status', 'next', 'prove', 'check', 'diff', 'retire'].includes(action) ||
    (['prove', 'retire', 'diff'].includes(action) && (!file || json))) throw Error('Use status [folder/file.js] [--json], next, check, diff folder/file.js [base], prove folder/file.js or retire folder/file.js');
const rows = await Promise.all(selected.map(inspect));
const next = rows.find(r => r.problem || (r.retired && r.stage !== 'retired')) ?? rows.find(r => r.stage !== 'retired');
if (action === 'diff') {
  const [row] = rows;
  checkDelta(ROOT, row.relative, extra[0]);
  if (row.stage !== 'retired') throw Error(row.next);
  console.log(row.file + ' changed only by a verified SEJ and retirement.');
} else if (action === 'retire') {
  const row = rows[0];
  if (row.stage === 'retired') console.log(row.file + ' is already retired.');
  else {
    if (row.stage !== 'retire') throw Error(row.file + ': ' + row.next);
    const doc = JSON.parse(fs.readFileSync(documentFile(row.relative, false), 'utf8'));
    doc.proof = JSON.parse(fs.readFileSync(proofFile(row.module), 'utf8'));
    const base = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: ROOT, encoding: 'utf8' }).trim();
    retire(CIRCUIT, row, doc, () => {
      checkDelta(ROOT, row.relative, base);
      run('tools/frontend-kernel/migrate.mjs', 'prove', row.file);
      run('tools/frontend-kernel/migrate.mjs', 'check', row.file);
      checkDelta(ROOT, row.relative, base);
    });
  }
} else if (action === 'prove') {
  prove(rows);
} else {
  const list = action === 'next' ? (next ? [next] : []) : rows;
  if (json) console.log(JSON.stringify(list, null, 2));
  else {
    const counts = Object.create(null);
    for (const r of rows) counts[r.stage] = (counts[r.stage] ?? 0) + 1;
    console.log('Files:', rows.length, '  Stages:', JSON.stringify(counts));
    for (const r of list) {
      if (!file && action !== 'next' && !r.module && !r.problem) continue;
      console.log(r.file, '[' + r.stage + ']', r.next);
      if (r.covered) console.log('  Revision ' + r.revision + ', ' + r.sources + ' sources, ' + r.fixtures + ' fixtures verified both ways.');
    }
    if (next && !file && action !== 'next') console.log('Next:', next.file, next.next);
  }
  // Pending work on an original is expected. A broken retirement or missing file is not.
  if (action === 'check' && rows.some(r => r.problem || (r.retired && r.stage !== 'retired') ||
      ['refresh', 'fixtures', 'parity'].includes(r.stage))) process.exitCode = 1;
}
