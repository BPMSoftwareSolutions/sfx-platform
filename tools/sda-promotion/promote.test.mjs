import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  SOURCE_REPOSITORY, PIN_PATH, acceptedCandidate, createGit, createSdaApi,
  promotionDecision, publishPin, validateConformanceRun,
} from './promote.mjs';

const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40);
const workflow = { id: 42, path: '.github/workflows/conformance.yml', name: 'SDA native conformance' };
const goodRun = {
  id: 123, workflow_id: 42, path: workflow.path, head_sha: B,
  repository: { full_name: SOURCE_REPOSITORY }, head_repository: { full_name: SOURCE_REPOSITORY },
  head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success',
};
const candidate = validateConformanceRun(goodRun, workflow);

test('accepts completed native conformance on SDA main, including a verified manual run', () => {
  assert.equal(candidate.sha, B);
  assert.equal(validateConformanceRun({ ...goodRun, event: 'workflow_dispatch' }, workflow).sha, B);
});

for (const [name, override] of Object.entries({
  failed: { conclusion: 'failure' },
  cancelled: { conclusion: 'cancelled' },
  incomplete: { status: 'in_progress' },
  pull_request: { event: 'pull_request' },
  feature_branch: { head_branch: 'feature' },
  wrong_workflow: { workflow_id: 12 },
  wrong_path: { path: '.github/workflows/other.yml' },
  foreign_repository: { repository: { full_name: 'someone/fork' } },
  fork_head: { head_repository: { full_name: 'someone/fork' } },
  malformed_sha: { head_sha: 'main' },
})) {
  test(`rejects ${name} conformance evidence`, () => {
    assert.throws(() => validateConformanceRun({ ...goodRun, ...override }, workflow));
  });
}

test('rejects a renamed/replaced workflow and mismatched run id', async () => {
  assert.throws(() => validateConformanceRun(goodRun, { ...workflow, path: '.github/workflows/fake.yml' }));
  await assert.rejects(acceptedCandidate('123', async (path) =>
    path.startsWith('actions/runs/') ? { ...goodRun, id: 124 } : workflow), /ID mismatch/);
  await assert.rejects(acceptedCandidate('123/../456', () => assert.fail('must not request')), /run ID/);
});

test('requires the successful commit to remain on SDA main', async () => {
  const api = (status) => async (path) => {
    if (path === 'actions/runs/123') return goodRun;
    if (path === 'actions/workflows/conformance.yml') return workflow;
    assert.equal(path, `compare/${B}...main`);
    return { status };
  };
  assert.equal((await acceptedCandidate('123', api('ahead'))).sha, B);
  assert.equal((await acceptedCandidate('123', api('identical'))).sha, B);
  await assert.rejects(acceptedCandidate('123', api('diverged')), /no longer on main/);
  await assert.rejects(acceptedCandidate('123', api('behind')), /no longer on main/);
});

test('GitHub API failures stop promotion and do not disclose the token', async () => {
  const api = createSdaApi('test-secret', async (url, options) => {
    assert.equal(url, `https://api.github.com/repos/${SOURCE_REPOSITORY}/actions/runs/123`);
    assert.equal(options.headers.Authorization, 'Bearer test-secret');
    assert.equal(options.redirect, 'error');
    return { ok: false, status: 403 };
  });
  await assert.rejects(api('actions/runs/123'), (error) =>
    error.message.includes('403') && !error.message.includes('test-secret'));
});

async function orderedApi(path) {
  const match = /^compare\/([a-c]{40})\.\.\.([a-c]{40})$/.exec(path);
  assert.ok(match, path);
  const [, base, head] = match;
  return { status: base < head ? 'ahead' : base > head ? 'behind' : 'identical' };
}

test('only moves forward; replay, older completions and divergence cannot downgrade', async () => {
  assert.equal(await promotionDecision(A, B, orderedApi), 'promote');
  assert.equal(await promotionDecision(B, B, () => assert.fail('no API needed')), 'already-pinned');
  assert.equal(await promotionDecision(C, B, orderedApi), 'newer-already-pinned');
  await assert.rejects(promotionDecision(A, B, async () => ({ status: 'diverged' })), /ancestry/);
  await assert.rejects(promotionDecision('main', B, orderedApi), /full SDA/);
});

function gitOk(cwd, args) {
  const result = createGit(cwd)(args);
  assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout;
}
function commit(cwd, message) {
  gitOk(cwd, ['add', '.']);
  gitOk(cwd, ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-m', message]);
}
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'sda-promotion-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, 'remote.git'), cwd = join(root, 'promotion'), human = join(root, 'human');
  gitOk(root, ['init', '--bare', '--initial-branch=main', remote]);
  gitOk(root, ['clone', remote, cwd]);
  mkdirSync(join(cwd, 'deploy/staging'), { recursive: true });
  const pins = {
    sda: A, estate: 'd'.repeat(40), dotnetSdk: '10.0.202', kernelLanguage: 'csharp',
    rid: 'linux-x64', declaredChangeMode: 'install', futureField: { preserve: true },
  };
  writeFileSync(join(cwd, PIN_PATH), JSON.stringify(pins, null, 2) + '\n');
  commit(cwd, 'initial pins');
  gitOk(cwd, ['push', 'origin', 'HEAD:main']);
  gitOk(root, ['clone', remote, human]);
  return { root, remote, cwd, human, pins };
}
function remotePins(f) {
  return JSON.parse(gitOk(f.remote, ['show', `main:${PIN_PATH}`]));
}
function humanUpdate(f, update) {
  const file = join(f.human, PIN_PATH);
  writeFileSync(file, JSON.stringify({ ...f.pins, ...update }, null, 2) + '\n');
  commit(f.human, 'concurrent platform update');
  gitOk(f.human, ['push', 'origin', 'HEAD:main']);
}
function interceptFirstPush(cwd, action) {
  const git = createGit(cwd);
  let intercepted = false;
  return (args) => {
    if (args[0] === 'push' && !intercepted) {
      intercepted = true;
      const result = action(git, args);
      if (result) return result;
    }
    return git(args);
  };
}

test('pushes only the SDA pin with conformance provenance; replay creates no commit', async (t) => {
  const f = fixture(t);
  const result = await publishPin({ cwd: f.cwd, candidate, api: orderedApi });
  assert.equal(result.disposition, 'promoted');
  assert.deepEqual(remotePins(f), { ...f.pins, sda: B });
  assert.equal(gitOk(f.remote, ['diff', '--name-only', 'main^', 'main']), PIN_PATH);
  assert.ok(gitOk(f.remote, ['log', '-1', '--format=%B', 'main']).includes(candidate.url));
  assert.equal(gitOk(f.remote, ['rev-list', '--count', 'main']), '2');
  const replay = await publishPin({ cwd: f.cwd, candidate, api: orderedApi });
  assert.equal(replay.disposition, 'already-pinned');
  assert.equal(gitOk(f.remote, ['rev-list', '--count', 'main']), '2');
});

test('recomputes after a real non-fast-forward rejection and preserves concurrent settings', async (t) => {
  const f = fixture(t);
  const git = interceptFirstPush(f.cwd, () => humanUpdate(f, { dotnetSdk: '10.0.999' }));
  const result = await publishPin({ cwd: f.cwd, candidate, api: orderedApi, git });
  assert.equal(result.disposition, 'promoted');
  assert.deepEqual(remotePins(f), { ...f.pins, sda: B, dotnetSdk: '10.0.999' });
  assert.equal(gitOk(f.remote, ['rev-list', '--count', 'main']), '3');
});

test('a newer concurrent SDA promotion wins over an older finishing run', async (t) => {
  const f = fixture(t);
  const git = interceptFirstPush(f.cwd, () => humanUpdate(f, { sda: C }));
  const result = await publishPin({ cwd: f.cwd, candidate, api: orderedApi, git });
  assert.equal(result.disposition, 'newer-already-pinned');
  assert.equal(remotePins(f).sda, C);
  assert.equal(gitOk(f.remote, ['rev-list', '--count', 'main']), '2');
});

test('recognizes a successful push whose response was lost', async (t) => {
  const f = fixture(t);
  const git = interceptFirstPush(f.cwd, (realGit, args) => {
    assert.equal(realGit(args).status, 0);
    return { status: 1, stdout: '', stderr: 'connection lost' };
  });
  assert.equal((await publishPin({ cwd: f.cwd, candidate, api: orderedApi, git })).disposition, 'promoted');
  assert.equal(remotePins(f).sda, B);
});

test('does not retry authentication failure or touch a dirty checkout', async (t) => {
  const f = fixture(t);
  const git = interceptFirstPush(f.cwd, () => ({ status: 1, stdout: '', stderr: 'permission denied' }));
  await assert.rejects(publishPin({ cwd: f.cwd, candidate, api: orderedApi, git }), /without a concurrent update/);
  assert.equal(remotePins(f).sda, A);
  writeFileSync(join(f.cwd, 'unrelated.txt'), 'human work');
  await assert.rejects(publishPin({ cwd: f.cwd, candidate, api: orderedApi }), /clean disposable/);
  assert.equal(readFileSync(join(f.cwd, 'unrelated.txt'), 'utf8'), 'human work');
});
