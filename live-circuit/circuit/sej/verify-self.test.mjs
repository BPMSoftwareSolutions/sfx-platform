// @ts-check
// The verifier tested on its own (the audit of December 20, item 15), over the SEJ the API catalogue keeps.
//   Metamorphic: renaming every step of a circuit changes no result. Each obligation keeps its disposition and its reason.
//   Mutation: a seeded fault is caught when some obligation fails where the original's did not. Every catch carries a witness. The
//   rate per operator is a baseline the owner sets a target against (tools/verification/mutants.mjs prints it), not a pass mark here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mutantsOf, standingOf, renamed } from '../../../tools/verification/mutants.mjs';
import dispositions from './data/dispositions.json' with { type: 'json' };

const dir = new URL('../api-catalogue/data/sej/', import.meta.url);
const kept = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));

test('Renaming every step of a circuit changes no result: each obligation keeps its disposition and its reason', () => {
  let n = 0;
  for (const source of kept) {
    const before = standingOf(source), after = standingOf(renamed(source, (x) => `renamed-${x}`));
    assert.deepEqual(after, before, source.id);
    n += before.length;
  }
  assert.ok(n > kept.length, `${n} obligations compared`);
});

test('Every seeded fault the verifier catches is caught with a witness, and some operator catches one', () => {
  const failing = new Set(dispositions.failing);
  let caught = 0;
  for (const source of kept) {
    const before = new Map(standingOf(source).map((x) => [x.kind + '|' + x.at, x.disposition]));
    for (const m of mutantsOf(source)) {
      const killed = standingOf(m.source).filter((x) => failing.has(x.disposition) && !failing.has(before.get(x.kind + '|' + x.at) ?? ''));
      for (const x of killed) assert.ok(x.witness, `${source.id} ${m.operator} ${m.at}: ${x.kind} fails with no witness`);
      if (killed.length) caught++;
    }
  }
  assert.ok(caught > 0, 'no seeded fault was caught');
});
