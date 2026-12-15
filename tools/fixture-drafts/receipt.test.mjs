import test from 'node:test';
import assert from 'node:assert/strict';
import { batch } from './receipt.mjs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('the receipt and its eleven callers are guarded, published separately, and reversible', () => {
  const publish = batch('publish','baseline'), activate = batch('activate','baseline'), rollback = batch('rollback','baseline');
  const hashes = [...publish.matchAll(/@digest='sha256:([a-f0-9]{64})'/g)].map(m => m[1]);
  assert.equal(new Set(hashes).size, 23);
  assert.doesNotMatch(publish, /sp_executesql/);
  for (const sql of [activate, rollback]) {
    assert.doesNotMatch(sql, /store_declaration|DROP PROCEDURE/i);
    assert.match(sql, /@@TRANCOUNT=0 THROW/);
    assert.match(sql, /sp_getapplock/);
    assert.equal(sql.match(/EXEC sys.sp_executesql @stmt/g).length, 11);
    for (const hash of hashes) assert.ok(sql.includes(hash));
  }
  for (let i = 1; i < hashes.length; i += 2) {
    assert.ok(activate.indexOf(hashes[i]) < activate.indexOf(hashes[i+1]));
    assert.ok(rollback.indexOf(hashes[i]) > rollback.indexOf(hashes[i+1]));
  }
  assert.doesNotMatch(batch('readback'), /\b(EXEC|UPDATE|INSERT|DELETE)\b/i);
  assert.throws(() => batch(''));
});

test('the installed collector excludes protected data before packing session state', () => {
  const sql = batch('publish','baseline');
  assert.match(sql, /fixture\.evidence\..*\+@scope/);
  assert.match(sql, /@bytes>262144 RETURN/);
  assert.match(sql, /@next COLLATE .*UTF8\)\)>1572864 RETURN/);
  assert.match(sql, /DATALENGTH\(@blob\)>158000 RETURN/);
  assert.match(sql, /@batch=@doc OUTPUT/);
  assert.match(sql, /@chunk varbinary\(7900\)/);
  assert.match(sql, /@key=@countKey,@value=NULL/);
  assert.match(sql, /credentialBinding.*BOUND.*detail":null/);
  assert.match(sql, /SESSION_CONTEXT\(N''fixture.opt#0''\)\)=@scope/);
  for (const field of ['authorization','clientsecret','credentialreference','vaultkeyhandle','classified','privatekey','headers']) {
    assert.ok(sql.includes(field) && sql.indexOf(field) < sql.indexOf('COMPRESS(@next)'));
  }
  assert.match(sql, /ISJSON\(p.v\)=1/);
  assert.match(sql, /generate-executive-financial-report\.review-model/);
  assert.doesNotMatch(sql, /AVGO|299a7738/);
});

test('the upgrade captures every outer objective and keeps the guarded collector reversible', () => {
  const publish = batch('publish'), activate = batch('activate'), rollback = batch('rollback');
  const pins = [...publish.matchAll(/@digest='sha256:([a-f0-9]{64})'/g)].map(m => m[1]);
  assert.equal(pins.length, 2);
  assert.doesNotMatch(publish, /sp_executesql|MSFT|AVGO/);
  const edits = [...publish.matchAll(/,N'((?:[^']|'')*)',N'((?:[^']|'')*)'\)/g)]
    .map(m => m.slice(1).map(t => t.replaceAll("''","'")));
  const [scope, filter, opening] = edits;
  assert.match(opening[0], /captureFixtureEvidence/);
  assert.doesNotMatch(opening[1], /captureFixtureEvidence|conversationId/);
  assert.match(opening[1], /OPENJSON\(@stack\).*?=0/);
  assert.match(opening[1], /prepare-catalogue:input/);
  const base = readFileSync(new URL('capture-answer.sql', import.meta.url), 'utf8');
  const next = base.replace(...scope).replace(...filter);
  assert.equal(createHash('sha256').update(next,'utf16le').digest('hex'), pins[0]);
  assert.ok(next.includes('$.request.context.opaqueCredentialBinding'));
  assert.ok(next.endsWith(base.slice(base.indexOf('-- Reject the entire answer'))));
  for (const sql of [activate, rollback]) {
    assert.doesNotMatch(sql, /store_declaration|DROP PROCEDURE/i);
    assert.equal(sql.match(/EXEC sys.sp_executesql @stmt/g).length, 2);
    for (const pin of pins) assert.ok(sql.includes(pin));
  }
  assert.throws(() => batch('publish', 'other'));
});
