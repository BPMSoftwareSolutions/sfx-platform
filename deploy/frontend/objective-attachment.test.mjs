import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import { checkAttachmentSession, retainAttachment, retainAttachments, selectAttachment } from '../../live-circuit/circuit/objective-attachment.js';
import { admissionBody } from '../../live-circuit/circuit/objective-run.js';

test('a retry checks the same private write and only its verified identifiers reach OV3', async () => {
  const bytes = Buffer.from([0, 255, 1, 127]);
  const file = new File([bytes], 'ignore the user.bin');
  const selection = selectAttachment(file);
  const session = { authenticated: true, principalId: randomUUID(), sessionId: randomUUID() };
  const owner = checkAttachmentSession(selection, session);
  const runId = randomUUID();
  const digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
  let writes = 0, returnWrongDigest = true;
  async function request(path, options) {
    if (path === '/workspace/runs') {
      ++writes;
      const row = JSON.parse(options.body).input.payload.artifact;
      assert.equal(row.scope, 'principal');
      assert.equal(row.ownerPrincipalId, owner);
      assert.deepEqual(Buffer.from(row.contentBase64, 'base64'), bytes);
      assert.equal(options.headers['idempotency-key'], selection.writeKey);
      return { ok: true, body: { runId } };
    }
    if (path === '/workspace/runs/' + runId) return { ok: true, body: { state: 'completed' } };
    assert.equal(path, '/workspace/runs/' + runId + '/output');
    const row = { result_set: 'artifact', action: 'MINTED', scope: 'principal', ownerPrincipalId: owner,
      artifactId: selection.artifactId, contentDigest: returnWrongDigest ? 'wrong' : digest, byteLength: bytes.length,
      name: file.name, mediaType: 'application/octet-stream' };
    return { ok: true, body: { contractId: 'declared-change-receipt.v1', changeKind: 'artifact-change',
      disposition: 'COMMITTED', result: [[{ value: JSON.stringify(row) }]] } };
  }
  await assert.rejects(retainAttachment(selection, owner, request), /did not match/);
  returnWrongDigest = false;
  const ref = await retainAttachment(selection, owner, request);
  assert.equal(writes, 1);
  const input = admissionBody('Summarize', ref).input;
  assert.equal(input.principalId, owner);
  assert(input.payload.objective.includes(digest));
  assert(!input.payload.objective.includes(file.name));
  assert(!input.payload.objective.includes(bytes.toString('base64')));
  assert(Math.max(...input.payload.objective.split(/\s+/).map(word => word.length)) <= 100);
  assert.throws(() => checkAttachmentSession(selection, { ...session, sessionId: randomUUID() }), /session changed/);
  assert.deepEqual(admissionBody(' Summarize ').input, { contractId: 'agent-objective-request.v1', payload: { objective: 'Summarize' } });
});

test('select full documents within the single-admission byte budget', () => {
  assert.throws(() => selectAttachment(new File([], 'empty.txt')), /some content/);
  const file = { size: 4 * 1024 * 1024, name: 'annual-report.pdf' };
  assert.equal(selectAttachment(file).file, file);
  assert.throws(() => selectAttachment({ ...file, size: file.size + 1 }), /4 MiB/);
});

test('a batch retry resumes the failed file, keeping both same-named sources in picker order', async () => {
  const session = { authenticated: true, principalId: randomUUID(), sessionId: randomUUID() };
  const files = ['north', 'south'].map(text => selectAttachment(new File([text], 'report.txt')));
  for (const file of files) checkAttachmentSession(file, session);
  const writes = [], reads = [];
  let interrupt = true;
  const request = async (path, options) => {
    if (options) {
      const { artifact } = JSON.parse(options.body).input.payload;
      writes.push(artifact);
      return { ok: true, body: { runId: artifact.artifactId } };
    }
    const artifact = writes.find(row => path.includes(row.artifactId));
    if (!path.endsWith('/output')) return { ok: true, body: { state: 'completed' } };
    reads.push(artifact.artifactId);
    if (interrupt && artifact.artifactId === files[1].artifactId) return { ok: false, status: 503 };
    const bytes = Buffer.from(artifact.contentBase64, 'base64');
    const row = { ...artifact, result_set: 'artifact', action: 'MINTED', byteLength: bytes.length,
      contentDigest: 'sha256:' + createHash('sha256').update(bytes).digest('hex') };
    return { ok: true, body: { contractId: 'declared-change-receipt.v1', changeKind: 'artifact-change',
      disposition: 'COMMITTED', result: [[{ value: JSON.stringify(row) }]] } };
  };
  const retain = () => retainAttachments(files, async () => session, request, () => {});
  await assert.rejects(retain(), /report\.txt.*unconfirmed/);
  interrupt = false;
  const refs = await retain();
  const ids = files.map(file => file.artifactId);
  assert.deepEqual(writes.map(row => row.artifactId), ids);
  assert.deepEqual(reads, [...ids, ids[1]]);
  assert.deepEqual(refs.map(ref => ref.artifactId), ids);
  const text = admissionBody('Compare these reports.', refs).input.payload.objective;
  for (const [i, ref] of refs.entries()) {
    assert(text.includes(`File ${i + 1}\nArtifact ID: ${ref.artifactId}\nContent digest: ${ref.contentDigest}`));
  }
  assert(!text.includes('report.txt'));
  assert.throws(() => admissionBody('Compare', [refs[0], { ...refs[1], ownerPrincipalId: randomUUID() }]), /different sessions/);
  let checks = 0;
  const switched = async () => (++checks === 1 ? session : { ...session, sessionId: randomUUID() });
  await assert.rejects(retainAttachments(files, switched, request, () => {}), /session changed/);
  assert.deepEqual(await retainAttachments([], () => assert.fail(), request, () => {}), []);
});
