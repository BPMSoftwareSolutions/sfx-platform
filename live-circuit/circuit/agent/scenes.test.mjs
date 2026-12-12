// Every scene of the coding agent design (at the revision docs/coding-agent/design/scenes.json.gz names),
// replayed against the page's own step and apply, as api-catalogue/scenes.test.mjs replays the catalogue's: the person's clicks, keys and
// typing go through js/app.js step, each held to the screen the state before it draws (the page's, or the shell's list as listOf hands it):
// a target not drawn, or disabled, fails. The turns and lines the design's simulation answers arrive through apply, as the stream's events,
// when the scene's clock reaches them; where a scene sends, the page admits the commands step names and the replay takes the design's
// answer (agent.test.mjs holds the admissions). Every output a drawn line names is read once, from the kept evidence, held to its contract.
// After every beat the screen is held to the facts the design pins there: the turns, the lines, the open lines, the live line, the way
// back to the latest, what is queued, the draft, the connection, where the person is away to, the conversations working (the shell's list
// and a project's page) and the revisions the open lines show; and each scene is played again with every detail closed, to its end's facts.
// The repair agent's dock is the shell's (replay.mjs): a beat by the agent is played through the page's step as the person's are. At every beat
// that carries SEJ edits, the engine's one edit path applies them to the world before (the scene's sejWorld and every earlier beat's edits),
// each source the world holds is held to the SEJ source contract, and the beat lands an occurrence that builds or updates a circuit
// (transform.json builds); the world the scene ends with holds, for every program it names, the SEJ of the program's last revision.
// The scenes, their conversations, the design's answers and the facts are the kept evidence, mapped to the page's contracts: test-only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { problems } from '../contract-check.js';
import { W } from './js/data.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { contracts as sejContracts } from '../sej/js/data.js';
import { evidence, play, factsOf } from './replay.mjs';

test('the replay covers every Consumers use case and its design steps in order', async () => {
  const catalogue = JSON.parse(await readFile(new URL('../api-catalogue/data/consumers/coding-agent.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(evidence.scenes).sort(), catalogue.cases.map((/** @type {any} */ c) => c.id).sort());
  for (const c of catalogue.cases) {
    assert.deepEqual(evidence.scenes[c.id].beats.map((/** @type {any} */ b) => b.id), c.beats, c.id);
  }
});
// Every beat that carries SEJ edits applies them through the engine's one edit path, and what it leaves holds the source contract.
for (const [id, sc] of Object.entries(evidence.scenes)) {
  test(`${id}: every beat that builds or updates a circuit carries its SEJ edits, and the world they leave holds`, () => {
    const builds = new Set(W.transform.builds), source = sejContracts.get('contracts/sej-source.schema.json');
    let w = sc.sejWorld;
    for (const [key, src] of Object.entries(w)) assert.deepEqual(problems(source, src), [], `${id}: ${key} starts as a source`);
    for (const b of sc.beats) {
      if (!b.sej?.length) continue;
      const lands = b.do.flatMap((/** @type {any} */ x) => (x.events ?? []).filter((/** @type {any} */ ev) => ev.event === 'line' && builds.has(ev.data.line.object?.kind)));
      assert(lands.length, `${id}#${b.id}: carries edits, and lands an occurrence that builds or updates a circuit`);
      const next = applySejEdits(w, b.sej);
      assert.notDeepEqual(next, w, `${id}#${b.id}: its edits change the world`);
      for (const [key, src] of Object.entries(next)) assert.deepEqual(problems(source, src), [], `${id}#${b.id}: ${key} holds the source contract`);
      w = next;
    }
    // What the edits leave is each program as the reading keeps it at its last revision: every step of its SEJ.
    const programs = Object.values(evidence.programs).filter((/** @type {any} */ P) => P.revisions.at(-1).source?.id in w);
    for (const P of programs) {
      const last = P.revisions.at(-1), src = w[last.source.id];
      for (const [step, x] of Object.entries(last.sej)) assert.deepEqual(src.steps.find((/** @type {any} */ s) => s.name === step)?.expression, x, `${id}: ${last.source.id}'s ${step} is its revision ${last.n}`);
    }
  });
}

for (const [id, sc] of Object.entries(evidence.scenes)) {
  test(`${id}: every beat plays on the page, and holds the facts the design pins after it`, () => {
    const r = play(sc, false);
    assert.deepEqual(r.found, [], `${id} plays`);
    for (const b of sc.beats) assert.deepEqual(factsOf(r.facts[b.id]), factsOf(b.facts), `${id} after ${b.id}`);
  });
  test(`${id}: played with every detail closed, it ends where the design says`, () => {
    const r = play(sc, true);
    assert.deepEqual(r.found, [], `${id} plays closed`);
    assert.deepEqual(factsOf(r.end), factsOf(sc.closed.facts), `${id} ends closed`);
  });
}
