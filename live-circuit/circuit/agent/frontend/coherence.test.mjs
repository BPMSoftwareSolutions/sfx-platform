// The retained design cases are test inputs only. Check the final projected
// operations independently of the predicates that decide whether to draw.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { opFits } from '../../workbench/js/draw.js';
import { dataOfKept } from './replay.mjs';
import { apply, beatsOf, seek, viewHtml } from '../js/frontend.js';
import { inspectionDrawing, inspectionOf, cutOf } from '../js/inspect.js';

const D = dataOfKept();
const scenes = Object.entries(D.scenes).filter(([id]) => id.startsWith('inspect-'));
const examples = {};

test('each inspection beat shows whole, named operations or a complete composition of purposes', () => {
  assert.equal(scenes.length, 13);
  const counts = { whole: 0, composed: 0, unit: 0 };
  for (const [id, scene] of scenes) {
    for (const [i, beat] of beatsOf(scene).entries()) {
      const S = seek(D, id, i + 1);
      if (S.screen !== 'inspect' || S.insp?.mode !== 'code') continue;
      const where = id + '/' + beat.id;
      const v = inspectionDrawing(D, S);
      assert.ok(v, where);
      if (!v.cutting) examples[v.kind] ??= S;
      counts[v.kind]++;
      const original = inspectionOf(D, S.insp.id, S.insp).circuits.find(c => c.id === v.src.id);
      assert.ok(v.reading.interpreted && v.reading.purpose.trim(), where);
      assert.ok(![original.id, original.says, D.inspect.known.mark].includes(v.title), where);
      assert.ok(!Object.values(D.reader.rules).some(r => v.title.includes(r.says.split('{')[0].trim())), where);
      assert.ok(v.src.steps.length >= 1 && v.src.steps.length <= 40, where);
      assert.ok(v.src.steps.filter(st => st.name.startsWith(D.reader.stems.test + '-')).length <= 8, where);
      for (const st of v.src.steps) {
        assert.ok(!v.reading.unknown.has(st.name) && v.reading.steps[st.name][0].trim(), where);
      }
      if (v.kind === 'composed') {
        const scenario = D.decompositions[S.insp.id]?.scenarios.find(s => s.id === S.insp.scenario);
        const source = v.cutting ? cutOf(inspectionOf(D, S.insp.id, S.insp), scenario.at) : original.source;
        assert.deepEqual(v.groups.flatMap(g => g.steps), source.steps.map(st => st.name), where);
        assert.deepEqual(v.src.steps.map(st => st.runs), v.groups.map(g => g.id), where);
      }
      const ops = v.drawn.parts.filter(p => p.kind === 'operation');
      assert.ok(ops.length >= v.src.steps.length, where);
      for (const p of ops) assert.ok(opFits(p.item.name, p.w), where + ' / ' + p.item.name);
    }
  }
  assert.deepEqual(counts, { whole: 87, composed: 6, unit: 22 });
});

test('a purpose opens its own named steps and All purposes restores the composition', () => {
  const S = seek(D, 'inspect-export', beatsOf(D.scenes['inspect-export']).findIndex(b => b.id === 'found') + 1);
  const v = inspectionDrawing(D, S);
  const g = v.groups[0];
  const html = viewHtml(D, S);
  assert.ok(html.includes('data-t="group:' + g.id + '"'));
  const opened = apply(D, S, 'group:' + g.id);
  const unit = inspectionDrawing(D, opened);
  assert.equal(unit.kind, 'unit');
  assert.deepEqual(unit.src.steps.map(st => st.name), g.steps);
  assert.ok(viewHtml(D, opened).includes('All purposes'));
  const restored = apply(D, opened, 'group:all');
  assert.equal(inspectionDrawing(D, restored).kind, 'composed');
});

test('an incomplete, stale, unnamed or unreadable interpretation cannot open a board', () => {
  const S = examples.whole;
  const v = inspectionDrawing(D, S);
  const readings = D.meaning.inspections[S.insp.id].circuits;
  const id = v.src.id, step = v.src.steps[0].name, original = readings[id];
  for (const change of [
    x => { x.title = id; }, x => { x.purpose = ''; }, x => { delete x.steps[step]; },
    x => { x.steps[step] = ['x'.repeat(200), '']; }, x => { x.basis = 'stale'; },
  ]) {
    try {
      readings[id] = structuredClone(original);
      change(readings[id]);
      assert.equal(inspectionDrawing(D, S), null);
      assert.match(viewHtml(D,S), /Interpretation pending/);
      assert.doesNotMatch(viewHtml(D,S), /class="fk-svg fk-csvg fk-cam"/);
    } finally { readings[id] = original; }
  }
});

test('the two comparison boards retain the guard, the split and the parent difference', () => {
  const at = (id, beat) => seek(D, id, beatsOf(D.scenes[id]).findIndex(b => b.id === beat) + 1);
  const proposals = beat => viewHtml(D, at('inspect-proposals', beat));
  const merge = proposals('guard');
  assert.equal((merge.match(/class="fk-srow"/g) ?? []).length, 2);
  assert.equal((merge.match(/<g class="fk-cbadge fk-tie [^"]+" data-t="ptie:7"/g) ?? []).length, 1);
  assert.match(merge, /fk-callout is-red fk-tiecall/);
  assert.equal((proposals('split').match(/class="fk-srow"/g) ?? []).length, 3);
  const restored = at('inspect-proposals', 'reload');
  assert.deepEqual(Object.values(restored.insp.decisions).map(d => d.decision).sort(), ['accept', 'decline']);
  const child = apply(D, at('inspect-structure','earlier'), 'bh:time-child');
  const html = viewHtml(D, child);
  assert.equal((html.match(/class="fk-srow"/g) ?? []).length, 3);
  assert.match(html, /fk-callout is-ok fk-dobserved/);
  assert.match(html, /fk-callout is-red fk-dobserved/);
  assert.match(html, /data-parts="row-time"/);
});

test('the conversion loop binds every accepted name to the writing and never forwards observations', async () => {
  const { inferMeaning } = await import('../js/infer-meaning.js');
  const { openWriting } = await import('../js/review.js');
  const { sha256 } = await import('../../sej/js/declaration.js');
  const B = inspectionOf(D,'run-analysis-app');
  const order = ['run-analysis-app-with-tab','run-analysis-app-read'];
  const circuits = order.map(id => B.circuits.find(c => c.id === id));
  const doc = {
    code:B.code, digest:sha256(B.code), path:'run-analysis/js/app.js', run:'retained', revision:39, order,
    sources:Object.fromEntries(circuits.map(c => [c.id, c.source])),
    trace:Object.fromEntries(circuits.map(c => [c.id, c.trace.map(({ at, line, by, rule, n, form }) => ({ at, line, by, rule, n, form }))])),
    examples:[{ value:'excluded-example' }], observations:['excluded-observation'], kept:{state:'opened'}
  };
  const before = JSON.stringify(doc);
  let calls = 0;
  const reply = async ({ input }) => {
    assert.doesNotMatch(JSON.stringify(input), /excluded-example|excluded-observation/);
    const { evidence } = JSON.parse(input.modelRequest.interaction.messages.at(-1).content);
    const { basis, origin, ...named } = D.meaning.inspections[B.id].circuits[evidence.id];
    assert.equal(input.requestLineage.length, calls);
    assert.deepEqual(evidence.steps.map(st => st.name), doc.sources[evidence.id].steps.map(st => st.name));
    const runId = '11111111-1111-4111-8111-' + String(++calls).padStart(12,'0');
    const {requestId,requestLineage} = input;
    return { runId, output:{ carrierType:'governed-model-response-evidence.v1', requestId, receipt:{requestId, requestLineage, httpStatus:200},
      disposition:'MODEL_RESPONSE_OBTAINED', response:{ format:'json', structuredValue: calls === 1 ? { ...named, steps:{} } : named } } };
  };
  const next = await inferMeaning(D,B.listing,doc,'conversation',reply,()=>true);
  assert.equal(next.pending,undefined, JSON.stringify(next.pending));
  assert.equal(calls,3);
  assert.deepEqual(Object.keys(next.meaning.inspections[B.listing].circuits), order);
  assert.equal(JSON.stringify(doc), before);
  const fresh = dataOfKept({inspection:null,converted:{}});
  const saved = { ...doc, inspection:next };
  const opened = openWriting(fresh, B.listing, saved);
  assert.equal(opened.exact, false);
  assert.ok(fresh.meaning.inspections[opened.id]);
  const S = { screen:'inspect', insp:{ id:opened.id, circuit:order[0], precision:'line', mode:'code' }, form:{} };
  assert.equal(inspectionDrawing(fresh,S)?.kind,'whole');
  openWriting(fresh,B.listing,{ ...saved, run:'another' });
  assert.equal(inspectionDrawing(fresh,S), null);
  const refuse = () => assert.fail('no model request admitted');
  const unsafe = { ...doc, code:doc.code.replace(/[^\n]/g,' ') };
  unsafe.code = unsafe.code.split('\n').map(()=>'const password = "withheld-value"').join('\n');
  unsafe.digest = sha256(unsafe.code);
  assert.equal((await inferMeaning(D,B.listing,unsafe,'conversation',refuse,()=>true)).pending.reason,'withheld');
  assert.equal((await inferMeaning(D,B.listing,doc,'conversation',refuse,()=>false)).pending.reason,'cancelled');
});
