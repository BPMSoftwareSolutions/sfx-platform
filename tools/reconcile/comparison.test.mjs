import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { collectComparison, comparisonBinding, discoverBranches, exportSource, renderTsv, verifyComparison } from './comparison.mjs';
import { digest, repoRoot } from '../slo/catalogue.mjs';
import { checkChange, readAdmissionPolicy } from '../slo/change-admission.mjs';

const at = '2026-11-08T12:00:00Z';
function fixture(t, objectFormat = 'sha1') {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-reconcile-test-'));
  t.after(() => {
    const resolved = path.resolve(repo);
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase());
    assert.ok(path.basename(resolved).startsWith('sfx-reconcile-test-'));
    fs.rmSync(resolved, { recursive: true, force: true });
  });
  const git = (args, input) => {
    const run = spawnSync('git', ['-C', repo, ...args], { input, env: { ...process.env,
      GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_AUTHOR_DATE: at,
      GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_DATE: at,
    }, maxBuffer: 8 * 1024 * 1024, timeout: 30000, windowsHide: true });
    assert.equal(run.status, 0, run.stderr?.toString());
    return run.stdout.toString('utf8').trim();
  };
  git(['init', '--quiet', `--object-format=${objectFormat}`]);
  const blob = content => git(['hash-object', '-w', '--stdin'], content);
  const commit = (entries, parents = []) => {
    const records = entries.map(({ name, mode = '100644', oid, content = '' }) => Buffer.concat([
      Buffer.from(`${mode} ${mode === '160000' ? 'commit' : mode === '040000' ? 'tree' : 'blob'} ${oid ?? blob(content)}\t`),
      Buffer.isBuffer(name) ? name : Buffer.from(name), Buffer.from([0]),
    ]));
    const tree = git(['mktree', '-z'], Buffer.concat(records));
    return git(['commit-tree', tree, ...parents.flatMap(parent => ['-p', parent])], 'Fixture\n');
  };
  const collect = (base, snapshot, main, comparisons = []) => collectComparison({ repo, base, snapshot, main, comparisons, generatedAt: at });
  return { repo, git, blob, commit, collect };
}

function candidate(receipt, integration = 'already-integrated') {
  const policy = readAdmissionPolicy();
  const facts = { integration, scope: 'supporting', boundaries: 'preserved', ownership: 'bound', primitives: 'supported',
    evidence: 'satisfied', release: 'clear', implementation: 'estate-only', authority: 'valid', budget: 'not-applicable', exception: 'not-required' };
  const evidence = Object.fromEntries(Object.entries(policy.facts).map(([key, spec]) => [key, Object.fromEntries(spec.evidence.map(field => [field, `fixture:${key}:${field}`]))]));
  evidence.integration.comparisonReceipt = receipt.receiptDigest;
  return { schema: 'sidefx.change-assessment.v1', candidateId: 'fixture:change', candidateRevision: 'r1', candidateDigest: digest('fixture:scope-manifest'),
    issuer: 'fixture:estate', actor: 'fixture:actor', assessmentReceipt: 'fixture:assessment', policyDigest: digest(policy),
    inventoryDigest: digest('fixture:inventory'), bindingsDigest: digest('fixture:bindings'), assessedAt: '2026-11-08T11:00:00Z', validUntil: '2026-11-08T13:00:00Z',
    comparisonScope: comparisonBinding(receipt), facts, evidence };
}
const check = (assessment, comparison) => checkChange(assessment, readAdmissionPolicy(), { asOf: at, comparison });
const reseal = receipt => { const { receiptDigest, ...body } = receipt; return { ...body, receiptDigest: digest(body) }; };

test('compares exact added, changed and deleted states in one pinned scope, ignoring unrelated target changes', t => {
  const f = fixture(t);
  const base = f.commit([{ name: 'same', content: 'same' }, { name: 'changed', content: 'before' }, { name: 'deleted', content: 'gone' }]);
  const snapshot = f.commit([{ name: 'same', content: 'same' }, { name: 'changed', content: 'after' }, { name: 'added', content: 'new' }], [base]);
  const main = f.commit([{ name: 'same', content: 'unrelated main edit' }, { name: 'changed', content: 'after' }, { name: 'added', content: 'new' }]);
  const receipt = f.collect(base, snapshot, main, [{ name: 'old', ref: base }]);
  assert.deepEqual(receipt.changes.map(row => [row.path, row.kind, ...row.comparisons.map(column => column.result)]), [
    ['added', 'added', 'MATCH', 'ABSENT'], ['changed', 'modified', 'MATCH', 'DIFFERS'], ['deleted', 'deleted', 'MATCH_ABSENT', 'PRESENT_AFTER_DELETE'],
  ]);
  assert.equal(receipt.summaries[0].matchesScope, true);
  assert.equal(receipt.summaries[1].matchesScope, false);
  assert.equal(check(candidate(receipt), receipt).disposition, 'ALREADY_INTEGRATED');
});

test('a rename requires both old-path removal and new-path addition; a copy leaves the source outside scope', t => {
  const f = fixture(t), old = { name: 'old', content: 'bytes' }, next = { name: 'new', content: 'bytes' };
  const base = f.commit([old]), renamed = f.commit([next]), copied = f.commit([old, next]);
  const receipt = f.collect(base, renamed, copied);
  assert.equal(receipt.summaries[0].matchesScope, false);
  assert.deepEqual(receipt.changes.map(row => [row.path, row.kind, row.comparisons[0].result]), [['new', 'added', 'MATCH'], ['old', 'deleted', 'PRESENT_AFTER_DELETE']]);
  assert.deepEqual(f.collect(base, copied, copied).changes.map(row => row.path), ['new']);
});

test('a target directory at a removed file path is present, and nested files compare without unrelated parent changes', t => {
  const f = fixture(t), base = f.commit([{ name: 'file', content: 'before' }]), snapshot = f.commit([]);
  const subtree = f.git(['rev-parse', `${base}^{tree}`]);
  const main = f.commit([{ name: 'file', mode: '040000', oid: subtree }]);
  const receipt = f.collect(base, snapshot, main);
  assert.equal(receipt.changes[0].comparisons[0].result, 'PRESENT_AFTER_DELETE');
  assert.equal(receipt.changes[0].comparisons[0].entry.type, 'tree');
  const nested = f.collect(snapshot, main, main);
  assert.deepEqual(nested.changes.map(row => row.path), ['file/file']);
});

test('SHA-256 object repositories retain full IDs and pass receipt validation', t => {
  const f = fixture(t, 'sha256'), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  const receipt = f.collect(base, snapshot, snapshot);
  assert.equal(receipt.repository.objectFormat, 'sha256');
  assert.equal(receipt.inputs.snapshot.commit.length, 64);
  assert.equal(receipt.changes[0].snapshot.oid.length, 64);
  assert.equal(verifyComparison(receipt).summaries[0].matchesScope, true);
});

test('equal blob bytes with different executable or symlink modes are not equal file states; gitlinks are retained', t => {
  const f = fixture(t), oid = f.blob('target');
  const child = f.commit([]), otherChild = f.commit([{ name: 'child', content: 'changed' }]);
  const base = f.commit([{ name: 'exec', oid }, { name: 'link', oid }, { name: 'submodule', mode: '160000', oid: child }]);
  const snapshot = f.commit([{ name: 'exec', mode: '100755', oid }, { name: 'link', mode: '120000', oid }, { name: 'submodule', mode: '160000', oid: otherChild }]);
  const receipt = f.collect(base, snapshot, base);
  assert.deepEqual(receipt.changes.map(row => row.kind), ['mode-changed', 'type-changed', 'modified']);
  assert.ok(receipt.changes.every(row => row.comparisons[0].result === 'DIFFERS'));
  assert.equal(f.collect(base, snapshot, snapshot).summaries[0].matchesScope, true);
});

test('paths containing tabs, newlines, Unicode and non-UTF-8 bytes survive JSON and TSV without splitting rows', t => {
  const f = fixture(t), names = ['tab\tname', 'line\nname', 'naïve 雪', Buffer.from([0xff, 0xfe])];
  const base = f.commit([]), snapshot = f.commit(names.map(name => ({ name, content: 'new' })));
  const receipt = JSON.parse(JSON.stringify(f.collect(base, snapshot, snapshot)));
  verifyComparison(receipt);
  assert.equal(receipt.changes.length, names.length);
  assert.ok(receipt.changes.some(row => row.path === null && row.pathBase64 === '//4='));
  const rows = renderTsv(receipt).trimEnd().split('\n').map(row => row.split('\t').map(cell => JSON.parse(cell)));
  assert.equal(rows.length, names.length + 1);
  assert.ok(rows.every(row => row.length === 4));
  assert.ok(rows.some(row => row[0] === 'line\nname'));
});

test('explicit refs pin results independently of HEAD and do not alter dirty worktrees or the index', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  f.git(['update-ref', 'refs/heads/main', base]); f.git(['update-ref', 'refs/heads/snapshot', snapshot]);
  f.git(['symbolic-ref', 'HEAD', 'refs/heads/main']);
  fs.writeFileSync(path.join(f.repo, 'local'), 'staged'); f.git(['add', 'local']); fs.writeFileSync(path.join(f.repo, 'local'), 'dirty');
  const before = f.git(['status', '--porcelain=v1']), index = fs.readFileSync(path.join(f.repo, '.git/index'));
  const receipt = f.collect(base, 'snapshot', 'main');
  assert.equal(receipt.inputs.snapshot.commit, snapshot);
  assert.equal(receipt.inputs.main.commit, base);
  assert.equal(f.git(['status', '--porcelain=v1']), before);
  assert.deepEqual(fs.readFileSync(path.join(f.repo, '.git/index')), index);
  assert.equal(fs.readFileSync(path.join(f.repo, 'local'), 'utf8'), 'dirty');
  f.git(['update-ref', 'refs/heads/main', snapshot]);
  assert.equal(verifyComparison(receipt).inputs.main.commit, base);
  assert.equal(f.collect(base, 'snapshot', 'main').inputs.main.commit, snapshot);
});

test('missing refs, non-commit refs and corrupt tree reads fail instead of being classified as absent', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  assert.throws(() => f.collect(base, snapshot, 'does-not-exist'), { code: 'GIT_READ_FAILED' });
  assert.throws(() => f.collect(base, snapshot, f.blob('not a commit')), { code: 'GIT_READ_FAILED' });
  const tree = f.git(['rev-parse', `${snapshot}^{tree}`]);
  const treePath = path.join(f.repo, '.git/objects', tree.slice(0, 2), tree.slice(2));
  assert.ok(path.resolve(treePath).startsWith(path.resolve(f.repo) + path.sep));
  fs.chmodSync(treePath, 0o600); // Git loose objects are read-only, including on Windows.
  fs.writeFileSync(treePath, 'corrupt fixture object');
  assert.throws(() => f.collect(base, snapshot, base), { code: 'GIT_READ_FAILED' });
});

test('receipt validation rejects altered data, invented summaries, results and duplicate paths even when resealed', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  const receipt = f.collect(base, snapshot, base);
  assert.throws(() => verifyComparison({ ...receipt, generatedAt: at + 'x' }), { code: 'COMPARISON_DIGEST_MISMATCH' });
  const summary = structuredClone(receipt); summary.summaries[0].matchesScope = true;
  assert.throws(() => verifyComparison(reseal(summary)), { code: 'COMPARISON_SUMMARY_INVALID' });
  const column = structuredClone(receipt); column.changes[0].comparisons[0].result = 'MATCH';
  assert.throws(() => verifyComparison(reseal(column)), { code: 'COMPARISON_RESULT_INVALID' });
  const duplicate = structuredClone(receipt); duplicate.changes.push(duplicate.changes[0]);
  assert.throws(() => verifyComparison(reseal(duplicate)), { code: 'COMPARISON_PATH_INVALID' });
});

test('check-change requires the supplied receipt, exact scope binding and truthful integration fact', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  const receipt = f.collect(base, snapshot, base), assessment = candidate(receipt, 'pending');
  assert.equal(check(assessment, receipt).disposition, 'READY_FOR_OWNER_ADMISSION');
  assert.throws(() => check(assessment), { code: 'CHANGE_COMPARISON_FILE_REQUIRED' });
  assert.throws(() => check({ ...assessment, comparisonScope: { ...assessment.comparisonScope, mainCommit: snapshot } }, receipt), { code: 'CHANGE_COMPARISON_SCOPE_MISMATCH' });
  assert.throws(() => check(candidate(receipt), receipt), { code: 'CHANGE_COMPARISON_FACT_MISMATCH' });
  const other = f.collect(base, snapshot, snapshot);
  assert.throws(() => check(assessment, other), { code: 'CHANGE_COMPARISON_RECEIPT_MISMATCH' });
  assert.throws(() => check(candidate(other, 'pending'), other), { code: 'CHANGE_COMPARISON_FACT_MISMATCH' });
  const empty = f.collect(base, base, base);
  assert.equal(empty.summaries[0].matchesScope, false);
  assert.throws(() => check(candidate(empty), empty), { code: 'CHANGE_COMPARISON_EMPTY_SCOPE' });
});

test('CLI emits consumable receipts, refuses overwrite and validates explicit comparison labels', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  const out = path.join(f.repo, 'receipt.json'), tsv = path.join(f.repo, 'receipt.tsv');
  const args = ['tools/reconcile/reconcile.mjs', '--repo', f.repo, '--base', base, '--snapshot', snapshot, '--main', snapshot];
  const run = extra => spawnSync(process.execPath, [...args, ...extra], { cwd: repoRoot, encoding: 'utf8' });
  const collected = run(['--out', out, '--tsv', tsv, '--compare', `old=${base}`]);
  assert.equal(collected.status, 0, collected.stderr);
  const receipt = verifyComparison(JSON.parse(fs.readFileSync(out, 'utf8')));
  assert.equal(receipt.inputs.comparisons[0].commit, base);
  const before = fs.readFileSync(out, 'utf8'); assert.equal(run(['--out', out]).status, 1);
  assert.equal(fs.readFileSync(out, 'utf8'), before);
  assert.equal(run(['--compare', `main=${base}`]).status, 1);
  assert.equal(run(['--compare', 'missing-equals']).status, 1);
  assert.equal(JSON.parse(run([]).stdout).schema, receipt.schema);
  const assessmentPath = path.join(f.repo, 'assessment.json'); fs.writeFileSync(assessmentPath, JSON.stringify(candidate(receipt)));
  const checked = spawnSync(process.execPath, ['tools/slo/slo.mjs', 'check-change', '--file', assessmentPath, '--comparison', out, '--as-of', at, '--json'], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(checked.status, 1, checked.stderr); // ALREADY_INTEGRATED is not a new admission.
  assert.equal(JSON.parse(checked.stdout).disposition, 'ALREADY_INTEGRATED');
  assert.equal(JSON.parse(checked.stdout).comparisonReceipt, receipt.receiptDigest);
});

test('branch discovery pins local and remote-tracking heads, excludes symbolic aliases and preserves full ref identities', t => {
  const f = fixture(t), base = f.commit([]), snapshot = f.commit([{ name: 'file', content: 'new' }]);
  f.git(['update-ref', 'refs/heads/work/topic', snapshot]);
  f.git(['update-ref', 'refs/remotes/origin/work/topic', base]);
  f.git(['update-ref', 'refs/tags/out-of-scope', snapshot]);
  f.git(['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/work/topic']);
  const refs = discoverBranches(f.repo);
  assert.deepEqual(refs.map(item => item.ref), ['refs/heads/work/topic', 'refs/remotes/origin/work/topic']);
  assert.equal(new Set(refs.map(item => item.name)).size, 2);
  const receipt = collectComparison({ repo: f.repo, base, snapshot, main: base, allBranches: true });
  assert.deepEqual(receipt.inputs.comparisons.map(item => item.commit), [snapshot, base]);
  assert.deepEqual(receipt.changes[0].comparisons.map(item => item.result), ['ABSENT', 'MATCH', 'ABSENT']);
  f.git(['update-ref', 'refs/heads/work/topic', base]);
  assert.equal(verifyComparison(receipt).inputs.comparisons[0].commit, snapshot);
});

test('source export binds exact binary bytes to the pinned commit and rejects links, missing paths and traversal', t => {
  const f = fixture(t), content = Buffer.from([0, 255, 10, 13, 200]);
  const snapshot = f.commit([{ name: 'source.bin', oid: f.blob(content) }, { name: 'link', mode: '120000', content: 'source.bin' }]);
  f.git(['update-ref', 'refs/heads/source', snapshot]);
  const result = exportSource({ repo: f.repo, ref: 'source', sourcePath: 'source.bin' });
  assert.deepEqual(result.bytes, content); assert.equal(result.receipt.commit, snapshot);
  assert.equal(result.receipt.byteLength, content.length);
  const { receiptDigest, ...body } = result.receipt; assert.equal(receiptDigest, digest(body));
  for (const sourcePath of ['link', 'missing']) assert.throws(() => exportSource({ repo: f.repo, ref: snapshot, sourcePath }), { code: 'SOURCE_REGULAR_FILE_REQUIRED' });
  assert.throws(() => exportSource({ repo: f.repo, ref: snapshot, sourcePath: '../source.bin' }), { code: 'SOURCE_INPUT_INVALID' });
  const out = path.join(f.repo, 'export.bin'), receipt = path.join(f.repo, 'export.json');
  const args = ['tools/reconcile/export-source.mjs', '--repo', f.repo, '--ref', snapshot, '--path', 'source.bin', '--out', out, '--receipt', receipt];
  const run = () => spawnSync(process.execPath, args, { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(run().status, 0); assert.deepEqual(fs.readFileSync(out), content);
  assert.equal(run().status, 1); assert.deepEqual(fs.readFileSync(out), content);
});
