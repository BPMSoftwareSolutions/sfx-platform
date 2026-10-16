import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCompositeImage, pullTransportFailure, submittedRunId } from './acr-build.mjs';
import { baseImage, validateBaseImage, packagedBase, pinnedNodeBase, mirrorReferences, verifyBaseMirror } from './base-image.mjs';

// The failure observed in ACR ca7t, before any source-code build command ran.
const timeout = 'Step 6/23 : FROM node:24.20.0-bookworm-slim@sha256:' + 'a'.repeat(64) + '\n'
  + 'Get "https://registry-1.docker.io/v2/library/node/manifests/sha256:aaa": Get "https://auth.docker.io/token?scope=repository%3Alibrary%2Fnode%3Apull&service=registry.docker.io": '
  + 'net/http: request canceled while waiting for connection (Client.Timeout exceeded while awaiting headers)\n'
  + 'Container failed during run: build. No retries remaining.\n';
const input = { registry: 'fixture', image: 'platform:release', componentsImage: 'registry/components@sha256:' + 'b'.repeat(64), context: '/fixture' };
function harness(runs, faults = {}) {
  const records = {}, calls = [], reports = []; let queued = 0, clock = 0;
  return { records, calls, reports, get queued() { return queued; }, dependencies: {
    write: (name, value) => { records[name] = structuredClone(value); }, report: value => reports.push(value),
    read: name => records[name],
    now: () => clock, sleep: async milliseconds => { clock += faults.advance ?? milliseconds; },
    az: async (args, options) => {
      calls.push({ args, options });
      if (args[1] === 'build') {
        queued++; if (faults.submit) throw Error('COMMAND_FAILED');
        records[options.publicDiagnostic] = { code: 0, stdout: '', stderr: faults.noId ? '' : 'WARNING: Queued a build with ID: run' + queued + '\n' };
        return null; // Real Azure CLI --no-wait output: identity is in its queue receipt.
      }
      if (args[2] === 'show-run') {
        if (faults.read) throw Error('COMMAND_FAILED');
        const run = runs[queued - 1], status = run.states.length > 1 ? run.states.shift() : run.states[0];
        return { runId: faults.wrongId ? 'foreign' : 'run' + queued, status };
      }
      if (args[2] === 'logs') { if (faults.logs) throw Error('COMMAND_FAILED'); return runs[queued - 1].log ?? 'Build completed'; }
      throw Error('Unexpected command');
    }
  } };
}

test('base mirror preserves source bytes and version; package uses the selected registry', () => {
  validateBaseImage();
  assert.equal(baseImage.source.split('@')[1], baseImage.mirror.split('@')[1]);
  assert.throws(() => validateBaseImage({ ...baseImage, mirror: baseImage.mirror.replace('6642ef', '000000') }));
  assert.throws(() => validateBaseImage({ ...baseImage, mirror: baseImage.mirror.replace('bpmaiengineacr', 'foreign') }));
  assert.throws(() => packagedBase('FROM ' + baseImage.source));
  const dockerfile = fs.readFileSync(new URL('../sda-kernel/Dockerfile.composite', import.meta.url), 'utf8');
  assert.deepEqual(packagedBase(dockerfile), baseImage);
  assert(pinnedNodeBase(baseImage.mirror)); assert(pinnedNodeBase(baseImage.source.replace('docker.io/library/', '')));
  assert(!pinnedNodeBase(baseImage.mirror.split('@')[0])); assert(!pinnedNodeBase(baseImage.mirror.replace('bpmaiengineacr', 'foreign')));
});
// ACR as observed against bpmaiengineacr for release 38832631556: a tag or a
// digest resolves; tag@digest exits 3 although both exist.
function mirrorRegistry(state = {}) {
  const digest = baseImage.mirror.split('@')[1], images = [];
  const locked = { deleteEnabled: false, listEnabled: true, readEnabled: true, writeEnabled: false };
  return { images, az: async args => {
    const image = args[args.indexOf('--image') + 1]; images.push(image);
    if (state.fault) throw Object.assign(Error('COMMAND_FAILED: az acr repository show (1)'), { exitCode: 1 });
    if (state.missing || /^[^@]*:[^@]*@/.test(image)) throw Object.assign(Error('COMMAND_FAILED: az acr repository show (3: not found)'), { exitCode: 3 });
    return image.includes('@')
      ? { digest, tags: [image.split('@')[0]], changeableAttributes: { ...locked, ...state.manifest } }
      : { digest: state.tagDigest ?? digest, name: image.split(':')[1], changeableAttributes: { ...locked, ...state.tag } };
  } };
}
test('base mirror is verified by tag and by digest, the operands ACR resolves', async () => {
  const digest = baseImage.mirror.split('@')[1], references = mirrorReferences();
  assert.match(references.tag, /^sidefx\/base\/node:[^@:]+$/);
  assert.equal(references.manifest, 'sidefx/base/node@' + digest);
  const acr = mirrorRegistry();
  await assert.rejects(acr.az(['acr', 'repository', 'show', '--image', baseImage.mirror.split('/').slice(1).join('/')]), { exitCode: 3 });
  const verified = await verifyBaseMirror(mirrorRegistry().az, 'fixture');
  assert.equal(verified.digest, digest);
  assert.deepEqual([verified.tag.reference, verified.manifest.reference], [references.tag, references.manifest]);
  assert.equal(verified.manifest.attributes.writeEnabled, false);
});
test('a missing, repointed or changeable mirror refuses as changed input; other read failures stay unclassified', async () => {
  for (const [state, code] of [[{ missing: true }, 'BASE_MIRROR_MISSING'], [{ tagDigest: 'sha256:' + '0'.repeat(64) }, 'BASE_MIRROR_CHANGED'],
    [{ tag: { writeEnabled: true } }, 'BASE_MIRROR_UNLOCKED'], [{ manifest: { deleteEnabled: true } }, 'BASE_MIRROR_UNLOCKED']]) {
    await assert.rejects(verifyBaseMirror(mirrorRegistry(state).az, 'fixture'), { classification: 'changed-input', code });
  }
  await assert.rejects(verifyBaseMirror(mirrorRegistry({ fault: true }).az, 'fixture'),
    error => error.classification === undefined && error.message === 'COMMAND_FAILED: az acr repository show (1)');
});
test('waits for the exact build completion and retains per-attempt log diagnostics', async () => {
  const h = harness([{ states: ['Queued', 'Running', 'Succeeded'] }]);
  const result = await buildCompositeImage(input, h.dependencies);
  assert.equal(result.runId, 'run1'); assert.equal(h.queued, 1);
  assert.equal(h.records['acr-build.json'].attempts[0].status, 'Succeeded');
  assert.equal(h.calls.filter(c => c.args[2] === 'show-run').length, 3);
  assert.equal(h.calls.at(-1).options.publicDiagnostic, 'acr-build-1-log.json');
  assert(h.calls[0].args.includes('--no-wait')); assert(h.calls[0].args.includes('runId'));
  assert.equal(h.calls[0].options.showWarnings, true);
});
test('submission identity accepts CLI receipts and refuses missing or conflicting identities', () => {
  assert.equal(submittedRunId(null, { stderr: 'WARNING: Packing source code...\r\nWARNING: Queued a build with ID: ca7w\r\n' }), 'ca7w');
  assert.equal(submittedRunId('ca7w', { stderr: '' }), 'ca7w');
  assert.equal(submittedRunId('ca7w', { stderr: 'Queued a build with ID: ca7w\n' }), 'ca7w');
  assert.equal(submittedRunId('ca7x', { stderr: 'Queued a build with ID: ca7w\n' }), null);
  assert.equal(submittedRunId(null, { stderr: 'Queued a build with ID: ca7w\nQueued a build with ID: ca7x\n' }), null);
  assert.equal(submittedRunId(null, { stderr: 'WARNING: no receipt' }), null);
});
test('the recorded FROM transport failure is retried once with a new identified build', async () => {
  const h = harness([{ states: ['Failed'], log: timeout }, { states: ['Succeeded'] }]);
  assert.equal((await buildCompositeImage(input, h.dependencies)).runId, 'run2');
  assert.equal(h.queued, 2);
  assert.match(h.records['acr-build.json'].attempts[0].pullTransportError, /Client.Timeout/);
  assert(h.calls.some(c => c.options.publicDiagnostic === 'acr-build-1-log.json'));
  assert(h.calls.some(c => c.options.publicDiagnostic === 'acr-build-2-log.json'));
});
test('repeated pull timeouts stop after two attempts and identify the failed run', async () => {
  const h = harness([{ states: ['Failed'], log: timeout }, { states: ['Failed'], log: timeout }]);
  await assert.rejects(buildCompositeImage(input, h.dependencies), error => error.classification === 'dependency-unavailable'
    && /run2.*Client.Timeout.*acr-build-2-log.json/.test(error.message));
  assert.equal(h.queued, 2);
});
test('code failures, authentication refusals and canceled builds are never retried', async () => {
  for (const run of [
    { states: ['Failed'], log: timeout + 'Step 7/23 : RUN node verify.mjs\nAssertionError: source mismatch' },
    { states: ['Failed'], log: 'Step 6/23 : FROM registry/node@sha256:aaa\nunauthorized: authentication required' },
    { states: ['Failed'], log: timeout + 'Step 7/23 : FROM registry/private@sha256:bbb\nunauthorized: authentication required' },
    { states: ['Canceled'], log: timeout },
    { states: ['Timeout'], log: timeout }
  ]) {
    const h = harness([run]); await assert.rejects(buildCompositeImage(input, h.dependencies), /ACR_BUILD_FAILED/); assert.equal(h.queued, 1);
  }
  assert.equal(pullTransportFailure('Step 7/23 : RUN npm test\n' + timeout.split('\n')[1]), null);
});
test('uncertain submissions, missing IDs, failed reads and missing logs never resubmit', async () => {
  for (const fault of ['submit', 'noId', 'read', 'wrongId', 'logs']) {
    const h = harness([{ states: ['Failed'], log: timeout }], { [fault]: true });
    await assert.rejects(buildCompositeImage(input, h.dependencies), /ACR_BUILD_/); assert.equal(h.queued, 1, fault);
    assert.equal(h.records['acr-build.json'].attempts.length, 1);
  }
});
test('observation deadline is a failure and cannot authorize a second build', async () => {
  const h = harness([{ states: ['Running'] }], { advance: 900001 });
  await assert.rejects(buildCompositeImage(input, h.dependencies), /ACR_BUILD_OBSERVATION_TIMEOUT/);
  assert.equal(h.queued, 1); assert.equal(h.records['acr-build.json'].attempts[0].status, 'ObservationDeadlineExceeded');
});
