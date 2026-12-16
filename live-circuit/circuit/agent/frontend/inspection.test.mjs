// The captured design writing is test evidence only. Exercise the same adapter used for saved conversions.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { relationsOf } from '../js/relations.js';
import { validateDecomposition, compositionOf } from '../js/decompose.js';
import { keepReview } from '../js/review.js';
import { packOf, unpackOf } from '../js/kept.js';
import { dataOfKept } from './replay.mjs';
import * as F from '../js/frontend.js';
import { inspectionOf, answersOf, inspectInitial } from '../js/inspect.js';
import { sha256 } from '../../sej/js/declaration.js';

const D = dataOfKept({ inspection: null, converted: {} });
const E = dataOfKept();
const b = inspectionOf(E, 'run-analysis-app'), id = b.listing;
const doc = {
  code: b.code, digest: sha256(b.code), path: 'run-analysis/js/app.js', run: 'retained', revision: 39,
  order: b.circuits.map(x => x.id),
  sources: Object.fromEntries(b.circuits.map(x => [x.id, x.source])),
  trace: Object.fromEntries(b.circuits.map(x => [x.id, x.trace.map(({ at, line, by, rule, n, form }) =>
    ({ at, line, by, rule, n, form }))])),
  kept: { state: 'opened' },
};

const open = (writing, url) => {
  D.converted[id] = writing;
  return F.inspectFile(D, F.initial(D, {screen:'file', file:id}), id, url);
};
test('the recorded writing has the reviewed step, and the four independent field credits', () => {
  assert.equal(b.circuits.length, 144);
  // The adopted bundle has three more steps than the count quoted in decision 16.
  assert.equal(b.circuits.reduce((n,c) => n + c.source.steps.length, 0), 3823);
  const saved = b.written.saved['global-25'];
  assert.equal(saved.pointer, '/sources/run-analysis-app-read/steps/24');
  assert.deepEqual(doc.sources['run-analysis-app-read'].steps[24], saved.step);
  const relations = relationsOf(E.reader, b.circuits);
  assert.equal(b.written.reviewed.length, 4);
  for (const r of b.written.reviewed) {
    if (r.type) {
      const credit = relations.find(x => x.circuit === r.circuit && x.step === r.step && x.node === r.type);
      assert.ok(credit && b.code.slice(credit.start,credit.end).startsWith(r.text), r.step);
      continue;
    }
    const start = b.code.split('\n').slice(0,r.line-1).join('\n').length + r.cols[0];
    assert.equal(b.code.slice(start,start + r.text.length), r.text);
    assert.ok(relations.some(x => x.circuit === r.circuit && x.step === r.step && x.field === r.field &&
      x.start === start && x.end === start + r.text.length), r.text);
  }
});

test('a line-only trace links raw SEJ, never a guessed range or an agreement', () => {
  let S = open(doc);
  assert.equal(S.insp.precision, 'line');
  assert.ok(!F.targets(D,S).has('precision:exact'));
  S = F.apply(D, S, 'line:605');
  const target = 'credit:run-analysis-app-read/global-25';
  assert.ok(F.targets(D,S).has(target));
  assert.ok(F.viewHtml(D,S).includes('data-t="' + target + '"'));
  S = F.apply(D, S, target);
  const A = answersOf(D, S);
  assert.equal(A.where.id, 'line');
  assert.equal(A.agree.id, 'unobserved');
  const url = F.reviewAddress(D,S);
  assert.equal(open(doc,url).insp.step, 'global-25');
  assert.throws(() => open({...doc,run:'different'},url), /STALE_INSPECTION/);
  assert.throws(() => open({...doc,code:doc.code+' '}), /WRITING_UNAVAILABLE/);
});

test('an unselected address opens a retained responsibility map, while a source link opens the code', () => {
  const sc = { inspects:b.id };
  const pair = F.reviewAddress(E,{insp:inspectInitial(E,sc)});
  assert.equal(inspectInitial(E,{...sc,opens:pair}).mode, 'file');
  const selected = inspectInitial(E,{...sc,opens:pair+'&at=605'});
  assert.equal(selected.mode,'code');
  assert.equal(selected.sel.line,605);
});

test('an uninterpreted writing has source navigation and no diagram, including after reload', () => {
  const address = F.reviewAddress(D,open(doc));
  const S = open(doc,address);
  const html = F.viewHtml(D,S);
  assert.match(html, /Interpretation pending/);
  assert.doesNotMatch(html, /data-step-picker|data-focus=|class="fk-svg fk-csvg fk-cam"/);
  assert.equal(S.insp.sel,null);
  assert.equal(F.reviewAddress(D,S),address);
  const c = b.circuits.find(c=>c.id===S.insp.circuit || c.id===doc.order[0]);
  const trace = c.trace.find(t=>c.source.steps.some(st=>st.name===t.at));
  const line = F.apply(D,S,'line:'+trace.line);
  const step = F.apply(D,line,'credit:'+c.id+'/'+trace.at);
  assert.match(F.viewHtml(D,open(doc,F.reviewAddress(D,step))), /Interpretation pending/);
  assert.equal(step.insp.sel.line,trace.line);
  assert.equal(open(doc,F.reviewAddress(D,step)).insp.step,trace.at);
  assert.equal(answersOf(D,step).agree.id,'unobserved');
});

test('exact positions require the retained reading and every span to be in bounds', () => {
  const full = {...doc, circuits:b.circuits, sourceReading:{...b.reading,digest:doc.digest},
    trace:Object.fromEntries(b.circuits.map(c => [c.id,c.trace]))};
  assert.equal(open(full).insp.precision, 'exact');
  assert.equal(open({...full, sourceReading:{...full.sourceReading,digest:'stale'}}).insp.precision,'line');
  const broken = structuredClone(full);
  broken.trace[doc.order[0]][0].span = [-1,100];
  assert.equal(open(broken).insp.precision, 'line');
});

test('decomposition resolves the original circuits and refuses missing and duplicate assignments', () => {
  const x = E.decompositions[b.id];
  validateDecomposition(b,x);
  assert.throws(() => validateDecomposition(b,{...x,scenarios:[...x.scenarios,x.scenarios[0]]}));
  const bad = structuredClone(x);
  bad.scenarios[0].at.circuit = 'missing';
  assert.throws(() => validateDecomposition(b,bad));
  const compositions = x.responsibilities.filter(r=>r.scenarios.length).map(r=>compositionOf(x,r,'embody'));
  assert.ok(compositions.some(s => s.steps.some(step=>step.runs && step.when)));
});

test('review readback is bound to the writing and refuses a concurrent change before submission', async () => {
  const S = open(doc), B = D.inspections[S.insp.id];
  let kept = await packOf(doc), writes = 0;
  const call = async (url, init) => {
    if (init) {
      kept = JSON.parse(init.body);
      writes++;
      return {status:200,body:{contractId:'sej-conversion-kept.v1',path:doc.path}};
    }
    return {status:200,body:{contractId:'sej-conversion.v1',path:doc.path,kept}};
  };
  const decisions = {p:{decision:'accept',basis:B.writing.digest}};
  const next = await keepReview({ ...doc, requirement: 'derived from the reader' },B,{...S.insp,decisions},call);
  assert.deepEqual(open(next).insp.decisions, decisions);
  const readBack = await unpackOf(kept,doc.path);
  assert.deepEqual(readBack.sources,doc.sources);
  assert.ok(!Object.hasOwn(readBack, 'requirement'));
  await assert.rejects(keepReview(doc,B,S.insp,call), /STALE_INSPECTION/);
  assert.equal(writes,1);
});
