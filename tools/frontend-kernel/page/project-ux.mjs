// Read-only qualification of view-project-file.v1 against every saved Build in
// the signed-in staging workspace. Imports and transformations also need the
// original repository and the retained proposal, checked in the visible app.
// node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/project-ux.mjs
import assert from 'node:assert/strict';
import { sessionStore } from '../../../clients/api/session-store.mjs';
import { privateRequest } from '../../../clients/api/auth.mjs';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';
import { buildFiles, buildKeptFiles, buildType, worldOf, workOf } from '../../../live-circuit/circuit/agent/js/build.js';
import { projectExperience, projectFilesOf, buildOpened } from '../../../live-circuit/circuit/agent/js/project-experience.js';
import { initial, apply, shellHtml, namedBuild, workspaceApi } from '../../../live-circuit/circuit/agent/js/resolution-view.js';

const endpoint = 'https://api-staging.sidefx.io';
const token = sessionStore().read(endpoint)?.token;
if (!token) throw Error('Sign in to the staging CLI first.');
const read = async path => (await privateRequest(endpoint, '/sfx/v1/' + path, token)).data;
const targets = (html, prefix) => [...new Set([...html.matchAll(/data-t="([^"]+)"/g)]
  .map(m => m[1].replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&'))
  .filter(t => t.startsWith(prefix)))];
const totals = { projects: 0, builds: 0, files: 0, operations: 0, selections: 0, failed: 0 };

function inspect({ projectId: id, name }, saved) {
  const { code, build } = projectFilesOf(saved);
  if (!build) return;
  const D = projectExperience({ id, name, entry: null, code, build, from: null, glyph: 'cube' });
  const s = buildOpened(D, initial(D, D.start), code, x => namedBuild(D, x, name, build.interface));
  const P = D.surface.workspace.paths, files = workspaceApi(D, s).files;
  const original = buildKeptFiles(D, s), first = shellHtml(D, s);
  const circuit = files[s.ide.file];
  const check = (state, t, f) => {
    const next = apply(D, state, t), at = next.ide.source;
    assert.ok(at && at.file === f.path && at.digest === f.digest && next.ide.file === f.path, t);
    assert.equal(f.text[at.site.offset], '"', t);
    assert.equal(next.build.executed, s.build.executed, t);
    assert.equal(next.build.fixture, s.build.fixture, t);
    assert.equal(next.build.debug, s.build.debug, t);
    totals.selections++;
    return next;
  };
  if (circuit?.path.endsWith(P.sej)) {
    const expected = JSON.parse(code[circuit.path]);
    // Exercise a real recompile in memory. A source-only fallback in the
    // editor would mask missing operations, so compare the executable world
    // and the bytes Build would keep, both before and after the edit.
    const edited = buildType(D, s, 'build-feature', s.build.feature.replace(/^(\s*Feature:.*)$/m, '$1 (review)'));
    assert.notEqual(edited.build.spec.title, s.build.spec.title, circuit.path);
    for (const state of [s, edited]) {
      const actual = worldOf(D, workOf(state.build))[expected.id];
      assert.deepEqual(actual.steps, expected.steps, circuit.path);
      assert.deepEqual(buildFiles(D, state)[circuit.path].value.steps, expected.steps, circuit.path);
      assert.deepEqual(JSON.parse(buildKeptFiles(D, state)[circuit.path]).steps, expected.steps, circuit.path);
    }
    totals.operations += expected.steps.length;
    console.log(name, expected.steps.map(step => step.name).join(' → '));
    const parts = targets(first, 'build:part:').filter(t => !/^build:part:fixture(s$|:)/.test(t));
    assert.ok(parts.includes('build:part:given'));
    assert.ok(first.includes('aria-pressed="true" data-t="ide:json"'));
    for (const t of parts) {
      const next = check(s, t, circuit);
      if (t === 'build:part:given') assert.ok(shellHtml(D, next).includes('<mark class="ed-key">'));
    }
  }
  for (const path of Object.keys(code).filter(path => path.endsWith(P.sej))) {
    const f = files[path];
    assert.ok(f, path);
    assert.equal(f.text.trimEnd() === code[path].trimEnd(), true, path);
    const open = apply(D, s, 'ide:open:' + path);
    const tree = apply(D, open, 'ide:folder:' + path);
    const sections = targets(shellHtml(D, tree), 'ide:locate:' + encodeURIComponent(path) + ':');
    assert.equal(sections.length, 4, path);
    for (const t of sections) check(tree, t, f);
    const graph = apply(D, open, 'ide:circuit'), html = shellHtml(D, graph);
    assert.equal(graph.ide.diagram, path, path);
    assert.equal((html.match(/data-drawing="/g) ?? []).length, 1, path);
    const parts = targets(html, 'ide:source:');
    for (const key of ['given', 'event', 'then', 'capability', 'observe']) assert.ok(parts.includes('ide:source:' + key), key);
    const { given, steps, outcomes, scenarios } = JSON.parse(code[path]);
    const sc = scenarios?.[0];
    for (const field of given ?? []) assert.ok(parts.includes('ide:source:field:' + field.name), field.name);
    for (const step of steps ?? sc?.operations ?? []) {
      const name = step.name ?? step.operationId ?? step.portId;
      assert.ok(parts.includes('ide:source:operation:' + name), name);
    }
    for (const outcome of outcomes ?? sc?.variants ?? []) {
      const id = outcome.id ?? outcome.variantId;
      assert.ok(parts.includes('ide:source:variant:' + id), id);
    }
    for (const t of parts) check(graph, t, f);
    const back = check(graph, 'ide:source:given', f);
    assert.ok(shellHtml(D, back).includes('<mark class="ed-key">'), path);
    assert.deepEqual(buildKeptFiles(D, back), original);
    totals.files++;
  }
  totals.builds++;
}

const { projects } = await read('conversations');
for (const project of projects) {
  totals.projects++;
  try {
    const { changes } = await read('agent-projects/' + encodeURIComponent(project.projectId));
    inspect(project, foldEdits({}, changes));
  } catch (error) {
    console.error(project.name, error.name, error.message.slice(0, 130));
    totals.failed++;
  }
}
console.log(totals);
assert.ok(totals.builds && totals.files && totals.selections && !totals.failed);
