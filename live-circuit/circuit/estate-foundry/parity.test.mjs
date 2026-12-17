import { sha } from './design.mjs';
import { canonical } from '../sej/js/declaration.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
const D = bundle();
const ok = assert.ok;

test("Compare effects on every boundary revision with the recorded observations and check pins", async () => {
  for (const w of Object.values(D.writings)) for (const k of D.cases.cases) {
    const whole = D.runs[D.subject.writings.find(x => x.rules === w.rules && x.boundary === D.writings[D.roles.first].boundary).id][k.id].observed, mine = D.runs[w.id][k.id].observed;
    ok(JSON.stringify(whole) === JSON.stringify(mine), `${w.id}: ${k.id} ends otherwise than the method written whole`);
  }
  const learned = D.rules.revisions.find((/** @type {any} */ r) => r.learned);
  ok(D.parity[D.roles.before].differ.includes(learned.case), `the case that taught ${learned.learned} differs at revision 1`);
  ok(D.parity[D.roles.final].differ.length === 0, `every case holds at revision 2: ${D.parity[D.roles.final].differ.join(', ')}`);
  ok(D.parity[D.roles.final].reached.length === D.parity[D.roles.final].outcomes.length, 'every outcome reached at revision 2');
  assert.equal(D.measures.structure[D.roles.final].sites, D.measures.identitySites.after);
  const origin = D.cases.cases.find(k => k.id === learned.case);
  const [line, catchReading] = Object.entries(D.model.holes).find(([line]) => origin.original.lines.includes(Number(line)));
  const affected = D.cases.cases.filter(k => k.original.lines.includes(Number(line)) &&
    !catchReading.takes.includes(k.original.lines[0]));
  assert.deepEqual(D.parity[D.roles.before].differ, affected.map(k => k.id));

  const R = D.replacement;
  const head = D.code.lines.slice(R.lines[0] - 1, D.code.method.line).join('\n');
  ok(R.after.startsWith(head.slice(0, head.lastIndexOf('{')).trimEnd()), 'the replacement keeps the annotations and the head');
  ok(/^sha256:[0-9a-f]{64}$/.test(R.pins.doc[D.writings[D.roles.final].root].digest), 'the composition is pinned by digest');


  const final = D.writings[D.roles.final];
  for (const [id, source] of Object.entries(final.sources)) {
    const digest = id === final.root ? R.pins.doc[id].digest : R.pins.doc.modules[id];
    assert.equal(digest, sha(canonical(id === final.root ? final.sources : source)), id);
  }
});
