#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SOURCE_REPOSITORY = 'BPMSoftwareSolutions/scenario-driven-architecture';
export const PLATFORM_REPOSITORY = 'BPMSoftwareSolutions/sfx-platform';
export const PIN_PATH = 'deploy/staging/sda-sources.json';
const SHA = /^[0-9a-f]{40}$/;
const WORKFLOW_PATH = '.github/workflows/conformance.yml';

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export function validateConformanceRun(run, workflow) {
  requireThat(workflow.path === WORKFLOW_PATH && workflow.name === 'SDA native conformance',
    'Unexpected SDA conformance workflow');
  requireThat(run.workflow_id === workflow.id && run.path === WORKFLOW_PATH,
    'Run is not SDA native conformance');
  requireThat(run.repository?.full_name === SOURCE_REPOSITORY &&
    run.head_repository?.full_name === SOURCE_REPOSITORY, 'Run must originate in the SDA repository');
  requireThat(run.head_branch === 'main' && ['push', 'workflow_dispatch'].includes(run.event),
    'Only native SDA main runs may promote');
  requireThat(run.status === 'completed' && run.conclusion === 'success',
    'SDA native conformance has not passed');
  requireThat(SHA.test(run.head_sha), 'Invalid SDA commit SHA');
  return {
    sha: run.head_sha,
    runId: run.id,
    url: `https://github.com/${SOURCE_REPOSITORY}/actions/runs/${run.id}`,
  };
}

export function createSdaApi(token, fetchImpl = fetch) {
  requireThat(token, 'SDA_GITHUB_TOKEN is required');
  return async (path) => {
    const response = await fetchImpl(`https://api.github.com/repos/${SOURCE_REPOSITORY}/${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(30_000),
      redirect: 'error',
    });
    requireThat(response.ok, `SDA GitHub API failed: ${response.status} (${path})`);
    return response.json();
  };
}

export async function acceptedCandidate(runId, api) {
  requireThat(/^[1-9][0-9]*$/.test(String(runId)), 'A conformance run ID is required');
  const [run, workflow] = await Promise.all([
    api(`actions/runs/${runId}`),
    api('actions/workflows/conformance.yml'),
  ]);
  requireThat(String(run.id) === String(runId), 'Conformance run ID mismatch');
  const candidate = validateConformanceRun(run, workflow);
  const ancestry = await api(`compare/${candidate.sha}...main`);
  requireThat(['ahead', 'identical'].includes(ancestry.status),
    'Accepted SDA commit is no longer on main');
  return candidate;
}

// GitHub compare reports the head relative to the base. Older completions must
// never undo a newer accepted pin, including after a concurrent platform push.
export async function promotionDecision(current, candidate, api) {
  requireThat(SHA.test(current) && SHA.test(candidate), 'Pins must be full SDA commit SHAs');
  if (current === candidate) return 'already-pinned';
  const comparison = await api(`compare/${current}...${candidate}`);
  if (comparison.status === 'ahead') return 'promote';
  if (comparison.status === 'behind') return 'newer-already-pinned';
  throw new Error('SDA pin and accepted candidate do not have a forward ancestry relationship');
}

export function createGit(cwd) {
  return (args) => {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
    if (result.error) throw result.error;
    return { status: result.status, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
  };
}

function checked(git, args) {
  const result = git(args);
  requireThat(result.status === 0, `git ${args[0]} failed: ${result.stderr}`);
  return result.stdout;
}

export async function publishPin({ cwd, candidate, api, git = createGit(cwd), maxAttempts = 5 }) {
  requireThat(!checked(git, ['status', '--porcelain']), 'Promotion requires a clean disposable checkout');
  const pinFile = resolve(cwd, PIN_PATH);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    checked(git, ['fetch', 'origin', 'main']);
    const base = checked(git, ['rev-parse', 'origin/main']);
    // No force/reset: only clean CI checkouts and our own completed commits.
    checked(git, ['checkout', '--detach', 'origin/main']);
    const pins = JSON.parse(readFileSync(pinFile, 'utf8'));
    const previous = pins.sda;
    const decision = await promotionDecision(previous, candidate.sha, api);
    if (decision !== 'promote') return { disposition: decision, sda: previous, conformance: candidate.url };

    pins.sda = candidate.sha;
    writeFileSync(pinFile, `${JSON.stringify(pins, null, 2)}\n`, 'utf8');
    checked(git, ['add', '--', PIN_PATH]);
    checked(git, [
      '-c', 'user.name=SDA promotion bot',
      '-c', 'user.email=sda-promotion@users.noreply.github.com',
      'commit', '-m', `chore: promote accepted SDA ${candidate.sha.slice(0, 12)}`,
      '-m', `SDA native conformance: ${candidate.url}\nPrevious SDA: ${previous}\nAccepted SDA: ${candidate.sha}`,
    ]);
    const commit = checked(git, ['rev-parse', 'HEAD']);
    const pushed = git(['push', 'origin', 'HEAD:refs/heads/main']);
    if (pushed.status === 0) {
      return { disposition: 'promoted', sda: candidate.sha, previous, commit, conformance: candidate.url };
    }

    checked(git, ['fetch', 'origin', 'main']);
    const remote = checked(git, ['rev-parse', 'origin/main']);
    // A lost response can accompany a successful push; recognize that success.
    if (remote === commit) {
      return { disposition: 'promoted', sda: candidate.sha, previous, commit, conformance: candidate.url };
    }
    requireThat(remote !== base, `Platform push failed without a concurrent update: ${pushed.stderr}`);
    requireThat(git(['merge-base', '--is-ancestor', base, remote]).status === 0,
      'Platform main was rewritten during promotion');
    requireThat(attempt < maxAttempts, 'Platform main kept advancing; promotion retry limit reached');
    // Re-read all pins from the new main; preserve unrelated human changes.
  }
}

async function main() {
  requireThat(process.env.GITHUB_ACTIONS === 'true', 'Run promotion in GitHub Actions');
  requireThat(process.env.GITHUB_REPOSITORY === SOURCE_REPOSITORY,
    'Run promotion from the SDA repository workflow');
  const cwd = process.cwd();
  const git = createGit(cwd);
  const remote = checked(git, ['remote', 'get-url', 'origin']);
  requireThat(remote === `git@github.com:${PLATFORM_REPOSITORY}.git`,
    'Promotion checkout must use the platform repository SSH deploy key');
  const api = createSdaApi(process.env.SDA_GITHUB_TOKEN);
  const candidate = await acceptedCandidate(process.env.SDA_CONFORMANCE_RUN_ID, api);
  const result = await publishPin({ cwd, candidate, api, git });
  console.log(JSON.stringify(result, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `SDA promotion: **${result.disposition}**\n\nSDA: \`${result.sda}\`\n\n[Accepted native conformance](${result.conformance})\n` +
      (result.commit ? `\n[Platform commit](https://github.com/${PLATFORM_REPOSITORY}/commit/${result.commit}) starts the normal staging pipeline.\n` : ''),
      'utf8');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`SDA_PROMOTION_FAILED: ${error.message}`);
    process.exitCode = 1;
  });
}
