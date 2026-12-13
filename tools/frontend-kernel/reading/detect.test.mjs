import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(here, '../../../docs/frontend-kernel/reading/detect.js'), 'utf8'), context);

const loc = (line, column) => ({ start: { line, column }, end: { line, column } });
const mapping = {
  mechanics: [{ id: 'branch', rules: [{ id: 'if', node: ['IfStatement'] }] }],
  effects: [],
  reads: [{ node: ['Program', 'IfStatement', 'Identifier', 'EmptyStatement'] }],
};

test('returns the retained envelope and counts each plain AST node', () => {
  const syntax = {
    type: 'Program', start: 0, end: 0, loc: loc(1, 0), sourceType: 'module',
    body: [{ type: 'EmptyStatement', start: 0, end: 1, loc: loc(1, 0) }],
  };
  const result = context.detect({ syntax, source: ';', mapping, digest: 'sha256:test', bytes: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    digest: 'sha256:test', bytes: 1, members: [], found: [], plain: 2, model: [], nodes: 2,
  });
});

test('credits a matching node to its rule and not to a plain read', () => {
  const syntax = {
    type: 'Program', start: 0, end: 11, loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 11 } },
    sourceType: 'module',
    body: [{
      type: 'IfStatement', start: 0, end: 11, loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 11 } },
      test: { type: 'Identifier', name: 'ready', start: 4, end: 9, loc: { start: { line: 1, column: 4 }, end: { line: 1, column: 9 } } },
      consequent: { type: 'EmptyStatement', start: 10, end: 11, loc: { start: { line: 1, column: 10 }, end: { line: 1, column: 11 } } },
      alternate: null,
    }],
  };
  const result = context.detect({ syntax, source: 'if (ready);', mapping, digest: 'd', bytes: 11 });
  assert.equal(result.found.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(result.found[0])), {
    rule: 'if', of: 'branch', family: 'mechanic', line: 1, col: 0, end: 1, endCol: 11,
    member: null, in: '', text: 'if (ready);',
  });
  assert.equal(result.plain, 3);
  assert.equal(result.nodes, 4);
});
