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
