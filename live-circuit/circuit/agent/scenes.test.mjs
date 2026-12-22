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
// The kept scenes are the plan's coverage map's (docs/coverage/coding-agent.json): the same beats in order, each act that names a hook acting
// through the page's own target for it; an act the scene keeps as its effect (an example, a file attached, a way back or to another address)
// acts through the control or the link that makes it. Run with SFX_COVERAGE=coding-agent, each beat up to a scene's first departure is
// written to the plan's ledger (tools/coverage/evidence.mjs): held when it plays and holds the facts the design pins after it, and each hook
// found where the screen offered the page's target for it before its act.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { problems } from '../contract-check.js';
import { W } from './js/data.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { contracts as sejContracts } from '../sej/js/data.js';
import { evidence, play, factsOf } from './replay.mjs';
import { isDeepStrictEqual } from 'node:util';
import { recorder, viewDigest } from '../../../tools/coverage/evidence.mjs';
import { KEEP, READ } from '../../../tools/frontend-kernel/keeping/commands.mjs';

const MAP = JSON.parse(await readFile(new URL('../../../docs/coverage/coding-agent.json', import.meta.url), 'utf8'));
const mapped = (/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);
/**
 * The targets a kept beat's acts name, once each, in order, as the map's hooks are taken from the design's: an act the scene keeps as its
 * effect is one of its own. @param {{ t: string | null, found: boolean }[]} xs
 */
const slotsOf = (xs) => {
  /** @type {{ t: string | null, found: boolean }[]} */
  const out = [];
  for (const x of xs) { const was = x.t != null ? out.find((y) => y.t === x.t) : null; if (was) was.found ||= x.found; else out.push({ ...x }); }
  return out;
};
/** The targets each act of a kept beat names, read from the evidence alone. @param {any} b */
const keptTargets = (b) => b.do.flatMap((/** @type {any} */ x) => (x.example || x.attach || x.back || x.go ? [{ t: null, found: false }] : [x.click ?? (x.type != null ? `input:${x.type}` : null) ?? x.hover ?? null].filter(Boolean).map((t) => ({ t, found: false }))));

test('the kept scenes are the plan\'s coverage map\'s: every scene, the same beats in order, each act naming a hook through one target of its own', () => {
  assert.deepEqual(Object.keys(evidence.scenes).sort(), MAP.scenes.map((/** @type {any} */ s) => s.id.slice('coding-agent/'.length)).sort());
  for (const s of MAP.scenes) {
    const sc = evidence.scenes[s.id.slice('coding-agent/'.length)], want = mapped(s);
    assert.deepEqual(sc.beats.map((/** @type {any} */ b) => b.id), want.map((/** @type {any} */ b) => b.id.split('/').pop()), s.id);
    for (const [i, b] of sc.beats.entries()) assert.equal(slotsOf(keptTargets(b)).length, want[i].hooks.length, `${s.id} ${b.id}: its acts name ${want[i].hooks.join(', ')}`);
  }
});

const rec = recorder({ id: 'agent-scenes', tool: 'live-circuit/circuit/agent/scenes.test.mjs' });
if (rec) for (const s of MAP.scenes) {
  const id = s.id.slice('coding-agent/'.length), sc = evidence.scenes[id], r = play(sc, false), want = mapped(s);
  let n = 0;
  for (const [i, b] of sc.beats.entries()) {
    const slots = slotsOf(r.targets[b.id] ?? []), hooks = Object.fromEntries(want[i].hooks.map((/** @type {string} */ h, /** @type {number} */ k) => [h, slots[k]?.found ? 'found' : 'missing']));
    const held = b.id in r.facts && !r.found.some((m) => m.startsWith(`${b.id}:`)) && isDeepStrictEqual(factsOf(r.facts[b.id]), factsOf(b.facts));
    const at = r.screens.find((x) => x.beat === b.id);
    rec.beat(want[i].id, { held, hooks, ...(held && at ? { view: viewDigest(at.html) } : {}) });
    if (!held) break;
    n += 1;
  }
  rec.say(`scene ${id}: ${n}/${sc.beats.length} beats held${r.found.length ? `, first departure: ${r.found[0]}` : ''}`);
}

test('the replay covers every Consumers use case: each the design draws by its saved scene, its steps in order, and the platform\'s own by the keeping replay', async () => {
  const catalogue = JSON.parse(await readFile(new URL('../api-catalogue/data/consumers/coding-agent.json', import.meta.url), 'utf8'));
  const cases = new Map(catalogue.cases.map((/** @type {any} */ c) => [c.id, c]));
  for (const [id, sc] of Object.entries(evidence.scenes)) {
    assert.ok(cases.has(id), `the saved scene ${id} is no use case of the catalogue's`);
    assert.deepEqual(sc.beats.map((/** @type {any} */ b) => b.id), cases.get(id).beats, id);
  }
  // A use case no saved scene draws is one the platform added (convert-files, December 15): each of its steps is seen by a need that only
  // makes meet whose commands are the two that keep a conversion, and tools/frontend-kernel/keeping/remaining.test.mjs replays those: it
  // converts files, keeps each through keep-sej-conversion's program, and restores them after a reload through read-sej-conversion's.
  const keeping = new Set([KEEP.id, READ.id]), own = catalogue.cases.filter((/** @type {any} */ c) => !(c.id in evidence.scenes));
  for (const c of own) for (const b of c.beats) {
    const needs = catalogue.needs.filter((/** @type {any} */ n) => (n.seen ?? []).includes(`${c.id}#${b}`)).map((/** @type {any} */ n) => n.id);
    const makes = catalogue.makes.filter((/** @type {any} */ m) => (m.meets ?? []).some((/** @type {string} */ x) => needs.includes(x)));
    assert.ok(makes.length && makes.every((/** @type {any} */ m) => m.commands?.length && m.commands.every((/** @type {string} */ id) => keeping.has(id))),
      `${c.id}#${b} is played by no saved scene and no replay: ${JSON.stringify(makes.map((/** @type {any} */ m) => m.id))}`);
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
