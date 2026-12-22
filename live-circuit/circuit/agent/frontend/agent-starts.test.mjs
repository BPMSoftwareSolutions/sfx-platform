// Conversion can start its assembly. A view change cannot make a revision or admit work.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataOfKept, beatOf } from './replay.mjs';
import * as F from '../js/frontend.js';
import * as IDE from '../js/ide.js';

const D = dataOfKept();
const S = beatOf(D, 'stock', 'fixtures/twelve');

const on = { ...D, proposes: true, authorizedProject: S.ide.project };

test('Transform authorizes continuation on new revisions of this project only', () => {
  for (const authorizedProject of [undefined, 'another-project']) {
    const data = { ...on, authorizedProject };
    assert.equal(IDE.agentStarts(data, S, true), false);
    assert.equal(IDE.agentStarts(data, S, false), false);
    assert.ok(F.targets(data, S).has('transform'));
  }
  assert.equal(F.targets({ ...on, proposes: false }, S).has('transform'), false);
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

test('Assembly and Rules never offer a source-circuit fallback or start an agent on navigation', () => {
  const before = S.ide.run;
  for (const data of [on, { ...on, proposing: { busy: true } }, { ...on, proposing: { code: 'NOT_PROPOSED' } }, D]) {
    const board = IDE.scenarioBoardHtml(data, S);
    // Transform is never drawn disabled or called unavailable: it is offered where the agent can take it.
    assert.equal(/data-t="transform"/.test(board), IDE.agentProposes(data, S));
    assert.doesNotMatch(board, /<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*Transform|unavailable/i);
    assert.doesNotMatch(board, /data-t="(alt:|src:|sca:|unas:)|All circuits/);
    const rules = F.apply(data, S, 'view:rules');
    assert.equal(rules.ide.run, before);
    assert.match(F.addressOf(rules), /&view=rules$/);
    assert.equal(IDE.scenarioBoardHtml(data, F.apply(data, rules, 'view:assembly')), board);
    assert.ok(![...F.targets(data, S)].some(t => /^(src|alt|sca|unas):/.test(t)));
  }
});
