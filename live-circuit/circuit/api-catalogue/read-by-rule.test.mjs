// Test evidence only. The catalogue never ships these declarations or stored answers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { hooksOf, recorder, viewDigest } from '../../../tools/coverage/evidence.mjs';
import { digestOf } from '../../../tools/coverage/coverage.mjs';
import { cm } from '../agent/frontend/replay.mjs';
import { W } from '../agent/js/data.js';
import { retainedReview, readerData, readerStart, readerStep, catalogueScreen, catalogueTargets, commandRuns, catalogueBoard } from './js/reader-review.js';
const bundle = JSON.parse(gunzipSync(readFileSync(new URL('../../../docs/frontend-kernel/design/reader.json.gz', import.meta.url))));
const map = JSON.parse(readFileSync(new URL('../../../docs/coverage/api-catalogue-maintenance.json',import.meta.url)));
const D = readerData(bundle,cm,W,true), C = D.catalogue;
const rec = recorder({id:'reader-scenes',client:'node',tool:'live-circuit/circuit/api-catalogue/read-by-rule.test.mjs'});
for (const [name,sc] of Object.entries(bundle.scenes)) test('reader review / ' + name, () => {
  const id = 'frontend-kernel/' + name;
  assert.equal(digestOf(sc),map.scenes.find(x=>x.id===id).digest);
  let S = readerStart(), html = catalogueScreen(D,S);
  for (const ch of sc.chapters) for (const beat of ch.beats) {
    const key = [id,ch.id,beat.id].join('/'), hooks = {};
    for (const a of beat.do ?? []) {
      const targets = new Set();
      catalogueTargets(D,S,targets);
      for (const t of hooksOf(a)) {
        hooks[t] = targets.has(t) && html.includes('data-t="' + t + '"') ? 'found' : 'missing';
        assert.equal(hooks[t],'found',key + ' / ' + t);
      }
      if (a.click) {
        S = readerStep(D,S,a.click);
        html = catalogueScreen(D,S);
        if (a.click.startsWith('fx:')) {
          const board = catalogueBoard(D,S,S.q);
          assert.ok(html.includes(`data-sej-target="${board.id}" data-sej-mode="verify"`), key + ' verifies the command under review');
          assert.equal(board.run.outcome,board.r.expect);
          assert.ok(!board.run.caught && !S.tie);
        }
      }
    }
    assert.ok(!html.includes('[object Object]') && !html.includes('>undefined<'),key);
    rec?.beat(key,{held:true,hooks,view:viewDigest(html)});
  }
});

test('the four command circuits execute each example and distinguish negative controls', () => {
  const runs = commandRuns(D);
  assert.equal(runs.length,24);
  for (const {source,label,run} of runs) {
    const x = C.commands[source].examples.find(e=>e.label===label);
    assert.equal(run.kernel,C.bound.kernel);
    assert.equal(run.caught,null,label);
    assert.equal(run.outcome,x.expect.outcome,label);
  }
  const outcomes = id => runs.filter(x=>x.source===id).map(x=>x.run.outcome);
  assert.deepEqual(outcomes('verify-provider-inspection'),['CONFIRMED_ABSENT','CONFLICT','UNVERIFIED','DECLARATION_CONFIRMED']);
  assert.deepEqual(outcomes('activate-catalogue-change'),['ACTIVATED','IMPORT_REJECTED','ROLLED_BACK','ROLLED_BACK','NOT_ACTIVATED']);
});

test('compare the attached bytes with the child request independently of the claimed hashes', () => {
  const attachment = C.commands['read-code-into-circuit'].examples[0].given.file;
  const request = C.commands['parse-frontend-syntax'].examples[0].given.request;
  const sent = Buffer.from(attachment.content,'base64'), received = Buffer.from(request.source);
  assert.equal(request.file,attachment.name);
  assert.equal(request.bytes,received.length);
  assert.deepEqual(received,sent);
  const digest = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
  assert.equal(digest(received),attachment.digest);
  assert.equal(digest(received),request.digest);
  assert.notEqual(digest(received.subarray(1)),request.digest);
});

import { providerDecision } from './js/consumer.js';
import { canonical } from '../sej/js/declaration.js';

test('the prepared review must match the active revision, provider, scope and command links', () => {
  const request = { ...C.inspection.requested, port: C.bound.port };
  const active = { catalogDigest: digestOf(C), manifest: { generation: C.generations.active.n } };
  const body = { status: 'READ', providerId: request.id, readerReview: { ...bundle, catalogDigest: active.catalogDigest } };
  const read = answer => retainedReview(answer, request, active, C.consumer.id, C.need);
  assert.equal(read(body), body.readerReview);
  assert.equal(read({ ...body, readerReview: null }), null);
  for (const change of [
    record => { record.catalogDigest = 'stale'; },
    record => { record.catalogue.bound.port = 'other'; },
    record => { record.catalogue.inspection.returned.namespace = 'other'; },
    record => { record.catalogue.inspection.scope.snapshot = 'other'; },
    record => { delete record.catalogue.commands[C.order[0]]; },
    record => { delete record.catalogue.boards.inspection; },
  ]) {
    const copy = structuredClone(body);
    change(copy.readerReview);
    assert.equal(read(copy), null);
  }
});

test('a lookup alone never establishes absence, even if the lookup and example agree', () => {
  const {requested,returned,scope,lookup} = C.inspection;
  const body = {providerId:requested.id, status:'READ',reported:'ABSENT',requested,returned,scope};
  const control = {...lookup.key,digest:lookup.digest};
  const references = ['PORT','BINDING','PROFILE','DEPENDENCY','ARTIFACT'].map(kind=>({kind,checked:true}));
  const selection = entries => ({
    scope, pages:[{n:1,more:false,entries}], known:{...lookup,status:'READ',scope}, references,
    receipt:{scope,recorded:C.inspection.receipt.recorded,count:entries.length,
      digest:'sha256:' + createHash('sha256').update(canonical(entries)).digest('hex')}
  });
  const evidence = selection([control]);
  const decide = (proof,answer=body) => providerDecision(requested,answer,proof,scope.generation);
  assert.equal(decide(null),'verdict');
  assert.equal(decide(evidence),'absent');
  assert.equal(decide({...evidence,pages:[]}), 'verdict');
  assert.equal(decide({...evidence,scope:{...scope,snapshot:'different'}}),'verdict');
  assert.equal(decide({...evidence,known:{...evidence.known,reported:'ABSENT'}}),'verdict');
  assert.equal(decide(selection([control,control])),'verdict');
  assert.equal(decide({...evidence,references:[]}), 'verdict');
  const withKey = selection([control,{...requested,digest:control.digest}]);
  assert.equal(decide(withKey),'conflict');
  assert.equal(decide(withKey,{...body,reported:'DECLARED',definitionDigest:control.digest}),'declared');
});
