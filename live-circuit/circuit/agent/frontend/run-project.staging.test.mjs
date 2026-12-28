// Signed-in acceptance for run-project.v1. GET only. The project and its evidence
// stay in identity. No fixture answers, credentials or request bodies in test output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionStore } from '../../../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../../../clients/api/workspace.mjs';
import { runExecutions } from '../../nested-execution.js';
import { runRead } from '../../workbench/js/reads.js';
import { runCircuits } from '../../workbench/js/run-circuits.js';
import { W as workbench } from '../../workbench/js/data.js';
import { readProjectCode } from '../js/ide.js';
import { buildOpened, checkRunBuild, projectExperience, projectFilesOf } from '../js/project-experience.js';
import { openApplication, openSourceTree } from '../js/application.js';
import { applicationSource, sourceArchive } from '../js/application-source.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { ESTATE_FILE, estateWorkspace } from '../js/estate-project.js';
import { boundComponents, componentChange, requestExperience, experience } from '../js/run-experience.js';
import { recordsOf, timelineOf, capabilitiesOf } from '../../experience-timeline.js';
import { playbackOf } from '../../experience-export.js';
import { readCircuit } from '../../experience-derive.js';
import { behaviorIssues, loadRunFixtures, replayRunFixtures } from '../js/run-project.js';
import { changeReport, checkReportFixtures, matchesReportRequest, reportInput, reportDocument, replayReport, reportEntry, reportInterface } from '../js/report-page.js';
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
import { callsOfTrace, locateStep, inspectAction, sourceVisit, previousRequests, projectAtStep, invocationAtChip, invocationCircuit, invocationDrawing, nextInvocation } from '../js/request-debug.js';
import findings from './fixtures/report-findings.json' with { type:'json' };

const endpoint = 'https://api-staging.sidefx.io';
const id = '06172575-7edd-fef3-21b5-110e9c9675ba';
const runId = findings.sources.fixture;
const assembler = '100adcb6-9c76-2505-7f97-3fbac9106134';
const builtRun = '6af39f8f-3de6-47d7-9558-9e1ead364e83';
const liveRun = findings.sources.live;

// A report may be delivered despite a failed check. Keep the two original
// failure sets immutable and qualify later answers separately.
function checkFindings(result,original) {
  const v = result.validation;
  assert.equal(v.contractId,findings.answer);
  assert.ok(v.rulesDigest && v.rulesDigest === result.rulesDigest);
  assert.equal(v.rulesDigest,findings.rulesDigest);
  assert.equal(v.status,result.validationStatus);
  const expected = [...Object.keys(findings.regressions),...findings.remainingCalculations,...findings.remainingRules];
  assert.deepEqual(v.checks.map(c => c.id).sort(),expected.sort());
  assert.equal(new Set(expected).size,41);
  assert.deepEqual([v.calculationChecks,v.ruleChecks],[26,15]);
  assert.equal(v.checks.filter(c => c.kind === 'calculation').length,26);
  assert.equal(v.checks.filter(c => c.kind === 'rule').length,15);
  for (const c of v.checks) {
    if (findings.remainingCalculations.includes(c.id)) assert.equal(c.kind,'calculation',c.id);
    if (findings.remainingRules.includes(c.id)) assert.equal(c.kind,'rule',c.id);
  }
  assert.ok(v.checks.every(c => typeof c.passed === 'boolean' && c.detail?.trim()));
  const failed = v.checks.filter(c => !c.passed);
  if (!original && failed.length) throw Error('Failed report checks · ' + failed.map(c => c.id).join(', '));
  const issues = Object.entries(findings.regressions).filter(([,r]) => original && (!r.only || original === r.only));
  assert.deepEqual(failed.map(c => c.id).sort(),issues.map(([id]) => id).sort());
  for (const [id,r] of issues) assert.equal(failed.find(c => c.id === id).severity,r.severity,id);
  assert.deepEqual([v.errors,v.warnings,v.status],original ? [5,4,'FINDINGS'] : [0,0,'PASSED']);
  if (!original) {
    const figures = v.checks.find(c => c.id === 'figures-in-evidence');
    assert.match(figures.detail,/, 0 not found in the evidence at their rounding$/);
    if (Object.hasOwn(v,'unmatchedFigures')) assert.deepEqual(v.unmatchedFigures,[]);
  }
}

test('validation-findings binds both historical reports to their producing operations', () => {
  const scenario = W.projectBehavior[findings.feature][findings.scenario];
  assert.deepEqual(scenario.providers,[findings.provider]);
  const operations = findings.circuits.flatMap(c => c.operations.map(op => c.id + '.' + op));
  for (const row of Object.values(findings.regressions)) {
    assert.ok(operations.includes(row.origin),row.origin);
    assert.ok(row.expect.trim());
  }
});

function checkSourceEvidence(project) {
  const seen = new Map();
  for (const row of findings.circuits) {
    const visit = project.suite.visits.find(v => v.cursor === row.visit);
    assert.equal(visit.capability,row.id);
    const f = project.files[visit.path];
    assert.equal(f.canonical.revision,row.revision);
    const feature = project.files[f.canonical.featurePath].text;
    assert.ok(feature.includes('@scenario:' + row.id),row.id);
    if (row.id === findings.provider) assert.ok(feature.includes('@case:' + findings.case));
    for (const op of row.operations) {
      assert.ok(f.program.source.steps.some(step => step.name === op),op);
      assert.ok(Object.hasOwn(visit.example.answers,op),op);
    }
    seen.set(row.id,visit.example.evidence.response);
  }
  const statements = seen.get('read-yahoo-financial-statements').statements;
  const normalized = seen.get('normalize-financial-position').inputs;
  const financials = statements.financials.rows, cash = statements['cash-flow'].rows;
  assert.equal(statements.financials.periods[0],'TTM');
  assert.equal(statements['cash-flow'].periods[0],'TTM');
  assert.equal(statements['balance-sheet'].rows['Ordinary Shares Number'],undefined);
  assert.ok(normalized.sharesOutstanding.value > 0);
  const score = seen.get('score-financial-performance');
  assert.equal(score.dcf.balanceSheetShares,undefined);
  const ratio = normalized.marketPrice.value * normalized.sharesOutstanding.value / normalized.totalEquity.value;
  assert.ok(Math.abs(ratio-normalized.pbRatio.value) < 0.0001);
  assert.ok(financials['Diluted Weighted Average Shares Outstanding'][0] > 0);
  assert.match(normalized.peRatio.source,/trailingEps/);
  const implied = (financials['Net Income Available to Common Stockholders'][0] -
    financials['Total Unusual Items'][0] + financials['Tax Effect of Unusual Items'][0]) * 1000;
  const expected = findings.originalComparisons;
  assert.equal(Math.round(implied),expected.incomeFromIdentity);
  assert.equal(normalized.normalizedIncomeTrailing.value,expected.incomeReported);
  assert.ok(Math.abs(implied-normalized.normalizedIncomeTrailing.value) > 1e6);
  const fcf = (cash['Cash Flow from Operating Activities, Indirect'][0] - Math.abs(cash['Capital Expenditure, Calculated'][0])) * 1000;
  assert.equal(fcf,expected.cashFlowFromStatement);
  assert.equal(normalized.freeCashFlow.value,expected.cashFlowUsed);
  const coverage = project.suite.events.find(e => e.payload?.cellId === 'cell:mechanic:normalize-financial-position.read-coverage-series');
  const series = JSON.parse(coverage.payload.outcomeShape.payload.result.text).timeseries.result;
  assert.ok(series.some(s => s.trailingInterestExpense?.some(x => x.periodType === 'TTM' && x.reportedValue.raw > 0)));
  assert.ok(!series.some(s => s.trailingEBITDA?.length));
  assert.equal(seen.get('analyze-financial-position').leverage.interestCoverage,null);
}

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
    checkSourceEvidence(project);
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
    assert.ok(panel().includes('data-fixture-run') && panel().includes('report:load-fixtures'));
    await assert.rejects(checkReportFixtures(project,ide,opened,'../wrong',read,()=>true),/Invalid source run/);
    await assert.rejects(checkReportFixtures(project,ide,opened,runId,read,()=>false),/unavailable/);
    const alternate = process.env.SFX_REPORT_FIXTURE_RUN;
    const generated = process.env.SFX_EXPERIENCE_PROJECT;
    let requestPage = page;
    if (generated) {
      assert.notEqual(generated,id);
      const saved = readProjectCode(generated,await read('/workspace/agent-projects/'+generated),{});
      assert.equal(saved.issues.size,0);
      const code = saved.files, projectName = 'MSFT Executive Report · Run Experience';
      const data = projectExperience({id:generated,name:projectName,glyph:'folder',code,from:null,entry:null,
        estate:true,build:projectFilesOf(code).build});
      const target = data.estateProject = estateWorkspace(data,code[ESTATE_FILE],code);
      assert.equal(target.origin.runId,alternate);
      assert.ok(target.files['experience/run.json']);
      assert.ok((await boundComponents(target)).has(report.capability));
      const local = openWorkspace(data,data.surface.workspace.paths.manifest);
      const start = {...initial(data,data.start),aside:{ide:local}};
      const named = y=>namedBuild(data,y,projectName,'ui');
      const manifest = JSON.parse(code[experience.file]);
      const component = manifest.components.find(c=>c.capabilityId === report.capability);
      assert.ok(component.path && manifest.source.length);
      await assert.rejects(componentChange(target,component.path,'{}'));
      const update = await componentChange(target,component.path,code[component.path]);
      assert.equal(update[component.path],code[component.path]);
      const incomplete = {...target,files:{...target.files}};
      delete incomplete.files[manifest.source[0].file];
      await assert.rejects(boundComponents(incomplete),/Missing or changed application source/);
      const standalone = await openApplication(generated,async path=>{
        if (path.startsWith('/workspace/agent-projects/')) assert.equal(path,'/workspace/agent-projects/'+generated);
        return read(path);
      });
      assert.equal(standalone.preview.mode,'fixtures');
      assert.equal(standalone.project.origin.runId,alternate);
      assert.equal(standalone.preview.report.port.definitionDigest,opened.report.port.definitionDigest);
      const library = JSON.parse(CIRCUIT_FILES.get(experience.download.library)[2]);
      const tree = await applicationSource(generated,code,target,library);
      assert.ok(tree.get('index.html').includes('data-source-tree'));
      assert.ok(!tree.has('project/evidence/attempts.json') && !tree.has('project/scenarios/providers.json'));
      assert.ok(sourceArchive(tree).size > 0);
      const localApp = await openSourceTree(async path=>tree.get(path.slice(1)),async path=>{
        assert.ok(!path.startsWith('/workspace/agent-projects/'),'A downloaded application cannot read a saved project.');
        return read(path);
      });
      assert.equal(localApp.preview.mode,'fixtures');
      assert.equal(localApp.project.origin.runId,alternate);
      changeReport(localApp.preview,'MSFT','fixtures');
      const localResult = await replayReport(localApp.project,localApp.ide,localApp.preview,{current:()=>true,open(){},async progress(){}});
      assert.equal(localResult.outcome,'GENERATED');
      checkFindings(localResult.result);
      changeReport(standalone.preview,'MSFT','fixtures');
      const replay = await replayReport(standalone.project,standalone.ide,standalone.preview,{current:()=>true,open(){},async progress(){}});
      assert.equal(replay.outcome,'GENERATED');
      await loadRunFixtures(target,read,()=>true);
      if (process.env.SFX_REPORT_CANDIDATE_RUN) {
        const sources = Object.fromEntries(Object.entries(code).filter(([p])=>p === 'project.json' || !(p in target.files)));
        requestPage = buildOpened(data,start,sources,named);
        assert.equal(requestPage.build.assembled.project,generated);
        assert.equal(buildData(data,requestPage).built,true);
        const app = apply(data,requestPage,'build:run');
        const html = shellHtml(data,app);
        assert.ok(html.includes('data-experience="source"') && html.includes('data-report-ticker'));
        assert.equal(app.build.preview.report.port.definitionDigest,opened.report.port.definitionDigest);
      }
    }
    if (alternate) {
      assert.notEqual(alternate,runId);
      const originalCases = project.files[report.path].cases;
      const picked = await checkReportFixtures(project,ide,opened,alternate,read,()=>true);
      assert.equal(picked.replay.outcome,'READY');
      assert.equal(picked.origin.runId,alternate);
      assert.equal(project.suite.runId,runId);
      assert.equal(project.files[report.path].cases,originalCases);
      assert.notEqual(picked.files[report.path].cases,originalCases);
      const given = picked.suite.visits.find(v => v.capability === report.capability).example.given;
      assert.equal(matchesReportRequest(picked,given,{ticker:'MSFT'}),true);
      assert.equal(matchesReportRequest(picked,{...given,ownerPrincipalId:'foreign'},{ticker:'MSFT'}),false);
      assert.equal(matchesReportRequest(picked,{...given,trial:true},{ticker:'MSFT'}),false);
      assert.equal(matchesReportRequest(picked,given,{ticker:'OTHER'}),false);
      const view = {...opened, fixtureProject:picked};
      changeReport(view,'MSFT','fixtures');
      const result = await replayReport(project,ide,view,{
        open:(live,evidence)=>{ live.evidence=evidence; view.calls.push(live); },
        current:()=>true, progress:()=>{}
      });
      assert.equal(result.outcome,'GENERATED');
      assert.equal(view.calls[0].id,alternate);
      assert.equal(callsOfTrace(view.calls[0]).length,30);
      checkFindings(result.result);
      view.result = result;
      view.document = reportDocument(view,result);
      assert.ok(!view.document.issue && view.document.blocks.length);
      const shown = requestExperience(project,view,'request');
      assert.equal(shown.id,alternate);
      assert.equal(shown.output?.invocationResult?.result?.ticker,'MSFT');
      assert.equal(requestExperience(project,view,'source').id,runId);
      const built = timelineOf(recordsOf(shown.events));
      const bindings = await boundComponents(project);
      assert.ok(bindings.has(project.origin.capabilityId) && bindings.has(report.capability));
      const circuits = [];
      for (const c of capabilitiesOf(built).filter(c=>bindings.has(c.capability))) {
        const namespace = c.namespace ?? project.pins.find(pin=>pin.capabilityId === c.capability).namespaceId;
        circuits.push(await readCircuit(read,{...c,namespace},built.run));
      }
      assert.equal(circuits.length,2);
      const source = {built,circuits,at:shown.events.at(-1).at,livePanels:true};
      const expected = playbackOf({...source,output:{read:true,value:await read('/workspace/runs/'+alternate+'/output')}});
      const actual = playbackOf({...source,bindings,output:{read:true,value:shown.output}});
      assert.ok(actual.stage?.values.length && Object.keys(actual.values.values).length);
      assert.equal(sha256(canonical(actual.values)),sha256(canonical(expected.values)));
      assert.equal(sha256(canonical(actual.stage)),sha256(canonical(expected.stage)));
      const html = shellHtml(D,{...page,build:{...page.build,preview:view}});
      assert.ok(html.includes('data-experience="request"'));
      for (const text of [alternate,picked.replay.summary,'Project fixtures','Fixture replay','30 scenario visits'])
        assert.ok(html.includes(text),text);
    }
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
    const entryRoot = reportEntry(opened.calls[0]);
    assert.equal(entryRoot,root);
    const captured = new Map(replayed.map(c => [c.name,invocationCircuit(project,{
      ...opened.calls[0],trace:{inspect:{root:c.root}}
    }).circuit]));
    const drawing = await runCircuits(read,runId,workbench,{
      events:opened.calls[0].evidence,entryRoot,captured,working:false,explore:'Explorer'
    });
    assert.deepEqual(new Set(drawing.reached),new Set(replayed.map(c=>c.name)));
    assert.equal(drawing.reached[0],report.capability);
    const chips = [...drawing.svg.matchAll(/data-t="chip:([^"]+)"[^>]*data-invocation="([^"]+)"/g)];
    assert.equal(chips.length,drawing.reached.length);
    for (const [,name,key] of chips) assert.ok(invocationAtChip(opened.calls[0],name,key),name);
    assert.ok(drawing.svg.includes('child='+encodeURIComponent(root)));
    assert.equal(fixture.outcome,'GENERATED');
    checkFindings(fixture.result,'fixture');
    assert.throws(() => checkFindings(fixture.result),/Failed report checks .*score-quoted-exactly/);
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
    // Use the live observer on every retained event, including repeated calls.
    const watching = { provider:report.capability, request:true, pending:true, evidence:[], trace:traceOf() };
    const watched = new Set();
    for (const e of observed) {
      watching.evidence.push(e);
      observeProvider(watching,e);
      const p = e.payload;
      if (!watching.trace.inspect && e.kind === 'execution-graph-captured.v1') {
        const click = invocationAtChip(watching,report.capability,p.rootExecutionId);
        assert.ok(click);
        inspectAction(watching,click);
      }
      if (p?.cellAltitude === 'mechanic' && p.testimonyType === 'cell-execution-testimony.v1') {
        assert.equal(invocationDrawing(watching)?.root,p.rootExecutionId,String(e.cursor));
        assert.equal(watching.trace.inspect.cursor,e.cursor);
        watched.add(p.rootExecutionId);
      }
    }
    assert.equal(watched.size,30);
    // Simulate a single stream delivery of the entire retained request.
    // Compare against the roots of the original testimonies, in order.
    const batch = { ...watching, trace:{ ...traceOf(), frames:[] } };
    for (const e of observed) {
      observeProvider(batch,e);
      if (!batch.trace.inspect && e.kind === 'execution-graph-captured.v1')
        inspectAction(batch,invocationAtChip(batch,report.capability,e.payload.rootExecutionId));
    }
    const expectedRoots = observed.filter(e => e.payload?.testimonyType === 'cell-execution-testimony.v1' ||
      (e.kind === 'nested-capability-invocation.v1' && e.payload.kind === 'admission'))
      .map(e => e.payload.rootExecutionId).filter((root,i,roots) => root !== roots[i-1]);
    const displayed = [];
    while (nextInvocation(batch.trace)) displayed.push(invocationDrawing(batch).root);
    assert.deepEqual(displayed,expectedRoots);
    const result = await read('/workspace/runs/' + liveRun + '/output');
    assert.equal(result.ticker, 'MSFT');
    assert.equal(result.status, 'GENERATED');
    assert.equal(result.retentionDisposition, 'COMMITTED');
    assert.equal(result.deliveryDisposition, 'DELIVERED');
    checkFindings(result,'live');
    assert.throws(() => checkFindings(result),/Failed report checks .*measures-bound/);
    // Explicit readback of a separately generated candidate. Never admit it
    // here or count the historical snapshot as evidence of a successful fix.
    if (process.env.SFX_REPORT_CANDIDATE_RUN) {
      const candidate = process.env.SFX_REPORT_CANDIDATE_RUN;
      assert.match(candidate,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
      assert.ok(!Object.values(findings.sources).includes(candidate));
      assert.ok(previousRequests(requestPage.build,opened.report.port).some(r => r.id === candidate));
      const scope = project.pins.find(p => p.capabilityId === findings.provider);
      const {live:run} = await recordedRun(scope,candidate,read,true);
      assert.equal(run.trace.ended,true);
      const completedCalls = callsOfTrace(run);
      const admissions = run.evidence.filter(e => e.kind === 'nested-capability-invocation.v1' && e.payload.kind === 'admission');
      assert.equal(completedCalls.length,1+admissions.length);
      assert.ok(admissions.length && completedCalls.every(c => c.visits.length && c.steps.length && c.end));
      const inspector = { ...run, pending:true, evidence:[], trace:{ ...traceOf(), frames:[] } };
      for (const event of run.evidence) {
        inspector.evidence.push(event);
        observeProvider(inspector,event);
        if (!inspector.trace.inspect && event.kind === 'execution-graph-captured.v1')
          inspectAction(inspector,invocationAtChip(inspector,run.provider,event.payload.rootExecutionId));
      }
      const displayedRoots = new Set();
      while (nextInvocation(inspector.trace)) displayedRoots.add(invocationDrawing(inspector).root);
      assert.deepEqual(displayedRoots,new Set(completedCalls.map(c=>c.root)));
      const answer = await read('/workspace/runs/' + candidate + '/output');
      assert.deepEqual([answer.ticker,answer.status,answer.retentionDisposition,answer.deliveryDisposition],
        ['MSFT','GENERATED','COMMITTED','DELIVERED']);
      assert.ok(!reportDocument(preview,{result:answer,given:{ticker:'MSFT'},outcome:answer.status}).issue);
      checkFindings(answer);
      for (const [name,digest] of Object.entries(findings.unchangedValidators)) {
        const saved = await read('/workspace/engineering/sql/estate/objects/analysis.' + name);
        assert.equal(saved.digest,digest,name);
      }
    }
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
      const selected = { ...fresh, trace:{ ...fresh.trace, inspect:{ root:call.root } } };
      const pinned = invocationCircuit(project,selected);
      assert.equal(pinned?.id,call.name,call.name);
      assert.equal(pinned.circuit.id,call.name,call.name);
      assert.ok(pinned.circuit.operations.length);
      assert.equal(invocationCircuit({ ...project, suite:{...project.suite,events:[]} },selected),null);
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
    assert.ok(inspected.includes('cam:zoom-in') && inspected.includes('cam:fit'));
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
