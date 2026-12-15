import test from 'node:test';
import assert from 'node:assert/strict';
import { batch } from './capture.mjs';

test('publication is passive and activation selects only the checked candidate', () => {
  const publish = batch('publish'), activate = batch('activate');
  const digest = /@digest='sha256:([a-f0-9]{64})'/.exec(publish)[1];
  assert.match(publish, /EXEC model\.store_declaration/);
  assert.doesNotMatch(publish, /EXEC model\.(declare_scenario|put_semantic_definition)/);
  assert.ok(activate.includes("digest='sha256:" + digest + "'"));
  assert.ok(activate.includes("content_digest=0x" + digest));
  assert.match(activate, /EXEC model\.declare_scenario/);
  assert.match(activate, /EXEC model\.put_semantic_definition 'CAPABILITY_DOCUMENT'/);
  assert.doesNotMatch(activate, /REPLACE\(|store_declaration/);
  assert.doesNotMatch(batch('readback'), /\b(EXEC|UPDATE|INSERT|DELETE)\b/i);
  assert.throws(() => batch(''));
});

test('each change fails closed on concurrent selection and digest mismatches', () => {
  for (const step of ['publish', 'activate', 'rollback']) {
    const text = batch(step);
    assert.match(text, /@@TRANCOUNT=0 THROW/);
    assert.match(text, /sp_getapplock.*@LockMode='Update'/);
    assert.match(text, /CAPTURE_REVISION_CHANGED[\s\S]+HASHBYTES[\s\S]+CAPTURE_DOCUMENT_MISSING_OR_CHANGED[\s\S]+CAPTURE_VERIFICATION_FAILED/);
    assert.doesNotMatch(text, /\b(COMMIT|ROLLBACK) TRANSACTION/);
  }
  const active = /@digest='sha256:([a-f0-9]{64})'/.exec(batch('publish'))[1];
  assert.ok(batch('rollback').includes("<>'" + active + "' THROW 51000,N'CAPTURE_REVISION_CHANGED'"));
  assert.match(batch('rollback'), /Restore original observation bounds/);
  assert.doesNotMatch(batch('rollback'), /25165824/);
});
