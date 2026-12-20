import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CIRCUIT, mine, moduleOf } from './compose.mjs';
import { inventoryOf, inspect, nextStep, proofFile, verifyOutcomes } from './migration.mjs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { retire, checkDelta } from './retire.mjs';
import { CIRCUIT_FILES, resolveModules } from '../../live-circuit/circuit/web-assets.mjs';

const inventory = inventoryOf();
const clock = await inspect(inventory.find(r => r.file === 'circuit/playback-clock.js'));
const nav = await inspect(inventory.find(r => r.file === 'circuit/navigation.js'));

test('the inventory keeps its original identities across retirement and checks the approved caller', () => {
  assert.equal(inventory.length, mine('data/inventory.json').total.files);
  assert.equal(new Set(inventory.map(r => r.file)).size, inventory.length);
  assert.equal(clock.stage, 'retired', clock.next);
  assert.equal(clock.sources, 10);
  assert.equal(clock.fixtures, 13);
  for (const { relative } of [clock, nav]) {
    const [file, type, body] = CIRCUIT_FILES.get('/circuit/' + relative);
    assert.equal(file, relative.slice(0, -3) + '.sej.json');
    assert.match(type, /javascript/);
    assert.match(body.toString(), /bootDocument/);
    assert.doesNotMatch(body.toString(), /retirement/);
  }
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/playback-clock.js')[0], 'retirement/playback-clock.js');
  assert.equal(nav.stage, 'retired', nav.next);
  assert.deepEqual(nav.uncovered, []);
  assert.ok(nav.covered && nav.retired);
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/navigation.js')[0], 'retirement/navigation.js');
  assert.equal(CIRCUIT_FILES.get('/circuit/retirement/dom.js')[0], 'dom.js');
  assert.equal(CIRCUIT_FILES.get('/circuit/dom.js')[0], 'dom.js');
});

test('a missing proof, an approval or a single uncovered caller cannot stand in for the other gates', () => {
  for (const [change, stage] of [
    [{ problem: 'digest' }, 'repair'], [{ read: false }, 'read'], [{ missingHosts: ['stream'] }, 'host'],
    [{ module: null }, 'write'], [{ holes: 1 }, 'holes'], [{ fresh: false }, 'refresh'],
    [{ match: false }, 'parity'], [{ covered: false }, 'fixtures'], [{ uncovered: ['another'] }, 'boundary'],
    [{ checks: [] }, 'caller'], [{ proven: false }, 'prove'], [{ approved: false }, 'approval'],
    [{ retired: false }, 'retire'],
  ]) assert.equal(nextStep({ ...clock, ...change })[0], stage);
});

test('each declared outcome needs an actual matching run through both kernel paths', async () => {
  const m = moduleOf(clock.module);
  const sources = Object.fromEntries(m.sources.map(id => [id, mine('sources/' + id + '.json')]));
  const { fixtures } = mine('fixtures/playback-clock.json');
  const examples = mine('parity/playback-clock.json').revisions.at(-1).examples;
  await assert.rejects(verifyOutcomes(sources, fixtures.slice(1), examples), /Unreached/);
  const altered = structuredClone(fixtures);
  altered[0].expect.outcome = 'not-the-observed-outcome';
  await assert.rejects(verifyOutcomes(sources, altered, examples), /failed/);
});

// Start from the real caller and each original in a private Git tree. A second
// tracked edit, an extra untracked file, or changed bytes must fail the same
// diff check used for a real migration.
function beforeMove(t, subject = clock) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-retire-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const root = path.join(repo, 'live-circuit/circuit');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  const name = subject.relative, active = path.join(root, name), target = path.join(root, 'retirement', name);
  const caller = path.join(root, 'circuit-runtime.js');
  const output = active.slice(0, -3) + '.sej.json';
  const doc = JSON.parse(fs.readFileSync(path.join(CIRCUIT, name.slice(0, -3) + '.sej.json')));
  // Exercise the receipt that inspect qualified. A client recheck leaves the installed document unchanged.
  if (doc.proof.fingerprint !== subject.fingerprint) {
    assert.ok(subject.proven, subject.next);
    doc.proof = JSON.parse(fs.readFileSync(proofFile(subject.module), 'utf8'));
  }
  fs.copyFileSync(path.join(CIRCUIT, 'retirement', name), active);
  fs.copyFileSync(path.join(CIRCUIT, 'circuit-runtime.js'), caller);
  const row = { ...subject, stage: 'retire', retired: false };
  git('init', '-q');
  git('config', 'core.autocrlf', 'false');
  git('add', '.');
  const tree = git('write-tree');
  return { repo, root, active, caller, target, output, row, doc, tree, git };
}

for (const subject of [clock, nav]) {
  test(subject.file + ' needs only one SEJ and one unchanged move with the same importer', t => {
    const { repo, root, active, caller, target, output, row, doc, tree, git } = beforeMove(t, subject);
    const original = fs.readFileSync(active), importer = fs.readFileSync(caller);
    retire(root, row, doc, () => {
      assert.ok(!fs.existsSync(active));
      assert.deepEqual(fs.readFileSync(target), original);
      assert.deepEqual(fs.readFileSync(caller), importer);
      assert.deepEqual(JSON.parse(fs.readFileSync(output)), doc);
      checkDelta(repo, row.relative, tree);
    });
    git('add', '.');
    checkDelta(repo, row.relative, tree);
    fs.appendFileSync(caller, '\n// workaround');
    assert.throws(() => checkDelta(repo, row.relative, tree), /Expected only/);
    fs.writeFileSync(caller, importer);
    fs.writeFileSync(target, original.toString().replace(/\r?\n/g, '\r\n'));
    assert.throws(() => checkDelta(repo, row.relative, tree), /original differs/);
    fs.writeFileSync(target, original);
    fs.writeFileSync(path.join(root, 'glue.js'), '');
    assert.throws(() => checkDelta(repo, row.relative, tree), /glue.js/);
  });
}

test('a failed check restores the original and removes only the attempted migration', t => {
  const { root, active, target, output, row, doc } = beforeMove(t);
  const original = fs.readFileSync(active);
  assert.throws(() => retire(root, row, doc, () => { throw Error('caller mismatch'); }), /caller mismatch/);
  assert.deepEqual(fs.readFileSync(active), original);
  assert.ok(!fs.existsSync(target) && !fs.existsSync(output));
});

test('unqualified, changed and occupied files cannot replace a live module', t => {
  const { root, active, target, output, row, doc } = beforeMove(t);
  assert.throws(() => retire(root, { ...row, approved: false }, doc, assert.fail), /not qualified/);
  assert.throws(() => retire(root, { ...row, digest: null }, doc, assert.fail), /Original changed/);
  assert.throws(() => retire(root, row, { ...doc, sources: {} }, assert.fail), /Unproved document/);
  const stale = { ...doc, proof: { ...doc.proof, fingerprint: nav.fingerprint } };
  assert.throws(() => retire(root, row, stale, assert.fail), /Unproved document/);
  fs.writeFileSync(output, 'existing SEJ');
  assert.throws(() => retire(root, row, doc, assert.fail), { code: 'EEXIST' });
  assert.ok(!fs.existsSync(target));
  assert.equal(fs.readFileSync(output, 'utf8'), 'existing SEJ');
  fs.writeFileSync(target, 'prior retirement');
  assert.throws(() => retire(root, row, doc, assert.fail), { code: 'EEXIST' });
  assert.ok(fs.existsSync(active));
  assert.equal(fs.readFileSync(target, 'utf8'), 'prior retirement');
});

test('a registered address refuses an incomplete switch, duplicate original or changed retirement', t => {
  const { root, active, target, output, row, doc } = beforeMove(t);
  const resolve = () => resolveModules(new Map([['/circuit/' + row.relative, [row.relative, 'text/javascript']]]),
    pathToFileURL(root + path.sep));
  resolve();
  fs.writeFileSync(output, JSON.stringify(doc));
  assert.throws(resolve, /Incomplete/);
  fs.mkdirSync(path.dirname(target));
  fs.copyFileSync(active, target);
  assert.throws(resolve, /Incomplete/);
  fs.unlinkSync(active);
  resolve();
  fs.writeFileSync(output, JSON.stringify({ ...doc, proof: null }));
  assert.throws(resolve, /Invalid migration/);
  fs.writeFileSync(output, JSON.stringify(doc));
  fs.appendFileSync(target, ' ');
  assert.throws(resolve, /Invalid migration/);
});
