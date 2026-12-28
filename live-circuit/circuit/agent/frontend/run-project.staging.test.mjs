// Signed-in acceptance for run-project.v1. GET only. The project and its evidence
// stay in identity. No fixture answers, credentials or request bodies in test output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionStore } from '../../../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../../../clients/api/workspace.mjs';
import { runExecutions } from '../../nested-execution.js';
import { runRead } from '../../workbench/js/reads.js';
import { readProjectCode } from '../js/ide.js';
import { buildOpened, checkRunBuild, projectExperience, projectFilesOf } from '../js/project-experience.js';
import { ESTATE_FILE, estateWorkspace } from '../js/estate-project.js';
import { loadRunFixtures, replayRunFixtures } from '../js/run-project.js';
import { apply, initial, namedBuild, shellHtml } from '../js/resolution-view.js';
import { openWorkspace } from '../js/project-files.js';
import { buildData, buildPress } from '../js/build.js';
import { runRequest } from '../js/page-provider.js';

const endpoint = 'https://api-staging.sidefx.io';
const id = '06172575-7edd-fef3-21b5-110e9c9675ba';
const runId = '47acf817-a698-445a-af1c-21ec42108ed4';

test('OV3 MSFT project reopens, replays the complete run and offers a fresh report request',
  { skip: process.env.SFX_CHECK_RUN_PROJECT !== '1' }, async () => {
    const session = sessionStore().read(endpoint);
    assert.ok(session?.token, 'Sign in to staging in the installed client');
    const forward = path => {
      assert.ok(path.startsWith('/sfx/v1/'));
      return fetch(endpoint + path, { method: 'GET', redirect: 'error', headers: { authorization: 'Bearer ' + session.token } });
    };
    const read = async path => {
      const r = await declaredWorkspaceResponse(new URL(path, endpoint), 'GET', forward, session);
      assert.equal(r.status, 200);
      return r.json();
    };
    const { files, issues } = readProjectCode(id, await read('/workspace/agent-projects/' + id), {});
    assert.equal(issues.size, 0);
    const name = 'MSFT Executive Report UI';
    const D = projectExperience({ id, name, glyph: 'folder', code: files, from: null, entry: null,
      estate: true, build: projectFilesOf(files).build });
    const project = D.estateProject = estateWorkspace(D, files[ESTATE_FILE], files);
    assert.equal(project.origin.runId, runId);
    const { events, built } = await runRead(read, runId);
    const calls = runExecutions(built.run, built.entry);
    const visits = events.filter(e => e.kind === 'observation' && e.payload?.testimonyType === 'cell-execution-testimony.v1' &&
      e.payload.cellAltitude === 'scenario');
    assert.deepEqual([calls.length, visits.length], [38, 40]);
    assert.equal(new Set(calls.map(c => c.capability)).size, 15);
    const ide = openWorkspace(D, D.surface.workspace.paths.manifest);
    const base = { ...initial(D, D.start), build: null, ide };
    await loadRunFixtures(project, read, () => true);
    assert.equal(project.suite.issue, '');
    const rows = project.suite.visits;
    assert.deepEqual(rows.map(v => v.cursor), visits.map(e => e.cursor));
    assert.equal(new Set(rows.map(v => v.path)).size, 17);
    for (const v of rows) {
      const f = project.files[v.path];
      assert.ok(f.program && project.files[f.canonical.featurePath]);
      assert.equal(f.program.kept, f.estate.sejDigest);
      assert.equal(f.cases.filter(c => c.id === 'run-' + v.cursor).length, 1);
      assert.equal(v.example.evidence.id, runId);
      assert.equal(v.example.evidence.cursor, v.cursor);
    }
    const replay = project.replay = await replayRunFixtures(project, ide, 'fixtures');
    assert.deepEqual([replay.outcome, replay.total, replay.passed], ['READY', calls.length, calls.length]);
    const shown = apply(D, base, 'ide:replay-source'), index = shellHtml(D, shown);
    assert.equal(index.match(/data-t="ide:visit:/g)?.length, visits.length);
    assert.ok(index.includes(replay.summary));
    const report = rows.find(v => v.capability === 'generate-executive-financial-report');
    const selected = apply(D, shown, 'ide:visit:' + report.cursor);
    assert.equal(selected.ide.fixture, 'run-' + report.cursor);
    assert.ok(shellHtml(D, selected).includes('Source run · ' + report.cursor));
    const debugged = apply(D, selected, 'ide:run').ide;
    assert.equal(debugged.result?.holds, true, debugged.message);
    assert.equal(debugged.result.expected, debugged.result.outcome);
    assert.ok(debugged.result.events.some(event => project.files[report.path].value.steps.some(step => step.name === event.name)));
    const live = apply(D, selected, 'ide:live'), form = shellHtml(D, live);
    assert.equal(live.ide.ask, report.path);
    assert.ok(form.includes('run-request:send') && form.includes('ask-field:ticker'));
    assert.equal(live.form['ask-field:ticker'], undefined);
    const own = Object.fromEntries(Object.entries(files).filter(([p]) => p === 'project.json' || !(p in project.files)));
    const page = buildOpened(D, base, own, y => namedBuild(D, y, name, 'ui'));
    const ready = { ...buildPress(D, page, 'run-fixtures'), aside: { ide } };
    const checked = buildData(D, ready);
    assert.equal(checked.sync.inSync, true);
    assert.ok(checked.total > 0 && checked.held === checked.total && !checked.uncovered);
    await checkRunBuild(D, ready);
    assert.equal(project.replay.outcome, 'READY');
    await assert.rejects(checkRunBuild(D, page), /page fixtures/);
    // Check the client manifest projection in memory. Only the bound assembler
    // can return a Build receipt, and this read-only test never asks for one.
    const projected = buildData(D, buildPress(D, ready, 'assemble'));
    assert.ok(projected.built && projected.manifest?.entry === 'page');
    assert.ok(shellHtml(D, page).includes('Run live'));
    const draft = apply(D, page, 'build:run-live');
    const preview = draft.build.preview;
    assert.equal(preview.problem, '');
    assert.deepEqual(JSON.parse(preview.text), { ticker: '' });
    assert.ok(shellHtml(D, draft).includes('build:send-request'));
    assert.equal(draft.build.assembled, page.build.assembled);
    // Exercise declaration and input validation up to the admission boundary. Never send it.
    let offered;
    await assert.rejects(runRequest(preview.page, JSON.stringify({ ticker: 'MSFT' }), {
      read: async path => ({ status: 200, body: await read(path) }), observe: async () => {},
      invoke: async admission => { offered = admission.subject; throw Error('Stopped before admission'); },
    }), /Stopped before admission/);
    assert.equal(offered, report.capability);
    // Dropping a visited circuit cannot turn the remaining successful cases into a pass.
    const partial = estateWorkspace(D, files[ESTATE_FILE], files);
    delete partial.files[report.path];
    await loadRunFixtures(partial, read, () => true);
    assert.ok(partial.suite.visits.find(v => v.cursor === report.cursor)?.issue);
    await assert.rejects(checkRunBuild({ ...D, estateProject: partial }, ready), /Source run/);
  });
