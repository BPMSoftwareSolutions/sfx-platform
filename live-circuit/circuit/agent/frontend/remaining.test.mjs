// Success means keeping rule output for the caller. Only a verified, complete
// writing for the served source can leave the queue as Converted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataOfKept } from './replay.mjs';
import * as F from '../js/frontend.js';
import { conversionHtml } from '../js/repairs.js';
import { packOf } from '../js/kept.js';
import { readConversion, runBatch, statusOf, patternKeys, repairGroups } from '../js/remaining.js';
import { sha256 } from '../../sej/js/declaration.js';

const path = 'console-data.js', code = 'export const f = x => x;';
const doc = { path, code, digest: sha256(code), sources: { f: { id: 'f', steps: [{ name: 'answer' }], outcomes: [{ classification: 'success' }] } }, order: ['f'], revision: 32,
  original: { kind: 'library' }, ports: { f: { source: 'f' } }, functions: 1, whole: 1, holes: [], unresolved: [], kept: { state: 'kept' } };
const row = (html, id) => html.split('data-file="' + id + '"')[1]?.split('</tr>')[0];

test('a fresh list and the Coding agent offer the same operation, without changing the installed count', () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' });
  const id = 'circuit/' + path;
  D.converted[id] = doc;
  const html = F.viewHtml(D, S);
  assert.match(row(html, id), />Converted</);
  assert.match(html, /Converted · installed/);
  assert.match(html, /24 of 181 on the kernel/);
  assert.equal(F.remaining(D, S).length, 156);
  assert.ok(!F.remaining(D, S).some(f => D.documents[f.id] || f.id === id));
  for (const view of [html, conversionHtml(D, S)]) assert.match(view, /data-t="batch:start"/);
  assert.ok(F.targets(D, S).has('batch:start'));
  Object.assign(D.batch, { running: true, active: [id], done: 1, total: 2 });
  assert.ok(!F.targets(D, S).has('batch:start'));
  assert.ok(!F.targets(D, S).has('rules:' + id));
  assert.match(conversionHtml(D, S), /data-t="batch:stop"/);
  assert.ok(F.targets(D, S).has('batch:stop'));
});

test('while restoring, a live row never claims Code or offers replacement before its saved state is known', () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' }), id = 'circuit/download.js';
  D.whole = true;
  for (const item of [undefined, { kept: { state: 'reading' } }, { kept: { state: 'unread' } }]) {
    if (item) D.converted[id] = item;
    const html = F.viewHtml(D, S);
    assert.match(row(html, id), item?.kept.state === 'unread' ? /Check failed/ : /Checking…/);
    assert.doesNotMatch(row(html, id), />Code</);
    assert.match(html, /157 unchecked · 0 remaining/);
    // A failed check leaves the explicit individual retry available.
    assert.equal(F.targets(D, S).has('rules:' + id), item?.kept.state === 'unread');
    assert.ok(F.targets(D, S).has('batch:start'));
  }
  D.converted[id] = { kept: { state: 'none' } };
  assert.match(row(F.viewHtml(D, S), id), />Code</);
  assert.ok(F.targets(D, S).has('rules:' + id));
  D.converted[id] = doc;
  assert.match(row(F.viewHtml(D, S), id), />Converted</);
});

test('the remaining count includes partial and failed retries, and saving has its own state', () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' });
  const [a, b, c] = F.remaining(D, S);
  for (const f of F.remaining(D, S)) D.converted[f.id] = doc;
  D.converted[a.id] = { ...doc, holes: [{ node: 'CallExpression' }] };
  D.converted[b.id] = { ...doc, order: [] };
  assert.deepEqual(F.remaining(D, S).map(f => f.id), [a.id, b.id]);
  for (const view of [F.viewHtml(D, S), conversionHtml(D, S)])
    assert.match(view, /179 converted · 2 remaining \(1 partial · 1 failed\)/);
  D.converted[c.id] = { ...doc, kept: { state: 'keeping' } };
  assert.equal(statusOf(D.converted[c.id]), 'keeping');
  assert.equal(F.targets(D, S).has('rules:' + c.id), false);
  assert.match(F.viewHtml(D, S), /178 converted · 3 remaining \(1 partial · 1 failed\)/);
});

test('a reload checks the caller’s kept writing against the served source, including same-length changes', async () => {
  const kept = await packOf(doc);
  const get = async () => ({ status: 200, body: { contractId: 'sej-conversion.v1', path, kept } });
  assert.equal(statusOf(await readConversion(path, get, async () => code)), 'converted');
  assert.equal(statusOf(await readConversion(path, get, async () => code.replace('f', 'g'))), 'stale');
  assert.equal(statusOf(await readConversion(path, get, async () => null)), 'unread');
  assert.equal(statusOf(await readConversion(path, async () => ({ status: 503 }), async () => code)), 'unread');
  assert.equal(statusOf(await readConversion(path, async () => ({ status: 200, body: { ...(await get()).body, path: 'other.js' } }), async () => code)), 'unread');
  assert.equal(statusOf(await readConversion(path, async () => ({ status: 200, body: { ...(await get()).body, kept: null } }), assert.fail)), 'code');
});

test('holes, unresolved links, missing ports, empty and unsaved results never count as conversions', () => {
  for (const patch of [{ holes: [{ node: 'CallExpression' }] }, { unresolved: [{}] }, { whole: 0 },
    { order: ['f','missing'] }])
    assert.equal(statusOf({ ...doc, ...patch }), 'partial');
  assert.equal(statusOf({ ...doc, kept: { state: 'refused' } }), 'failed');
  assert.notEqual(statusOf({ ...doc, kept: undefined }), 'converted');
});

test('an empty writing like download.js fails in the list, rollup and detail after reload', async () => {
  const path = 'download.js', id = 'circuit/' + path;
  const empty = { ...doc, path, file: id, sources: {}, ports: {}, order: [], whole: 0, functions: 0,
    holes: Array.from({ length: 19 }, () => ({ node: 'ImportSpecifier', line: 1, source: 'load' })),
    unresolved: [{ dependency: 'other.js', reason: 'incomplete dependency' }], callers: {}, members: [], trace: {} };
  const kept = await packOf(empty);
  const restored = await readConversion(path, async () => ({ status: 200, body: { contractId: 'sej-conversion.v1', path, kept } }), async () => code);
  for (const d of [restored, { ...doc, sources: {} }, { ...doc, holes: [{ source: 'f' }] }, { ...doc, sources: { f: { id: 'f' } } }])
    assert.equal(statusOf(d), 'failed');
  const D = dataOfKept({ converted: { [id]: restored } }), S = F.initial(D, { screen: 'files' });
  const html = F.viewHtml(D, S);
  assert.match(row(html, id), />Failed</);
  assert.match(html, /0 partial · 1 failed/);
  assert.match(F.viewHtml(D, F.apply(D, S, 'file:' + id)), /Conversion failed/);
  assert.ok(F.remaining(D, S).some(f => f.id === id));
});

test('bounded queue rechecks before writing, isolates failures and waits for the last save', async () => {
  const files = ['saved','new','stale','unknown','partial','bad','last'].map(id => ({ id }));
  const state = {}, work = [];
  let active = 0, peak = 0;
  await runBatch(state, files, {
    current: () => true, change() {},
    read: async id => ({ saved: doc, stale: { stale: true }, unknown: { kept: { state: 'unread' } }, partial: { ...doc, holes: [{}] } })[id],
    convert: async id => {
      if (id === 'bad') throw Error('NOT_WRITTEN');
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setTimeout(resolve, 5));
      work.push(id);
      active--;
    }
  });
  assert.ok(peak > 0 && peak <= 3);
  assert.deepEqual(work.sort(), ['last','new','partial','stale']);
  assert.equal(state.errors.bad, 'NOT_WRITTEN');
  assert.equal(state.done, files.length);
  assert.equal(state.running, false);
  assert.deepEqual(state.active, []);
});

test('an unavailable read pauses the queue, preserves saved work and counts unchecked files separately', async () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' });
  const files = F.remaining(D, S).slice(0, 10);
  const started = [];
  await runBatch(D.batch, files, {
    current: () => true, change() {},
    read: async id => {
      started.push(id);
      return D.converted[id] = await readConversion(path, async () => ({ status: 502, code: 'UPSTREAM_UNAVAILABLE' }), assert.fail);
    },
    convert: assert.fail
  });
  assert.equal(started.length, 3);
  assert.equal(D.batch.running, false);
  for (const html of [F.viewHtml(D, S), conversionHtml(D, S)]) {
    assert.match(html, /3 unchecked · 154 remaining \(0 partial · 0 failed\)/);
    assert.match(html, /Paused.*UPSTREAM_UNAVAILABLE/);
    assert.match(html, /batch:start/);
  }
  await runBatch(D.batch, files, {
    current: () => true, change() {},
    read: async id => D.converted[id] = doc, convert: assert.fail
  });
  assert.equal(D.batch.done, files.length);
  assert.doesNotMatch(F.viewHtml(D, S), /Paused|unchecked/);
});

test('stop drains started work and a changed page admits nothing further', async () => {
  for (const leave of [false, true]) {
    const state = {}, started = [];
    let current = true;
    await runBatch(state, Array.from({ length: 9 }, (_, id) => ({ id })), {
      current: () => current, change() {},
      read: async () => { if (leave) current = false; },
      convert: async id => { started.push(id); state.stop = true; }
    });
    assert.equal(started.length, leave ? 0 : 1);
    assert.equal(state.running, false);
  }
});

test('each shared dependency counts once per saved file, with failed, partial and learned results separate', () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' });
  const [a,b,c,d] = F.remaining(D, S);
  const link = { dependency: 'agent/syntax.js', reason: 'incomplete dependency' };
  D.converted[a.id] = { ...doc, unresolved: [link,link], holes: [{node:'CallExpression',text:'never show this'}] };
  D.converted[b.id] = { ...doc, order: [], sources: {}, unresolved: [link] };
  D.converted[c.id] = { ...doc, unresolved: [link], stale: true };
  D.converted[d.id] = { ...doc, unresolved: [link], kept: {state:'unread'} };
  const groups = repairGroups(D.inventory.files, D.converted);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].failed, 1);
  assert.equal(groups[0].partial, 1);
  assert.deepEqual(groups[0].ids.sort(), [a.id,b.id].sort());
  assert.deepEqual(patternKeys(D.converted[a.id]), [groups[0].key]);
  const opened = F.apply(D, S, 'patterns:toggle');
  assert.match(F.viewHtml(D,S), /aria-expanded="false"/);
  assert.ok(F.targets(D,S).has('patterns:toggle'));
  for (const html of [F.viewHtml(D,opened), conversionHtml(D,opened)]) {
    assert.match(html, /aria-expanded="true"/);
    assert.match(html, /agent\/syntax\.js/);
    assert.match(html, /Retry group/);
    assert.doesNotMatch(html, /never show this/);
  }
  assert.ok(!F.targets(D,S).has('pattern:' + groups[0].key));
  assert.ok(F.targets(D,opened).has('pattern:' + groups[0].key));
  D.batch.running = true;
  assert.match(F.viewHtml(D,opened), /aria-expanded="true"/);
  assert.ok(!F.targets(D,opened).has('pattern:' + groups[0].key));
});

test('group retry rechecks membership after restoring current results', async () => {
  const files = ['same','other','saved','stale'].map(id => ({id})), work = [];
  const gap = { ...doc, holes: [{node:'BreakStatement'}] };
  const [pattern] = patternKeys(gap);
  await runBatch({}, files, {
    current: () => true, change() {}, pattern,
    read: async id => ({ same:gap, other:{...gap,holes:[{node:'Literal'}]}, saved:doc, stale:{...gap,stale:true} })[id],
    convert: async id => { work.push(id); }
  });
  assert.deepEqual(work, ['same']);
});

test('a learned retry selects older matching failures once and rechecks each before admission', async () => {
  const D = dataOfKept(), S = F.initial(D, { screen: 'files' });
  const [a,b,c,d,e,f,g] = F.remaining(D, S);
  const previous = { ...doc, holes: [{node:'BreakStatement'},{node:'CallExpression'}] };
  const lesson = { before:{state:'failed',revision:32,run:'old'}, after:{run:'new',revision:33},
    digest:doc.digest, patterns:patternKeys(previous), fixtures:1, circuits:1 };
  D.converted[a.id] = { ...doc, revision:33, run:'new', lesson };
  D.converted[b.id] = previous;
  D.converted[c.id] = { ...previous, sources:{}, order:[] };
  D.converted[d.id] = { ...previous, revision:33 };
  D.converted[e.id] = { ...previous, stale:true };
  D.converted[f.id] = { ...previous, holes:[{node:'NewExpression'}] };
  D.converted[g.id] = { ...previous, revision:34 };
  const opened = F.apply(D, S, 'patterns:toggle');
  for (const html of [F.viewHtml(D,opened),conversionHtml(D,opened)])
    assert.match(html,/Retry learned patterns · 2/);
  assert.ok(F.targets(D,opened).has('batch:learned'));
  assert.ok(!F.targets(D,S).has('batch:learned'));
  const plan = F.learnedRetries(D,opened), work = [];
  assert.deepEqual(plan.files.map(x => x.id),[b.id,c.id]);
  await runBatch({},plan.files,{ current:()=>true, change() {}, eligible:plan.eligible,
    read:async id=>id === c.id ? { ...previous,revision:33 } : previous,
    convert:async id=>{ work.push(id); } });
  assert.deepEqual(work,[b.id]);
  for (const patch of [{after:{run:'other',revision:33}}, {fixtures:0}, {digest:'wrong'}, {before:null},
    {after:{run:'new',revision:99}}, {circuits:2,fixtures:2}]) {
    D.converted[a.id].lesson = { ...lesson,...patch };
    assert.equal(F.learnedRetries(D,opened).files.length,0);
    assert.ok(!F.targets(D,opened).has('batch:learned'));
  }
});

test('a catch-up after reload checks only changed or never written files, leaving earlier attempts intact', () => {
  const D = dataOfKept(), S = F.initial(D, {screen:'files'});
  const [a,b,c,d,e] = F.remaining(D,S);
  D.converted[a.id] = {kept:{state:'none'}};
  D.converted[b.id] = {kept:{state:'stale'},stale:true};
  D.converted[c.id] = {kept:{state:'unread'}};
  D.converted[d.id] = {...doc,holes:[{node:'CallExpression'}]};
  D.converted[e.id] = {file:e.id,failed:'INVALID_SEJ_SOURCE',run:'abc12345',order:[],sources:{},callers:{},holes:[],unresolved:[],kept:{state:'opened'},review:{runs:{rules:'abc12345'}}};
  assert.deepEqual(F.freshFiles(D,S).map(f=>f.id),[a.id,b.id]);
  assert.match(F.viewHtml(D,S),/Convert new and changed · 2/);
  assert.ok(F.targets(D,S).has('batch:fresh'));
  const opened = F.apply(D,S,'file:'+e.id);
  assert.ok(F.targets(D,opened).has('rules:'+e.id));
  const view = F.viewHtml(D,opened);
  assert.match(view,/INVALID_SEJ_SOURCE/);
  assert.match(view,/run-analysis\?run=abc12345/);
  D.batch.running = true;
  assert.ok(!F.targets(D,S).has('batch:fresh'));
});
