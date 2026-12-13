// Apply already approved candidates in use-case order. The private index
// snapshots the checkout, including other work, without staging that work.
// A failed delta restores the original. Retry once if its proof is still current.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, CIRCUIT } from './compose.mjs';
import { documentFile, inventoryOf, proofFile } from './migration.mjs';
import { retire, checkDelta } from './retire.mjs';

const ids = new Set(process.argv.slice(2));
const rows = inventoryOf().filter(r => ids.size === 0 || ids.has(r.file));
if (!rows.length || (ids.size && ids.size !== rows.length)) throw Error('Unknown inventory file');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const cli = path.join(ROOT, 'tools/frontend-kernel/migrate.mjs');
const inspect = file => JSON.parse(execFileSync(process.execPath, [cli, 'status', file, '--json'],
  { cwd: ROOT, encoding: 'utf8' }))[0];
const run = (...args) => execFileSync(process.execPath, ['--import', './tools/frontend-kernel/register.mjs', ...args],
  { cwd: ROOT, stdio: 'inherit' });
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const pending = new Map(JSON.parse(execFileSync(process.execPath, [cli, 'status', '--json'],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 4194304 })).map(r => [r.file, r]));
if (process.env.SFX_FRONTEND_RECORD) throw Error('Recording is separate from retirement');
for (const { file } of rows) {
  try {
    advance(file);
  } catch (error) {
    // An exception stays visible and fails the batch without holding back
    // the next independent, approved file.
    console.error(file, error.message);
    process.exitCode = 1;
  }
}

function advance(file) {
  const before = pending.get(file);
  if (before.retired || !fs.existsSync(documentFile(before.relative, false))) return;
  if (!before.approved || !['prove', 'retire'].includes(before.stage)) {
    console.log(file, before.next);
    return;
  }
  if (before.stage === 'prove') run(cli, 'prove', file);
  const row = inspect(file);
  if (row.stage !== 'retire') throw Error(row.next);
  install(row, true);
}

function install(row, retry) {
  const { file } = row;
  const candidate = documentFile(row.relative, false);
  const doc = json(candidate);
  doc.proof = json(proofFile(row.module));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-retirement-'));
  const previous = process.env.GIT_INDEX_FILE;
  let deltaError;
  try {
    process.env.GIT_INDEX_FILE = path.join(temp, 'snapshot');
    git('read-tree', 'HEAD');
    git('add', '--all', '--', '.');
    const base = git('write-tree');
    function verifyDelta() {
      try { checkDelta(ROOT, row.relative, base); }
      catch (error) { deltaError = error; throw error; }
    }
    retire(CIRCUIT, row, doc, () => {
      verifyDelta();
      run(cli, 'prove', file);
      run(cli, 'check', file);
      const tests = Object.keys(doc.boundary.callers)
        .filter(f => f.startsWith('client/') && f.endsWith('.test.mjs'))
        .map(f => path.join(CIRCUIT, f.slice(7)));
      if (tests.length) run('--test', '--test-reporter=dot', ...tests);
      verifyDelta();
    });
    console.log(file, 'verified SEJ and byte-identical retirement only, relative to', base);
    if (json(candidate).written.revision.digest === row.writing) fs.unlinkSync(candidate);
  } catch (error) {
    if (!retry || error !== deltaError) throw error;
  } finally {
    if (previous === undefined) delete process.env.GIT_INDEX_FILE;
    else process.env.GIT_INDEX_FILE = previous;
    if (path.dirname(temp) === os.tmpdir() && fs.realpathSync(temp) === temp)
      fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
  if (!deltaError) return;
  const restored = inspect(file);
  if (restored.stage !== 'retire' || restored.fingerprint !== row.fingerprint) throw deltaError;
  console.log(file, 'restored after a tree change, retrying with a new snapshot');
  install(restored, false);
}
