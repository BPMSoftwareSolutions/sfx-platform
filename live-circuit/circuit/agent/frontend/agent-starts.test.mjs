// Conversion is agentic from the start (the owner's decision, 2026-12-21): once conversion makes a revision, the coding agent makes its
// assembly itself, with no press, and the engineer's first sight is an assembled architecture to review. Opening, refreshing or selecting
// starts nothing. Project code never falls back to a wall of source circuits: once a revision runs and no scenario is kept for it, the
// board stands where the assembly goes and says how it stands (being made, not made and why, not available, or not made yet), and All
// circuits still shows the revision as the code reads it. Replayed on the kept stock scene, at the beat its revision first runs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataOfKept, beatOf } from './replay.mjs';
import * as F from '../js/frontend.js';
import * as IDE from '../js/ide.js';

const D = dataOfKept(), on = { ...D, proposes: true };
const S = beatOf(D, 'stock', 'fixtures/twelve');

test('a revision conversion makes starts the agent on its assembly, with no press; opening starts nothing', () => {
  const c = IDE.here(D, S);
  assert.ok(c.rev, 'the beat shows a revision');
  assert.equal(IDE.agentStarts(on, S, false), true, 'the revision differs from the project as opened: conversion made it, and the agent starts');
  assert.equal(IDE.agentStarts(on, S, true), true, 'a project made on the page starts the agent on its revision');
  const opened = { ...S, ide: { ...S.ide, opened: c.rev.files } };
  assert.equal(IDE.agentStarts(on, opened, false), false, 'a revision kept before, only opened, starts nothing');
  assert.equal(IDE.agentStarts({ ...D, proposes: false }, S, true), false, 'not where the active catalogue serves no proposal');
  assert.equal(IDE.agentStarts({ ...on, proposing: { busy: true } }, S, true), false, 'never twice at once');
  assert.equal(IDE.agentStarts(on, beatOf(D, 'stock', 'ask/write'), true), false, 'not before a revision runs');
});

test('the board never falls back to every circuit: it stands where the assembly goes, and All circuits still shows them', () => {
  const W = D.ide.scenarios;
  for (const [data, word] of [[{ ...on, proposing: { busy: true } }, W.working], [on, W.noAssembly], [{ ...on, proposing: { busy: false, code: 'NOT_PROPOSED' } }, W.notMade], [{ ...D, proposes: false }, W.unavailable]]) {
    const board = IDE.scenarioBoardHtml(data, S);
    assert.ok(board.includes('fk-idwork') && [word, word.replace(/'/g, '&#39;'), word.replace(/'/g, '&#x27;')].some((w) => board.includes(w)), `the board says ${word}`);
    assert.ok(!board.includes('data-t="src:'), 'no circuit of the reading is drawn');
    assert.ok(board.includes('data-t="alt:circuits"'), 'All circuits stays one press away');
    const t = F.targets(data, S);
    assert.ok(t.has('alt:circuits') && ![...t].some((x) => x.startsWith('src:') || x.startsWith('part:')), 'the targets are what the board draws');
  }
  assert.ok(F.targets(on, S).has('sca:propose'), 'a revision kept before is offered to the agent on the person\'s press');
  const all = F.apply(on, S, 'alt:circuits');
  assert.ok(IDE.scenarioBoardHtml(on, all).includes('data-t="src:') && !IDE.scenarioBoardHtml(on, all).includes('fk-idwork'), 'All circuits shows the reading');
  assert.equal(F.viaOf(on, S, `part:${[...F.targets(on, all)].find((x) => x.startsWith('part:'))?.slice(5)}`), 'alt:circuits', 'a part of a circuit is reached through the revision as read');
});
