import test from 'node:test';
import assert from 'node:assert/strict';
import { batch, collector } from './chunks.mjs';
import { createHash } from 'node:crypto';

test('chunk capture keeps the protected-field checks ahead of compression with no payload or packet budget', () => {
  for (const marker of ['authorization', 'classified', 'credentialreference', 'opaquecredentialbinding', 'privatekey', 'ISJSON(p.v)']) {
    assert.ok(collector.includes(marker) && collector.indexOf(marker) < collector.indexOf('COMPRESS('));
  }
  assert.doesNotMatch(collector, /262144|524288|1572864|12000|138000|158000|85000|@n<128/);
  assert.match(collector, /DEALLOCATE GLOBAL/);
  assert.match(collector, /EVIDENCE_PACKET_MISSING/);
  assert.match(collector, /COMPRESS\(SUBSTRING\(@raw,@pos,49152\)\)/);
  assert.match(collector, /ORDER BY ordinal/);
  assert.match(collector, /ORDER BY i/);
  assert.doesNotMatch(collector, /MSFT|AVGO|INSERT (?!@)/);
});
test('the shared collector and five writers publish as a checked batch with separate activation and rollback', () => {
  const preview=batch('preview'), publish=batch('publish');
  assert.doesNotMatch(preview, /store_declaration|replace_port_configuration/);
  assert.match(publish, /store_declaration/);
  assert.doesNotMatch(publish, /replace_port_configuration/);
  assert.ok(publish.includes(createHash('sha256').update(collector,'utf16le').digest('hex')));
  const port = publish.slice(publish.indexOf('SET @s=STUFF(@s,@a'),publish.indexOf('SET @next=JSON_MODIFY(@old'));
  assert.match(port, /sfx_fixture_port_/);
  assert.doesNotMatch(port, /EXEC analysis.fixture_evidence|GRANT/i);
  for (const b of [publish, batch('activate'), batch('rollback')]) {
    assert.match(b, /STALE_DECLARATION/);
    assert.equal(b.match(/N'[0-9a-f]{64}'/g).length, 12);
    assert.match(b,/sp_getapplock/);
  }
  for (const b of [batch('activate'), batch('rollback')]) {
    assert.match(b,/UNPUBLISHED_TARGET/);
    assert.match(b,/ACTIVATION_MISMATCH/);
    assert.match(b,/model.replace_port_configuration/);
  }
  assert.doesNotMatch(batch('readback'),/EXEC |store_declaration/);
  assert.throws(()=>batch('other'));
});
