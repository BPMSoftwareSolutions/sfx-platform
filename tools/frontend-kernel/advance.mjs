// Apply already approved candidates in use-case order. The private index
// snapshots the checkout, including other work, without staging that work.
// A failed delta restores the original. Retry once if its proof is still current.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, CIRCUIT } from './compose.mjs';
import { documentFile, inspect as inspectCandidate, inventoryOf, proofFile } from './migration.mjs';
import { retire, checkDelta } from './retire.mjs';
import { validateSEJ } from './validate-sej.mjs';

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
if (process.env.SFX_FRONTEND_RECORD) throw Error('Recording is separate from retirement');
for (const item of rows) {
  try {
    advance(await inspectCandidate(item));
  } catch (error) {
    // An exception stays visible and fails the batch without holding back
    // the next independent, approved file.
    console.error(item.file, error.message);
    process.exitCode = 1;
  }
}

function advance(before) {
  const { file } = before;
  if (before.retired || !fs.existsSync(documentFile(before.relative, false))) return;
  if (!before.approved || !['prove', 'retire'].includes(before.stage)) {
    console.log(file, before.next);
    return;
  }
  validateSEJ(json(documentFile(before.relative, false)), 'candidate');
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
  validateSEJ(doc);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-retirement-'));
  const previous = process.env.GIT_INDEX_FILE;
  let deltaError;
  try {
    // Reuse Git's stat cache for unchanged files. Reset the private copy
    // to HEAD before including all working changes, even partially staged ones.
    const index = git('rev-parse', '--path-format=absolute', '--git-path', 'index');
    const reuse = fs.existsSync(index) && !git('rev-parse', '--shared-index-path') &&
      !git('ls-files', '-v', '-z').split('\0').some(entry => entry && !entry.startsWith('H '));
    process.env.GIT_INDEX_FILE = path.join(temp, 'snapshot');
    if (reuse) {
      fs.copyFileSync(index, process.env.GIT_INDEX_FILE, fs.constants.COPYFILE_EXCL);
      git('read-tree', '-m', 'HEAD');
    } else git('read-tree', 'HEAD');
    git('add', '--all', '--', '.');
    const base = git('write-tree');
    function verifyDelta() {
      try { checkDelta(ROOT, row.relative, base); }
      catch (error) { deltaError = error; throw error; }
    }
    retire(CIRCUIT, row, doc, () => {
      verifyDelta();
      const tests = Object.keys(doc.boundary.callers)
        .filter(f => f.startsWith('client/') && f.endsWith('.test.mjs'))
        .map(f => path.join(CIRCUIT, f.slice(7)));
      if (row.pattern === 'values') {
        // The candidate proof already checked shared contracts, parity and fixtures.
        // Test the installed URL in both clients and Node, and ship the new asset.
        run('tools/frontend-kernel/script.mjs', file);
        tests.unshift('deploy/frontend/prepare.test.mjs');
      } else run(cli, 'prove', file);
      if (tests.length) run('--test', '--test-reporter=dot', ...tests);
      // A fresh process verifies both fixture paths and the embedded receipt.
      const installed = inspect(file);
      if (installed.stage !== 'retired' || installed.fingerprint !== row.fingerprint)
        throw Error(file + ': installed proof changed. ' + installed.next);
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
