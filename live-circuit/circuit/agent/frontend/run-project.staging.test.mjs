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
import { behaviorIssues, loadRunFixtures, replayRunFixtures } from '../js/run-project.js';
import { changeReport, reportInput, reportDocument, replayReport, reportInterface } from '../js/report-page.js';
import { apply, initial, namedBuild, shellHtml, openInspectedStep } from '../js/resolution-view.js';
import { openWorkspace } from '../js/project-files.js';
import { assembleRequest, buildRequest, buildData, buildPress } from '../js/build.js';
import { contracts, W } from '../js/data.js';
import { problems, inlined } from '../../contract-check.js';
import { observeProvider, recordedRun, stepTrace, traceOf } from '../js/transform-debug.js';
import { runEvents } from '../../sej/js/estate-fixtures.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { PROVIDERS } from '../js/project-verbs.js';
import { runRequest } from '../js/page-provider.js';
import { callsOfTrace, locateStep, inspectAction, sourceVisit, previousRequests, projectAtStep } from '../js/request-debug.js';

const endpoint = 'https://api-staging.sidefx.io';
const id = '06172575-7edd-fef3-21b5-110e9c9675ba';
const runId = '47acf817-a698-445a-af1c-21ec42108ed4';
const assembler = '100adcb6-9c76-2505-7f97-3fbac9106134';
const builtRun = '6af39f8f-3de6-47d7-9558-9e1ead364e83';
const liveRun = '24fcd62e-25c5-e236-bb24-388c87542f8f';

// Read the receipt issued by the estate separately from the files retained by
// identity. A projected manifest alone cannot establish a successful build.
async function checkAssembly(read, files, payload) {
  const [saved, feature, ops, receipt] = await Promise.all([
    read('/workspace/agent-projects/' + assembler),
    read('/workspace/circuits/assemble-software/feature'),
    read('/workspace/circuits/assemble-software/operations'),
    read('/workspace/runs/' + builtRun + '/output')
  ]);
  const source = readProjectCode(assembler, saved, {});
  assert.equal(source.issues.size, 0);
  assert.equal(sha256(feature.text), sha256(source.files['features/assemble-software.feature']));
  const binding = JSON.parse(files[PROVIDERS]).verbs.build;
  assert.equal(binding.provider, 'assemble-software');
  const assemblerContract = W.projectBehavior.consumers.find(c => c.id === binding.provider);
  assert.deepEqual(assemblerContract.consumes,[binding.inputContract]);
  assert.deepEqual(assemblerContract.produces,[binding.resultContract]);
  assert.equal(binding.definitionDigest, ops.digest);
  const root = ops.scenarios.find(s => s.id === binding.provider);
  assert.equal(root.authority.state, 'RESOLVED');
  assert.ok(root.inputs.some(i => i.state === 'RESOLVED' && i.contract === binding.inputContract));
  assert.ok(root.outcomes.some(o => o.terminal && o.contract === binding.resultContract));
  const manifest = JSON.parse(files['project.json']);
  for (const f of manifest.files) assert.equal(sha256(files[f.path]), f.digest, f.path);
  assert.equal(sha256(canonical(manifest)), sha256(canonical(payload.candidate)));
  assert.equal(receipt.manifest, sha256(canonical(manifest)));
  assert.equal(receipt.project, id);
  assert.equal(receipt.status, 'BUILT');
  assert.equal(receipt.contractId, binding.resultContract);
  assert.deepEqual(problems(inlined(contracts.get('frontend/contracts/flow/software-build-result.v1.schema.json'),
    contracts.values()), receipt), []);
  assert.deepEqual(receipt.fixtures, { total: payload.runs.length, held: payload.runs.length });
  assert.equal(receipt.features[0].circuit, manifest.entry.circuit);
  assert.equal(receipt.features[0].digest, payload.request.features[0]);
}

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
    const frames = frame => [frame,...frame.events.flatMap(e => e.child ? frames(e.child) : [])];
    const linkedFrames = frames(debugged.result);
    assert.equal(linkedFrames.length,30);
    assert.equal(new Set(linkedFrames.map(f => f.id)).size,30);
    assert.ok(linkedFrames.every(f => f.holds && f.outcome === f.expected));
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
    const payload = assembleRequest(D, ready, buildRequest(D,ready));
    const schema = contracts.get('frontend/contracts/flow/assemble-software-request.v1.schema.json');
    assert.deepEqual(problems(inlined(schema,contracts.values()),payload), []);
    assert.equal(payload.candidate.project,id);
    assert.equal(payload.coverage[0].status,'COVERED');
    assert.equal(payload.coverage[0].tried,3);
    assert.equal(payload.runs.length,checked.total);
    await assert.rejects(checkRunBuild(D, page), /page fixtures/);
    await checkAssembly(read, files, payload);
    const kept = buildData(D, page);
    assert.ok(kept.built && kept.manifest?.entry === 'page');
    const opened = buildPress(D, page, 'run').build.preview;
    assert.equal(opened.page.entry.circuit,payload.candidate.entry.circuit);
    assert.deepEqual(JSON.parse(opened.text),{ ticker:'' });
    assert.equal(opened.mode,'fixtures');
    assert.equal(opened.report.label,'Ticker');
    assert.equal(opened.report.action,'Generate report');
    const spec = ready.build.spec;
    assert.deepEqual(behaviorIssues(spec,spec.input.contract),[]);
    const changed = structuredClone(spec);
    changed.scenarios.find(sc => sc.id === 'watch-children').then.pop();
    assert.match(reportInterface(changed,opened.page.source).issue,/watch-children · then/);
    assert.ok(reportInterface({ ...spec,scenarios:spec.scenarios.slice(1) },opened.page.source).issue);
    const panel = () => shellHtml(D,{ ...page, build:{ ...page.build, preview:opened } });
    assert.ok(panel().includes('data-report-ticker') && panel().includes('report:live'));
    for (const value of ['', '  ', 'A B', 'A'.repeat(25), '<x>']) {
      changeReport(opened,value,'fixtures');
      assert.throws(() => reportInput(opened), /valid ticker/);
    }
    changeReport(opened,'OTHER','fixtures');
    await assert.rejects(replayReport(project,ide,opened,{}),/No fixture matches/);
    changeReport(opened,' msft ','fixtures');
    assert.deepEqual(reportInput(opened),{ ticker:'MSFT' });
    let following = 0;
    const fixture = await replayReport(project,ide,opened,{
      open:(live,evidence) => { live.evidence = evidence; opened.calls.push(live); }, current:() => true, progress:() => following++
    });
    const root = report.example.evidence.rootExecutionId, roots = new Set([root]);
    const linked = events.filter(e => {
      const p = e.payload;
      if (p?.kind === 'admission' && roots.has(p.parentRootExecutionId)) roots.add(p.rootExecutionId);
      return roots.has(p?.rootExecutionId) && ((p.kind === 'admission' && p.rootExecutionId !== root) ||
        p.cellAltitude === 'scenario' || e.kind === 'execution-outcome-returned.v1');
    });
    const recorded = opened.calls[0].trace.rows;
    assert.deepEqual(recorded.map(r => r.cursor),linked.map(e => e.cursor));
    assert.deepEqual([following,roots.size,recorded.length],[29,30,89]);
    const replayed = callsOfTrace(opened.calls[0]);
    assert.deepEqual(new Set(replayed.map(c => c.root)),roots);
    assert.ok(replayed.every(c => c.steps.length && sourceVisit(project,replayed,c)));
    assert.equal(fixture.outcome,'GENERATED');
    assert.equal(sha256(fixture.result.delivery.content),report.example.evidence.response.report.contentDigest);
    opened.document = reportDocument(opened,fixture);
    opened.result = fixture;
    const htmlFixture = panel();
    for (const part of ['Fixture replay','Validation findings','Executive summary','<table>','Download Markdown','30 scenario visits'])
      assert.ok(htmlFixture.includes(part),part);
    for (const c of fixture.result.validation.checks.filter(c => !c.passed)) assert.ok(htmlFixture.includes(c.id));
    opened.document.expanded = true;
    stepTrace(opened.calls[0].trace,'start');
    assert.match(panel(),/<details class="rp-validation rp-review" open>/);
    const spoiled = { ...fixture.result,delivery:{ ...fixture.result.delivery,content:'<img onerror=alert()>' } };
    assert.ok(reportDocument(opened,{ ...fixture,result:spoiled }).issue);
    assert.throws(() => reportDocument(opened,{ ...fixture,given:{ ticker:'OTHER' } }),/does not match/);
    changeReport(opened,'MSFT','live');
    assert.ok(!opened.document && !opened.result && !opened.calls.length);
    await assert.rejects(replayReport(project,ide,opened,{}),/before replay/);
    assert.ok(shellHtml(D, page).includes('Run live'));
    const draft = apply(D, page, 'build:run-live');
    const preview = draft.build.preview;
    assert.equal(preview.problem, '');
    assert.equal(preview.mode,'live');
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
    const trace = traceOf(), fresh = { request:true, provider:report.capability, trace };
    const observed = await runEvents(liveRun,read);
    const result = await read('/workspace/runs/' + liveRun + '/output');
    assert.equal(result.ticker, 'MSFT');
    assert.equal(result.status, 'GENERATED');
    assert.equal(result.retentionDisposition, 'COMMITTED');
    assert.equal(result.deliveryDisposition, 'DELIVERED');
    const liveDoc = reportDocument(preview,{ result,given:{ ticker:'MSFT' },outcome:result.status });
    assert.ok(!liveDoc.issue && liveDoc.blocks.length);
    const liveHtml = shellHtml(D,{ ...draft,build:{ ...draft.build,preview:{ ...preview, document:liveDoc } } });
    for (const part of ['Live data','Validation findings','COMMITTED','DELIVERED','Executive summary','<table>'])
      assert.ok(liveHtml.includes(part),part);
    for (const c of result.validation.checks.filter(c => !c.passed)) assert.ok(liveHtml.includes(c.id));
    assert.equal(observed.at(-1).payload.state, 'completed');
    for (const event of observed) observeProvider(fresh,event);
    const childCalls = observed.filter(e => e.kind === 'nested-capability-invocation.v1' && e.payload.kind === 'admission');
    assert.equal(childCalls.length,29);
    assert.deepEqual(trace.rows.filter(row => row.type === 'Call').map(row => [row.cursor,row.name]),
      childCalls.map(e => [e.cursor,e.payload.capabilityId]));
    const completed = trace.rows.filter(row => row.type === 'Scenario');
    assert.deepEqual(completed.map(row => row.cursor),observed.filter(e => e.payload?.cellAltitude === 'scenario').map(e => e.cursor));
    assert.equal(completed.length,30);
    // The timeline alone hid all 714 operation and expression observations.
    // Independently enumerate the witnesses, including repeated HTTP calls.
    fresh.id = liveRun;
    fresh.evidence = observed;
    const callsByRoot = callsOfTrace(fresh);
    const mechanics = observed.filter(e => e.payload?.cellAltitude === 'mechanic');
    assert.equal(callsByRoot.length, completed.length);
    assert.deepEqual(callsByRoot.flatMap(c => c.steps.map(step => step.cursor)).sort((a,b) => a-b),mechanics.map(e => e.cursor));
    assert.equal(mechanics.length,714);
    assert.equal(mechanics.filter(e => e.payload.cellId.includes(':expression')).length,533);
    assert.ok(previousRequests(page.build,opened.report.port).some(r => r.id === liveRun));
    const scope = project.pins.find(pin => pin.capabilityId === report.capability);
    const recalled = await recordedRun(scope,liveRun,read,true);
    assert.deepEqual(callsOfTrace(recalled.live).map(c => c.root),callsByRoot.map(c => c.root));
    await assert.rejects(recordedRun({...scope,capabilityId:'foreign'},liveRun,read,true),/does not belong/);
    const sourceCursors = new Set();
    for (const call of callsByRoot) {
      const visit = sourceVisit(project,callsByRoot,call);
      assert.ok(visit?.example,call.name);
      assert.equal(visit.capability,call.name);
      sourceCursors.add(visit.cursor);
      for (const e of call.steps) {
        const position = locateStep(project,call,e);
        assert.equal(position.file?.path, visit.path, String(e.cursor));
        assert.ok(position.source, String(e.cursor));
        assert.equal(position.operation,e.payload.cellId.split(':')[2]);
      }
    }
    assert.equal(sourceCursors.size,30);
    const repeats = callsByRoot.filter(c => c.name === 'http-exchange');
    const [first,second] = repeats;
    assert.notEqual(first.root,second.root);
    inspectAction(fresh,'call-' + first.cursor);
    inspectAction(fresh,'event-' + first.steps[1].cursor);
    inspectAction(fresh,'call-' + second.cursor);
    inspectAction(fresh,'back');
    assert.equal(trace.inspect.cursor,first.steps[1].cursor);
    inspectAction(fresh,'forward');
    assert.equal(trace.inspect.root,second.root);
    inspectAction(fresh,'parent');
    assert.equal(trace.inspect.root,second.parent);
    inspectAction(fresh,'call-' + first.cursor);
    const position = projectAtStep(project,fresh);
    assert.equal(position.visit.cursor,sourceVisit(project,callsByRoot,first).cursor);
    const viewing = { ...page,aside:{ide}, build:{ ...page.build, preview:{ ...opened,calls:[fresh] } } };
    const inspected = shellHtml(D,viewing);
    assert.ok(inspected.includes('Project SEJ') && inspected.includes('Canonical feature') && inspected.includes('Debug source fixture'));
    const source = openInspectedStep(D,viewing,fresh,'source');
    assert.equal(source.ide.focus,position.step.name);
    assert.equal(source.ide.fixture,'run-' + position.visit.cursor);
    assert.ok(shellHtml(D,source).includes('Back to trace'));
    const pointed = apply(D,source,'ide:point:' + position.step.name);
    assert.ok(pointed.ide.points[position.file.path][position.step.name]);
    const paused = apply(D,pointed,'ide:debug');
    assert.ok(paused.ide.frames.length,paused.ide.message);
    const stepped = apply(D,paused,'ide:over');
    assert.ok(stepped.ide.frames.length || stepped.ide.result?.holds,stepped.ide.message);
    const returned = apply(D,apply(D,stepped,'ide:stop'),'build:page');
    assert.equal(returned.build.preview.calls[0].trace.inspect.root,first.root);
    const feature = openInspectedStep(D,viewing,fresh,'feature');
    assert.ok(shellHtml(D,feature).includes(position.file.canonical.featurePath));
    const started = openInspectedStep(D,viewing,fresh,'debug');
    assert.ok(started.ide.frames.length || started.ide.result?.holds,started.ide.message);
    // On the staging trace Step into at score used to advance straight to analyze.
    const analysis = callsByRoot.find(c => c.name === 'analyze-financial-position');
    const scoring = callsByRoot.find(c => c.name === 'score-financial-performance' && c.parent === analysis.root);
    inspectAction(fresh,'call-' + analysis.cursor);
    const atScore = apply(D,openInspectedStep(D,viewing,fresh,'debug'),'ide:over');
    assert.equal(atScore.ide.focus,'score');
    const entered = apply(D,atScore,'ide:into');
    assert.equal(entered.ide.frames.length,2);
    const child = sourceVisit(project,callsByRoot,scoring);
    assert.equal(entered.ide.file,child.path);
    assert.equal(entered.ide.frames.at(-1).id,'run-' + child.cursor);
    const out = apply(D,entered,'ide:out');
    assert.equal(out.ide.focus,'analyze');
    assert.equal(out.ide.frames.length,1);
    const marked = apply(D,entered,'ide:point:' + entered.ide.focus);
    const breakpoint = apply(D,{...atScore,ide:{...atScore.ide,points:marked.ide.points}},'ide:resume');
    assert.equal(breakpoint.ide.hit?.path,child.path);
    assert.equal(breakpoint.ide.focus,entered.ide.focus);
    assert.equal(apply(D,breakpoint,'ide:point:' + entered.ide.focus).ide.hit,null);
    const nextOperation = apply(D,breakpoint,'ide:over');
    assert.equal(nextOperation.ide.hit,null);
    assert.equal(nextOperation.ide.focus,'normalize');
    const nested = apply(D,nextOperation,'ide:into');
    assert.equal(nested.ide.frames.length,3);
    assert.equal(nested.ide.frames.at(-1).path,project.suite.visits.find(v => v.capability === 'normalize-financial-position').path);
    const returnedToCaller = apply(D,apply(D,nested,'ide:out'),'ide:out');
    assert.equal(returnedToCaller.ide.focus,'analyze');
    assert.equal(returnedToCaller.ide.hit,null);
    assert.equal(apply(D,breakpoint,'ide:resume').ide.result?.holds,true);
    inspectAction(fresh,'overview');
    assert.ok(completed.some(row => row.name === 'http-exchange' && row.stack.length > 2));
    stepTrace(trace,String(trace.rows.indexOf(completed[0])));
    const html = shellHtml(D,{ ...page, build:{ ...page.build, preview:{ ...opened,calls:[{ ...fresh,id:liveRun }] } } });
    assert.ok(html.includes('30 scenario visits') && html.includes('request-trace:0:live'));
    stepTrace(trace,'live');
    assert.equal(trace.index,trace.rows.length - 1);
    // Dropping a visited circuit cannot turn the remaining successful cases into a pass.
    const partial = estateWorkspace(D, files[ESTATE_FILE], files);
    delete partial.files[report.path];
    await loadRunFixtures(partial, read, () => true);
    assert.ok(partial.suite.visits.find(v => v.cursor === report.cursor)?.issue);
    await assert.rejects(checkRunBuild({ ...D, estateProject: partial }, ready), /page fixtures and coverage/);
    const incomplete = estateWorkspace(D,files[ESTATE_FILE],files);
    delete incomplete.files[rows.find(v => v.capability !== report.capability).path];
    await loadRunFixtures(incomplete,read,() => true);
    await assert.rejects(checkRunBuild({ ...D, estateProject: incomplete }, ready), /Source run/);
  });
