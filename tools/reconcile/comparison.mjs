// Read-only Git evidence. No lifecycle classification, repository mutation or network access.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { digest, fail, stableJson } from '../slo/catalogue.mjs';

export const schema = 'sidefx.git-comparison-receipt.v1';
const nonempty = value => typeof value === 'string' && value.length > 0;
const same = (a, b) => stableJson(a) === stableJson(b);
const entryTypes = { '040000': 'tree', '100644': 'blob', '100755': 'blob', '120000': 'blob', '160000': 'commit' };
const labelPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const decodePath = bytes => { try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { return null; } };
const kind = (base, snapshot) => !base ? 'added' : !snapshot ? 'deleted'
  : base.type !== snapshot.type || base.mode.slice(0, 3) !== snapshot.mode.slice(0, 3) ? 'type-changed'
    : base.oid === snapshot.oid ? 'mode-changed' : 'modified';
const result = (snapshot, target) => same(snapshot, target) ? (snapshot ? 'MATCH' : 'MATCH_ABSENT')
  : !target ? 'ABSENT' : !snapshot ? 'PRESENT_AFTER_DELETE' : 'DIFFERS';
const matched = status => status === 'MATCH' || status === 'MATCH_ABSENT';
const targets = inputs => [inputs.main, ...inputs.comparisons];
const scopeOf = changes => ({
  kind: 'base-to-snapshot-path-state-delta', pathCount: changes.length,
  digest: digest(changes.map(({ pathBase64, base, snapshot }) => ({ pathBase64, base, snapshot }))),
});
const summariesOf = (inputs, changes) => targets(inputs).map(({ name }) => {
  const matchedPaths = changes.filter(row => matched(row.comparisons.find(column => column.name === name).result)).length;
  return { name, matchedPaths, totalPaths: changes.length, matchesScope: changes.length > 0 && matchedPaths === changes.length };
});

function git(repo, args) {
  // Disable optional locks, replacement objects and partial-clone network fetching.
  // Buffer output preserves Git paths containing tabs, newlines or non-UTF-8 bytes.
  const execution = spawnSync('git', ['--no-optional-locks', '-C', repo, ...args], {
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
    maxBuffer: 128 * 1024 * 1024, timeout: 30000, windowsHide: true,
  });
  if (execution.error || execution.status !== 0) fail('GIT_READ_FAILED', execution.error?.message ?? execution.stderr?.toString('utf8').trim() ?? String(execution.signal));
  return execution.stdout;
}

export function discoverBranches(repo) {
  const output = decodePath(git(repo, ['for-each-ref', '--sort=refname', '--format=%(refname)%00%(objectname)%00%(symref)', 'refs/heads', 'refs/remotes']));
  if (output === null) fail('GIT_REF_ENCODING_INVALID');
  return output.split('\n').filter(Boolean).flatMap(line => {
    const [ref, commit, symbolic] = line.split('\0');
    if (!ref || !/^[a-f0-9]{40}$|^[a-f0-9]{64}$/.test(commit)) fail('GIT_REF_LIST_INVALID');
    if (symbolic) return [];
    // Labels are safe receipt identifiers; requested retains the unambiguous full ref.
    return [{ name: 'ref-' + Buffer.from(ref).toString('hex'), ref, commit }];
  });
}

export function exportSource({ repo = process.cwd(), ref, sourcePath }) {
  if (!nonempty(ref) || !nonempty(sourcePath) || sourcePath.startsWith('/') || sourcePath.split('/').some(part => ['', '.', '..'].includes(part))) fail('SOURCE_INPUT_INVALID');
  const commit = git(repo, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).toString('ascii').trim();
  const tree = git(repo, ['rev-parse', '--verify', '--end-of-options', `${commit}^{tree}`]).toString('ascii').trim();
  const entry = readTree(repo, tree).get(Buffer.from(sourcePath).toString('base64'));
  if (!entry || !['100644', '100755'].includes(entry.mode)) fail('SOURCE_REGULAR_FILE_REQUIRED');
  const bytes = git(repo, ['cat-file', 'blob', entry.oid]);
  const body = { schema: 'sidefx.git-source-receipt.v1', requested: ref, commit, tree, path: sourcePath, ...entry,
    byteLength: bytes.length, contentDigest: `sha256:${createHash('sha256').update(bytes).digest('hex')}` };
  return { bytes, receipt: { ...body, receiptDigest: digest(body) } };
}

function readTree(repo, tree) {
  const bytes = git(repo, ['ls-tree', '-r', '-t', '-z', '--full-tree', tree]);
  const entries = new Map();
  let start = 0;
  while (start < bytes.length) {
    const end = bytes.indexOf(0, start), tab = bytes.indexOf(9, start);
    if (end < 0 || tab < start || tab >= end) fail('GIT_TREE_INVALID');
    const [mode, type, oid] = bytes.subarray(start, tab).toString('ascii').split(' ');
    const key = bytes.subarray(tab + 1, end).toString('base64');
    if (entries.has(key)) fail('GIT_TREE_DUPLICATE_PATH');
    entries.set(key, { mode, type, oid });
    start = end + 1;
  }
  return entries;
}

export function collectComparison({ repo = process.cwd(), base, snapshot, main, comparisons = [], allBranches = false, generatedAt = new Date().toISOString() }) {
  if (![repo, base, snapshot, main].every(nonempty)) fail('GIT_COMPARISON_INPUT_REQUIRED', 'repo, base, snapshot and main');
  if (!Array.isArray(comparisons)) fail('GIT_COMPARISON_LABEL_INVALID');
  const names = new Set(['base', 'snapshot', 'main']);
  for (const item of comparisons) {
    if (!labelPattern.test(item?.name ?? '') || names.has(item.name) || !nonempty(item.ref)) fail('GIT_COMPARISON_LABEL_INVALID');
    names.add(item.name);
  }
  const objectFormat = git(repo, ['rev-parse', '--show-object-format']).toString('ascii').trim();
  const commitTrees = new Map(), resolved = new Map();
  const pin = (name, requested, discoveredCommit) => {
    const commit = discoveredCommit ?? resolved.get(requested) ?? git(repo, ['rev-parse', '--verify', '--end-of-options', `${requested}^{commit}`]).toString('ascii').trim();
    resolved.set(requested, commit);
    const tree = commitTrees.get(commit) ?? git(repo, ['rev-parse', '--verify', '--end-of-options', `${commit}^{tree}`]).toString('ascii').trim();
    commitTrees.set(commit, tree);
    return { name, requested, commit, tree };
  };
  // Resolve all refs before reading their trees; comparisons thereafter use only object IDs.
  const inputs = { base: pin('base', base), snapshot: pin('snapshot', snapshot), main: pin('main', main), comparisons: comparisons.map(item => pin(item.name, item.ref)) };
  if (allBranches) for (const item of discoverBranches(repo)) {
    if (names.has(item.name)) fail('GIT_COMPARISON_LABEL_INVALID', item.name);
    names.add(item.name);
    inputs.comparisons.push(pin(item.name, item.ref, item.commit));
  }
  const trees = new Map();
  for (const input of [inputs.base, inputs.snapshot, ...targets(inputs)]) if (!trees.has(input.tree)) trees.set(input.tree, readTree(repo, input.tree));
  const baseTree = trees.get(inputs.base.tree), snapshotTree = trees.get(inputs.snapshot.tree);
  // Parent directories are not separate change units. Keep their entries available to
  // distinguish an absent path from a directory replacing a file at a scoped path.
  const leafPaths = tree => [...tree].filter(([, entry]) => entry.type !== 'tree').map(([key]) => key);
  const paths = [...new Set([...leafPaths(baseTree), ...leafPaths(snapshotTree)])].sort((a, b) => Buffer.compare(Buffer.from(a, 'base64'), Buffer.from(b, 'base64')));
  const changes = [];
  for (const pathBase64 of paths) {
    const before = baseTree.get(pathBase64) ?? null, after = snapshotTree.get(pathBase64) ?? null;
    if (same(before, after)) continue;
    changes.push({ path: decodePath(Buffer.from(pathBase64, 'base64')), pathBase64, kind: kind(before, after), base: before, snapshot: after,
      comparisons: targets(inputs).map(target => {
        const entry = trees.get(target.tree).get(pathBase64) ?? null;
        return { name: target.name, entry, result: result(after, entry) };
      }),
    });
  }
  const body = { schema, generatedAt, collector: 'sfx-git-reconcile/1', repository: { objectFormat }, inputs,
    scope: scopeOf(changes), changes, summaries: summariesOf(inputs, changes) };
  return verifyComparison({ ...body, receiptDigest: digest(body) });
}

// Recompute derived evidence and reject contradictory receipts. This validates consistency,
// not issuer authenticity or completeness against a live Git object database.
export function verifyComparison(receipt) {
  if (receipt?.schema !== schema) fail('COMPARISON_SCHEMA_INVALID');
  const { receiptDigest, ...body } = receipt;
  if (receiptDigest !== digest(body)) fail('COMPARISON_DIGEST_MISMATCH');
  if (receipt.collector !== 'sfx-git-reconcile/1' || !nonempty(receipt.generatedAt) || !Number.isFinite(Date.parse(receipt.generatedAt))) fail('COMPARISON_METADATA_INVALID');
  const length = { sha1: 40, sha256: 64 }[receipt.repository?.objectFormat];
  if (!length) fail('COMPARISON_OBJECT_FORMAT_INVALID');
  const oid = new RegExp(`^[a-f0-9]{${length}}$`);
  const inputs = receipt.inputs;
  if (!inputs || !Array.isArray(inputs.comparisons) || !Array.isArray(receipt.changes)) fail('COMPARISON_INPUT_INVALID');
  const names = new Set();
  const pins = [inputs.base, inputs.snapshot, inputs.main, ...inputs.comparisons];
  for (const [index, pin] of pins.entries()) {
    if (!pin || !labelPattern.test(pin.name) || names.has(pin.name) || (index < 3 && pin.name !== ['base', 'snapshot', 'main'][index]) || !nonempty(pin.requested) || !oid.test(pin.commit) || !oid.test(pin.tree)) fail('COMPARISON_INPUT_INVALID');
    names.add(pin.name);
  }
  const validateEntry = entry => {
    if (entry !== null && (!entry || entryTypes[entry.mode] !== entry.type || !oid.test(entry.oid) || Object.keys(entry).sort().join(',') !== 'mode,oid,type')) fail('COMPARISON_ENTRY_INVALID');
  };
  let previous;
  for (const row of receipt.changes) {
    if (!row || !nonempty(row.pathBase64)) fail('COMPARISON_PATH_INVALID');
    const bytes = Buffer.from(row.pathBase64, 'base64');
    if (bytes.toString('base64') !== row.pathBase64 || bytes.includes(0) || row.path !== decodePath(bytes) || (previous && Buffer.compare(previous, bytes) >= 0)) fail('COMPARISON_PATH_INVALID');
    previous = bytes;
    validateEntry(row.base); validateEntry(row.snapshot);
    if (same(row.base, row.snapshot) || row.kind !== kind(row.base, row.snapshot)) fail('COMPARISON_DELTA_INVALID');
    if (!Array.isArray(row.comparisons) || row.comparisons.length !== targets(inputs).length) fail('COMPARISON_COLUMN_INVALID');
    for (const [index, column] of row.comparisons.entries()) {
      if (!column || column.name !== targets(inputs)[index].name) fail('COMPARISON_COLUMN_INVALID');
      validateEntry(column.entry);
      if (column.result !== result(row.snapshot, column.entry)) fail('COMPARISON_RESULT_INVALID');
    }
  }
  if (!same(receipt.scope, scopeOf(receipt.changes)) || !same(receipt.summaries, summariesOf(inputs, receipt.changes))) fail('COMPARISON_SUMMARY_INVALID');
  return receipt;
}

export function comparisonBinding(receipt) {
  return { baseCommit: receipt.inputs.base.commit, snapshotCommit: receipt.inputs.snapshot.commit,
    mainCommit: receipt.inputs.main.commit, scopeDigest: receipt.scope.digest };
}

export function renderTsv(receipt) {
  verifyComparison(receipt);
  // JSON-escape every cell so path newlines and tabs cannot create fake rows/columns.
  const rows = [['path', 'pathBase64', 'kind', ...targets(receipt.inputs).map(input => input.name)],
    ...receipt.changes.map(row => [row.path, row.pathBase64, row.kind, ...row.comparisons.map(column => column.result)])];
  return `${rows.map(row => row.map(value => JSON.stringify(value)).join('\t')).join('\n')}\n`;
}
