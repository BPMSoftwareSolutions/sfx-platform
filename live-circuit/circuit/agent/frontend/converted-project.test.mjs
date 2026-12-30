// @ts-check
// Convert several estate capabilities into one project (start-project.v1.feature) and run one through the kernel (run-page.v1.feature),
// held scenario by scenario on what convert-estate-capabilities answered on staging, 2026-12-26: five real rows of an eleven-capability
// answer. No account, provider call or network.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/converted-project.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { sha256 } from '../../sej/js/declaration.js';
import { inputAdmissionOf } from '../../workbench/js/runs.js';
import { W } from '../js/data.js';
import { foldEdits, ideChoose, ideTargets, selectShown, startRequest } from '../js/ide.js';
import { keepSnapshot } from '../js/github-project.js';
import { buildOpened, projectExperience, projectFilesOf, runProjectSnapshot } from '../js/project-experience.js';
import { bufferOf, editBuffer, openWorkspace } from '../js/project-files.js';
import { loadRunFixtures, replayRunFixtures } from '../js/run-project.js';
import { experience, boundComponents, experienceReads } from '../js/run-experience.js';
import { apply, initial, namedBuild, openProviderTrace, shellHtml, targets, typeIn } from '../js/resolution-view.js';
import { CONVERTER, ESTATE_FILE, askFields, convertEstate, convertedSnapshot, debugEstate, debugInput, estateChoices, estateWorkspace, repairEdit, runConverted, runsOnKernel } from '../js/estate-project.js';

const answer = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/maintenance/evidence/2026-12-26/estate-conversion/answer.json.gz', import.meta.url))).toString('utf8'));
const pinOf = (/** @type {any} */ c) => ({ namespaceId: c.namespaceId, capabilityId: c.capabilityId, definitionDigest: c.definitionDigest, rootScenarioId: c.rootScenarioId });
const pins = answer.capabilities.map(pinOf), names = answer.capabilities.map((/** @type {any} */ c) => c.capabilityId);
const byName = (/** @type {string} */ id) => answer.capabilities.find((/** @type {any} */ c) => c.capabilityId === id);
const textOf = (/** @type {string} */ path) => answer.files.find((/** @type {any} */ f) => f.path === path).text;
/** The converter as it answers: the rows asked for, from the kept answer. */
const converter = (over = (/** @type {any} */ a) => a) => {
  const asked = /** @type {any[]} */ ([]);
  return { asked, run: async (/** @type {any} */ admission) => {
    asked.push(admission);
    const want = new Set(admission.input.capabilities.map((/** @type {any} */ c) => c.capabilityId)), capabilities = answer.capabilities.filter((/** @type {any} */ c) => want.has(c.capabilityId));
    const paths = new Set(capabilities.flatMap((/** @type {any} */ c) => [c.feature, c.sej, c.fixtures]));
    return { runId: 'run-' + asked.length, output: over(structuredClone({ ...answer, capabilities, gaps: answer.gaps.filter((/** @type {any} */ g) => want.has(g.capabilityId)), files: answer.files.filter((/** @type {any} */ f) => paths.has(f.path)) })) };
  } };
};
const io = (over) => { const c = converter(over); return { ...c, current() {} }; };
const convert = async () => convertedSnapshot('Several', await convertEstate(pins, io()));
const open = (/** @type {Record<string, string>} */ files, /** @type {string | undefined} */ build = undefined) => {
  const D = projectExperience({ id: '12345678-0000-4567-bbbb-123456789abc', name: 'Several', glyph: 'folder',
    code: build ? { 'project.json': build } : {}, from: null, entry: null, estate: true,
    build: build ? projectFilesOf({ 'project.json': build }).build : undefined });
  D.estateProject = estateWorkspace(D, files[ESTATE_FILE], files);
  return D;
};
/** What a project reads back once it is saved and reopened. */
async function saved(/** @type {any} */ snapshot) {
  const sent = /** @type {any[]} */ ([]);
  await keepSnapshot(snapshot, 'id', { current() {}, async run(/** @type {any} */ request) {
    sent.push(request);
    return { runId: 'id', output: { status: 'KEPT', command: request.subject, project: { name: snapshot.name }, projectId: 'id', conversationId: 'talk' } };
  } });
  return { sent, files: sent.reduce((files, r) => foldEdits(files, r.input.edit), {}) };
}
/** A kept file's text as the estate has it: with the breaks a save adds taken out. @param {string} text */
const own = (text) => [text.replace(/\n$/, ''), text.replaceAll('\n', '')];
const circuit = 'circuits/adapt-job-market-intelligence-evidence.sej.json';

test('select-shown: every capability the search shows is selected at once beside those before, and pressed again only those are cleared', () => {
  const listed = estateChoices({ contractId: 'circuit-catalog.v1', capabilities: pins.map((/** @type {any} */ p) => ({ ...p, declaredRootScenarioId: p.rootScenarioId })) });
  const D = { ide: W.frontendIde, places: { projects: [] }, estateChoices: listed }, before = listed.find((c) => c.pin.capabilityId === 'start-workflow-run'), shown = listed.filter((c) => c.search.includes('ad'));
  assert.ok(shown.length > 1 && !shown.includes(before));
  const S = (/** @type {string[]} */ keys) => ({ screen: 'ide', ide: null, dock: false, form: { start: 'estate', projectName: 'Several', estateSearch: 'ad', estateKeys: keys } });
  const press = (/** @type {any} */ s) => /<button[^>]*data-t="estate:shown"[^>]*>([^<]*)</.exec(ideChoose(D, s))?.[1];
  assert.equal(press(S([before.key])), W.frontendIde.projects.selectShown.replace('{n}', String(shown.length)));
  const all = selectShown(D, S([before.key]).form);
  assert.deepEqual(new Set(startRequest(D, { ...S([]), form: all })?.capabilities), new Set([before, ...shown].map((c) => c.pin)));
  assert.equal(press({ ...S([]), form: all }), W.frontendIde.projects.clearShown.replace('{n}', String(shown.length)));
  assert.deepEqual(selectShown(D, all).estateKeys, [before.key]);
  const offered = new Set(); ideTargets(D, S([]), offered);
  assert.ok(offered.has('estate:shown'));
  assert.equal(press({ ...S([]), form: { ...all, estateSearch: 'nothing is named this' } }), undefined);
});

test('start-estate: one project keeps each capability\'s Gherkin, SEJ and fixtures exactly, with its revision and digests', async () => {
  const { files } = await saved(await convert()), D = open(files), { files: shown, notes } = D.estateProject;
  assert.deepEqual(D.estateProject.pins.map((/** @type {any} */ p) => p.capabilityId), names);
  for (const c of answer.capabilities) {
    assert.equal(shown[c.feature].text, textOf(c.feature), c.capabilityId + ' Gherkin is word for word');
    assert.ok(own(files[c.sej]).includes(textOf(c.sej)), c.capabilityId + ' SEJ is the estate\'s own text');
    assert.ok(own(files[c.sej]).some((text) => sha256(text) === c.sejDigest));
    if (c.fixtures) assert.equal(files[c.fixtures].replaceAll('\n', ''), textOf(c.fixtures));
    const pin = D.estateProject.pins.find((/** @type {any} */ p) => p.capabilityId === c.capabilityId);
    assert.deepEqual([pin.definitionDigest, pin.featureDigest, pin.sejDigest], [c.definitionDigest, c.featureDigest, c.sejDigest]);
  }
  assert.ok(Object.values(files).every((text) => text.split('\n').every((/** @type {string} */ line) => line.length < 100000)), 'no line is longer than a save takes');
  assert.ok(!notes.some((/** @type {string} */ n) => /no longer|not in this project|could not/.test(n)), notes.join('\n'));
});

test('start-estate: every scenario of every capability opens as a circuit with its rules, and drawing it runs nothing', async () => {
  const D = open((await convert()).files), circuits = Object.values(D.estateProject.files).filter((f) => f.kind === 'circuit');
  const scenarios = answer.capabilities.flatMap((/** @type {any} */ c) => JSON.parse(textOf(c.sej)).scenarios.map((/** @type {any} */ s) => s.scenarioId));
  assert.deepEqual(circuits.map((f) => f.scenario).sort(), scenarios.sort());
  assert.ok(circuits.every((f) => f.value.steps.length && !f.value.unread), 'no step is left without its rule');
  const s = { ...initial(D, D.start), ide: openWorkspace(D, circuit) };
  assert.match(shellHtml(D, s), /adapt-job-market-intelligence-evidence/);
  assert.ok(targets(D, s).size);
});

test('start-estate: what a chosen capability calls says who calls it, and one brought in by two runs is kept once', async () => {
  const caller = byName('start-workflow-run');
  assert.ok(caller.calls.length && !caller.chosen, 'a real capability that was brought in');
  const D = open((await convert()).files);
  const html = shellHtml(D, { ...initial(D, D.start), ide: openWorkspace(D, D.surface.workspace.paths.manifest) });
  assert.match(html, /start-workflow-run<\/b>[^]*?Called by design-missing-fulfillment-workflow/);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...pins[0], capabilityId: 'capability-' + i }));
  const c = converter((a) => ({ ...a, capabilities: [structuredClone(caller)], files: answer.files.filter((/** @type {any} */ f) => [caller.feature, caller.sej].includes(f.path)), gaps: [] }));
  const both = await convertEstate(many, { ...c, current() {} });
  assert.deepEqual(c.asked.map((a) => a.input.capabilities.length), [25, 5], 'at most twenty-five a run');
  assert.ok(c.asked.every((a) => a.subject === CONVERTER));
  assert.equal(both.capabilities.length, 1);
  assert.deepEqual(both.runs, ['run-1', 'run-2']);
  let n = 0;
  const changed = converter((a) => ({ ...a, estateModel: a.estateModel + n++ }));
  await assert.rejects(convertEstate(many, { ...changed, current() {} }), /ESTATE_CHANGED/);
});

test('start-estate: a text that is not what its digest names makes no project', async () => {
  const broken = io((/** @type {any} */ a) => { a.files[0].text += ' '; return a; });
  await assert.rejects(convertEstate(pins, broken), /CONVERTED_TEXT_CHANGED/);
  await assert.rejects(convertEstate(pins, { ...io(), run: async () => ({ code: 'CAPABILITY_NOT_FOUND' }) }), /CAPABILITY_NOT_FOUND/);
});

test('start-estate: a large project is saved in parts, into the one conversation', async () => {
  const snapshot = await convert(), big = { ...snapshot, files: { ...snapshot.files, ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`circuits/large-${i}.graph.json`, ('x'.repeat(900) + '\n').repeat(500)])) } };
  const { sent: saves, files } = await saved(big);
  assert.ok(saves.length > 1);
  assert.deepEqual(files, big.files);
  assert.deepEqual(saves.map((r) => [r.input.conversationId, r.input.project ?? null]), saves.map((_, i) => (i ? ['talk', null] : [null, 'id'])));
  assert.equal(saves[0].input.edit[0].file, ESTATE_FILE, 'the membership goes first');
});

test('name-estate-gaps: each gap names its capability in the project, whose SEJ is still there', async () => {
  const D = open((await convert()).files), html = shellHtml(D, { ...initial(D, D.start), ide: openWorkspace(D, D.surface.workspace.paths.manifest) });
  for (const g of answer.gaps) {
    assert.ok(D.estateProject.notes.includes(g.capabilityId + ' · ' + g.says), g.says);
    assert.ok(html.includes(g.capabilityId + ' · ' + g.says.replaceAll("'", '&#39;')) || html.includes(g.says));
    assert.ok(D.estateProject.files[byName(g.capabilityId).sej]);
  }
  // The template text is shown as what it is: the estate's own, marked as not describing the capability.
  const mismatched = answer.gaps.find((/** @type {any} */ g) => g.gap === 'GHERKIN_MISMATCH');
  const feature = D.estateProject.files[byName(mismatched.capabilityId).feature];
  assert.equal(feature.text, textOf(byName(mismatched.capabilityId).feature));
  assert.equal(feature.canonical.issue, mismatched.says);
});

test('nothing-converted: no project is made, and each reason is said', async () => {
  const says = 'It is a provider port. It has no scenario to run.';
  const none = io((/** @type {any} */ a) => ({ ...a, status: 'NOT_CONVERTED', files: [], gaps: a.capabilities.map((/** @type {any} */ c) => ({ capabilityId: c.capabilityId, namespaceId: c.namespaceId, gap: 'NO_SCENARIO', says })),
    capabilities: a.capabilities.map((/** @type {any} */ c) => ({ ...c, feature: null, featureDigest: null, sej: null, sejDigest: null, fixtures: null })) }));
  const converted = await convertEstate(pins.slice(0, 2), none);
  assert.throws(() => convertedSnapshot('None', converted), (/** @type {any} */ e) => names.slice(0, 2).every((/** @type {string} */ n) => e.message.includes(n + ' · ' + says)));
});

test('reopen-estate: it opens and debugs from what it keeps, and a changed or missing file is named', async () => {
  const { files } = await convert(), D = open(files), file = D.estateProject.files[circuit];
  const draft = JSON.parse(debugInput(file));
  assert.equal(draft.given.contractId ?? file.program.doc.given.contract, file.program.doc.given.contract);
  const fixture = file.cases.find((/** @type {any} */ c) => c.example)?.example;
  assert.ok(fixture, 'its fixtures are there');
  const ran = debugEstate(file, null, JSON.stringify({ given: fixture.given, answers: {} }));
  assert.ok(ran.steps.length, 'the page\'s kernel runs the kept SEJ');
  const [first, second] = answer.capabilities;
  const damaged = open({ ...files, [first.sej]: files[first.sej].replace('"', "'") });
  assert.ok(damaged.estateProject.notes.some((/** @type {string} */ n) => n.startsWith(first.capabilityId) && n.includes('no longer')));
  assert.ok(Object.values(damaged.estateProject.files).some((f) => f.scenario === second.rootScenarioId), 'the others still open');
  const { [second.feature]: _, ...without } = files;
  assert.ok(open(without).estateProject.notes.some((/** @type {string} */ n) => n.startsWith(second.capabilityId) && n.includes('not in this project')));
  // A draft of its expressions is kept in the project without asking the estate.
  const step = file.value.steps.find((/** @type {any} */ x) => x.expression && !x.provider), edited = structuredClone(file.value);
  edited.steps.find((/** @type {any} */ x) => x.name === step.name).expression = { op: 'literal', value: 1 };
  const buffer = bufferOf(D, D.estateProject.files, editBuffer({ ide: { ...openWorkspace(D, circuit), repairPath: circuit } }, JSON.stringify(edited)).ide, circuit);
  assert.match((await repairEdit(buffer, async () => { throw Error('read the estate'); })).file, /^scenarios\/repairs\//);
});

test('run-converted: the kernel runs the capability by name once the estate says it holds the same SEJ', async () => {
  const D = open((await convert()).files), file = D.estateProject.files[circuit], id = file.estate.capabilityId;
  assert.ok(runsOnKernel(D.estateProject, file));
  const given = file.cases.find((/** @type {any} */ c) => c.example).example.given, runs = /** @type {string[]} */ ([]), c = converter();
  const result = await runConverted(D.estateProject, file, JSON.stringify({ given, answers: {} }), { admitted: (run) => runs.push(run), run: async (admission, admitted) => {
    if (admission.subject === CONVERTER) return c.run(admission);
    assert.deepEqual([admission.subject, admission.input], [id, given], 'the request as its contract declares it');
    admitted?.('kernel-run');
    return { runId: 'kernel-run', output: { status: 'ADAPTED_EVIDENCE_BINDING' } };
  } });
  assert.deepEqual([result.run, result.outcome, result.classification, runs], ['kernel-run', 'ADAPTED_EVIDENCE_BINDING', 'success', ['kernel-run']]);
  const s = apply(D, { ...initial(D, D.start), ide: openWorkspace(D, circuit) }, 'ide:fixture:input');
  assert.match(shellHtml(D, s), /data-t="ide:run-kernel"/);
  D.kernelRun = { path: circuit, ...result };
  assert.match(shellHtml(D, s), /kernel-r[^]*ADAPTED_EVIDENCE_BINDING/);
});

test('converted-moved-on: where the estate\'s SEJ differs, each capability is named and no run starts', async () => {
  const D = open((await convert()).files), file = D.estateProject.files[circuit], given = file.cases.find((/** @type {any} */ c) => c.example).example.given;
  const moved = converter((a) => { a.capabilities[0].sejDigest = 'sha256:' + '0'.repeat(64); return a; }), asked = /** @type {string[]} */ ([]);
  await assert.rejects(runConverted(D.estateProject, file, JSON.stringify({ given }), { run: async (admission) => { asked.push(admission.subject); return moved.run(admission); } }), /Nothing was run[^]*adapt-job-market-intelligence-evidence/);
  assert.deepEqual(asked, [CONVERTER]);
  const absent = converter(a => ({ ...a, capabilities: answer.capabilities.filter((/** @type {any} */ p) => p.capabilityId !== file.estate.capabilityId) }));
  await assert.rejects(runConverted(D.estateProject, file, JSON.stringify({ given }), { run: async admission => {
    assert.equal(admission.subject, CONVERTER);
    return absent.run(admission);
  } }), /Nothing was run/);
  await assert.rejects(runConverted(D.estateProject, file, JSON.stringify({ given: { contractId: 'another.v1' } }), { run: async () => assert.fail('nothing is asked for a wrong input') }));
});

test('a request goes in an envelope only where the contract declares one', () => {
  const bare = { type: 'object', properties: { capabilities: { type: 'array' } } }, wrapped = { type: 'object', properties: { contractId: {}, payload: {} } };
  const sent = (/** @type {any} */ schema, /** @type {any} */ request) => inputAdmissionOf('x', 'sidefx:capabilities', { contract: 'x.v1', schema }, request).input;
  assert.deepEqual(sent(bare, { capabilities: [] }), { capabilities: [] });
  assert.deepEqual(sent(wrapped, { a: 1 }), { contractId: 'x.v1', payload: { a: 1 } });
  assert.deepEqual(sent(wrapped, { contractId: 'x.v1', payload: {} }), { contractId: 'x.v1', payload: {} });
});

test('name-estate-gaps: a scenario nothing runs and a port with no scenario are named, and what can run still opens', async () => {
  const odd = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/maintenance/evidence/2026-12-26/estate-conversion/no-event.json.gz', import.meta.url))).toString('utf8'));
  const { files } = await saved(convertedSnapshot('Odd', await convertEstate(odd.capabilities.map(pinOf), { current() {}, run: async () => ({ runId: 'run', output: structuredClone(odd) }) })));
  const { files: shown, notes } = open(files).estateProject, id = 'operate-tooling-migration-verify', port = 'python-markdown-page-libraries-v1-port.v1';
  const graph = JSON.parse(odd.files.find((/** @type {any} */ f) => f.path === 'circuits/' + id + '.graph.json').text), idle = graph.scenarios.filter((/** @type {any} */ s) => !s.event);
  assert.equal(idle.length, 5);
  for (const s of idle) assert.equal(notes.filter((/** @type {string} */ n) => n.startsWith(id + ' · ' + s.scenarioId + ' · ')).length, 1, s.scenarioId);
  assert.deepEqual(notes.filter((/** @type {string} */ n) => n.startsWith(port)), [port + ' · It is a provider port. It has no scenario to run.']);
  assert.ok(!notes.some((/** @type {string} */ n) => /undefined|not a function|Cannot read/.test(n)), notes.join('\n'));
  assert.equal(shown['circuits/' + id + '.sej.json'].value.steps.length, 2);
  assert.ok(shown['circuits/' + id + '.graph.json'] && shown['circuits/' + port + '.graph.json']);
});

test('inspect-platform-provider: a project that keeps a provider port shows its pinned declaration and each operation that calls it', async () => {
  // The project as staging kept it on 2026-12-30: two capabilities, one of which calls a provider port.
  const kept = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/maintenance/evidence/2026-12-30/estate-conversion/provider-port.json.gz', import.meta.url))).toString('utf8'));
  const D = open(foldEdits({}, kept.changes)), shown = Object.values(D.estateProject.files), ports = shown.filter((/** @type {any} */ f) => f.port), id = 'validator-is-email-port.v1';
  const pin = D.estateProject.pins.find((/** @type {any} */ p) => p.capabilityId === id), caller = 'circuits/validate-email-address.sej.json';
  assert.deepEqual(ports.map((/** @type {any} */ f) => f.path), ['bindings/' + encodeURIComponent(pin.namespaceId) + '/' + id + '.json']);
  const [port] = ports;
  assert.deepEqual([port.value.id, port.value.namespace, port.value.definitionDigest], [id, pin.namespaceId, pin.definitionDigest]);
  assert.equal(port.program, undefined);
  assert.deepEqual(port.callers, [{ path: caller, step: 'test' }]);
  const s = { ...initial(D, D.start), ide: openWorkspace(D, port.path) }, link = 'ide:locate:' + encodeURIComponent(caller) + ':operation:test';
  assert.ok(targets(D, s).has(link));
  const next = apply(D, s, link);
  assert.deepEqual([next.ide.file, next.ide.focus], [caller, 'test']);
});

test('debug-estate: a saved fixture steps to the outcome its own assertions name, whatever the declaration calls it', async () => {
  const kept = JSON.parse(gunzipSync(readFileSync(new URL('../../../../docs/maintenance/evidence/2026-12-30/estate-conversion/provider-port.json.gz', import.meta.url))).toString('utf8'));
  const D = open(foldEdits({}, kept.changes)), file = D.estateProject.files['circuits/transform-derive-project-events.sej.json'], fixtures = file.cases.filter((/** @type {any} */ c) => c.example);
  assert.equal(fixtures.length, 2);
  for (const { example } of fixtures) {
    const run = debugEstate(file, example);
    assert.deepEqual([run.outcome, run.holds, run.steps.map((/** @type {any} */ x) => x.name)], ['DERIVED', true, file.value.steps.map((/** @type {any} */ x) => x.name)], example.label);
    // An answer other than the one the fixture asserts never holds, and an outcome no declaration names is still refused.
    const other = { ...example, expect: { ...example.expect, assertions: [{ path: 'status', operator: 'equals', value: 'OTHER' }] } };
    assert.equal(debugEstate(file, other).holds, false);
  }
  const wrong = foldEdits({}, kept.changes), at = 'fixtures/transform-derive-project-events.json', manifest = JSON.parse(wrong[ESTATE_FILE]);
  wrong[at] = wrong[at].replaceAll('"DERIVED"', '"ELSEWHERE"');
  manifest.capabilities.find((/** @type {any} */ c) => c.fixtures === at).fixturesDigest = sha256(wrong[at].replace(/\n$/, ''));
  wrong[ESTATE_FILE] = JSON.stringify(manifest);
  const again = open(wrong).estateProject, refused = again.files[file.path];
  for (const c of refused.cases.filter((/** @type {any} */ x) => x.example)) assert.throws(() => debugEstate(refused, c.example), /No expected outcome/);
  assert.equal(refused.cases.filter((/** @type {any} */ x) => x.example).length, 2, again.notes.join(' '));
});

test('incomplete-run and assemble-page: missing evidence cannot pass or assemble, and live-input stays separate', async () => {
  const origin = { runId: '47acf817-a698-445a-af1c-21ec42108ed4', capabilityId: pins[0].capabilityId, namespaceId: pins[0].namespaceId };
  const snapshot = convertedSnapshot('Run project', await convertEstate(pins, io()), origin);
  const D = open(snapshot.files), project = D.estateProject, files = project.files;
  const ide = openWorkspace(D, D.surface.workspace.paths.manifest);
  const state = { ...initial(D, D.start), ide, form: { 'ask-field:old': 'stale' } };
  const html = shellHtml(D, state);
  assert.match(html, /data-t="ide:replay-source" disabled/);
  assert.match(html, /data-t="ide:live"/);
  assert.match(html, /Reading source run/);
  const before = Object.values(files).map(f => f.text);
  await loadRunFixtures(project, async () => { throw Error('Evidence unavailable'); }, () => false);
  assert.equal(project.suite, undefined);
  await loadRunFixtures(project, async path => {
    assert.ok(path.includes(origin.runId));
    throw Error('Evidence unavailable');
  }, () => true);
  project.replay = await replayRunFixtures(project, ide, 'fixtures');
  assert.equal(project.replay.outcome, 'BLOCKED');
  assert.equal((await replayRunFixtures(project, ide, 'assemble')).outcome, 'BLOCKED');
  assert.match(shellHtml(D, apply(D, state, 'ide:replay-source')), /Evidence unavailable/);
  const live = apply(D, state, 'ide:live');
  assert.equal(files[live.ide.ask].estate.capabilityId, origin.capabilityId);
  assert.equal(live.form['ask-field:old'], undefined);
  assert.equal(live.ide.fixture, 'input');
  assert.match(shellHtml(D, live), /run-request:send/);
  assert.deepEqual(Object.values(files).map(f => f.text), before);
});

test('start-run: scenarios/estate.json records the run the project was made from, and the project opens with that record', async () => {
  const origin = { runId: '47acf817-a698-445a-af1c-21ec42108ed4', capabilityId: 'request-capability-from-objective-v3', namespaceId: 'sidefx:capabilities' };
  const converted = await convertEstate(pins, io());
  converted.gaps.push({ capabilityId: 'a-catalogue-only-command', namespaceId: '', gap: 'NOT_IN_ESTATE',
    says: 'Run 47acf817 reached it, and the estate\u2019s catalogue does not list it.' });
  const snapshot = convertedSnapshot('MSFT executive report', converted, origin);
  assert.match(snapshot.message, /47acf817/);
  assert.deepEqual(JSON.parse(snapshot.files[ESTATE_FILE]).origin, origin);
  const { files } = await saved(snapshot), D = open(files), { notes } = D.estateProject;
  assert.ok(!notes.some((/** @type {string} */ n) => n.includes('Invalid estate project membership')), notes.join('\n'));
  assert.ok(notes.includes('a-catalogue-only-command · Run 47acf817 reached it, and the estate\u2019s catalogue does not list it.'), 'name-run-gaps: the gap of no pin\u2019s own is named');
  const manifest = Object.values(D.estateProject.files).find((/** @type {any} */ f) => f.kind === 'manifest');
  assert.deepEqual(manifest.value.origin, origin);
  // Without an origin nothing is recorded, as every project made so far reads.
  const plain = convertedSnapshot('Several', await convertEstate(pins, io()));
  assert.ok(!('origin' in JSON.parse(plain.files[ESTATE_FILE])));
  assert.equal(plain.message, 'Convert estate capabilities into one project');
});

test('run-request: Run opens the request beside the circuit, typed fields compose it, and nothing runs before Send', async () => {
  const D = open((await convert()).files);
  const opened = { ...initial(D, D.start), ide: openWorkspace(D, circuit) };
  assert.match(shellHtml(D, opened), /data-t="ide:ask"/, 'Run stays beside Window in the project toolbar');
  const s = apply(D, opened, 'ide:ask');
  assert.equal(s.ide.ask, circuit, 'Run opens the request for the open circuit');
  const html = shellHtml(D, s);
  const file = D.estateProject.files[circuit];
  for (const f of askFields(file)) assert.match(html, new RegExp(f.kind === 'fixed' ? 'readonly' : 'input:ask-field:' + f.name), f.name + ' is a field');
  assert.match(html, /data-t="run-request:send"/, 'the request is sent on the engineer{0}s press alone'.replace('{0}', String.fromCharCode(8217)));
  assert.match(html, /Request · /, 'the composed request is shown');
  assert.match(html, new RegExp(file.estate.capabilityId), 'the capability it binds is named');
  assert.ok(!s.ide.result && !D.kernelRun, 'no provider runs before Send');
  const typed = typeIn(s, 'input:ask-field:' + askFields(file).find((/** @type {any} */ x) => x.kind !== 'fixed').name, 'typed-value', D);
  assert.match(shellHtml(D, typed), /typed-value/, 'a typed field lands in the request');
  const closed = apply(D, typed, 'ide:ask-close');
  assert.equal(closed.ide.ask, null, 'the request closes without running');
});

test('watch-request: the finished run owns a document with the circuit, the outcome it reached and its answer', async () => {
  const D = open((await convert()).files);
  const s = apply(D, { ...initial(D, D.start), ide: openWorkspace(D, circuit) }, 'ide:ask');
  D.verbRun = { verb: 'debug', id: 'kernel-run-12345678', pending: false, outcome: 'ADAPTED_EVIDENCE_BINDING', answer: { status: 'ADAPTED_EVIDENCE_BINDING' },
    provider: 'adapt-job-market-intelligence-evidence', trace: { visible: true, rows: [], roots: new Map(), follow: true, index: -1, after: 0, ended: true } };
  const traced = shellHtml(D, openProviderTrace(D, s));
  assert.match(traced, /Integrated circuit/, 'the run owns a document beside the files');
  assert.match(traced, /ADAPTED_EVIDENCE_BINDING/, 'the outcome it reached is shown');
  assert.match(traced, /Its answer/, 'the response is shown with the run');
});

test('source-run: the estate manifest links only a valid recorded origin to Explorer', async () => {
  const converted = await convertEstate(pins, io());
  const manifestHtml = (/** @type {any} */ snapshot) => {
    const D = open(snapshot.files);
    return shellHtml(D, { ...initial(D, D.start), ide: openWorkspace(D, D.surface.workspace.paths.manifest) });
  };
  const origin = { runId: '47acf817-a698-445a-af1c-21ec42108ed4', capabilityId: 'request-capability-from-objective-v3', namespaceId: 'sidefx:capabilities' };
  const snapshot = convertedSnapshot('Report', converted, origin);
  assert.match(manifestHtml(snapshot), /href="\/circuit\/explorer\?run=47acf817-a698-445a-af1c-21ec42108ed4&amp;capability=request-capability-from-objective-v3&amp;namespace=sidefx%3Acapabilities&amp;at=observe&amp;look=estate"[^>]*>Source run · 47acf817<\/a>/);
  assert.doesNotMatch(manifestHtml(convertedSnapshot('Several', converted)), /Source run/);
  snapshot.files[ESTATE_FILE] = snapshot.files[ESTATE_FILE].replace(origin.runId, 'bad&run=12345678');
  assert.doesNotMatch(manifestHtml(snapshot), /Source run/);
});

test('request-experience: child transitions share a pending declaration and a fresh read replaces it',async () => {
  const requests = /** @type {string[]} */ ([]);
  const read = experienceReads(async path=>{requests.push(path); return path;});
  const path = '/workspace/circuits/generate-executive-financial-report/scenario';
  const original = read(path);
  for (let i=0;i<30;i++) assert.equal(read(path),original);
  await original;
  assert.equal(read(path),original);
  await read(path,true);
  assert.deepEqual(requests,[path,path+'?refresh=1']);
  assert.equal(await read(path),path+'?refresh=1');
});

test('start-run-ui: identity issues one project, reopened in Build beside all the original conversion files', async () => {
  const origin = { runId: '47acf817-a698-445a-af1c-21ec42108ed4', capabilityId: pins[0].capabilityId, namespaceId: pins[0].namespaceId };
  const base = convertedSnapshot('Several', await convertEstate(pins, io()), origin);
  const snapshot = await runProjectSnapshot(base, 'ui');
  const { files } = await saved(snapshot);
  assert.equal(snapshot.count, Object.keys(files).length);
  assert.deepEqual(files, snapshot.filesForProject('id'));
  assert.deepEqual(JSON.parse(files['project.json']), { project: 'id', interface: 'ui', files: [] });
  assert.deepEqual(JSON.parse(files[ESTATE_FILE]).origin, origin);
  const { [experience.file]:binding,...declarations } = projectFilesOf(files).declared;
  assert.deepEqual(declarations, base.files);
  const doc = JSON.parse(binding);
  assert.deepEqual(doc.origin,origin);
  assert.deepEqual(doc.components.map(c=>c.capabilityId),JSON.parse(base.files[ESTATE_FILE]).capabilities.map(c=>c.capabilityId));
  assert.equal(doc.renderer,experience.renderer);
  const { [ESTATE_FILE]: membership, ...code } = files;
  const build = projectFilesOf(code).build;
  assert.ok(build);
  const D = projectExperience({ id: 'id', name: 'Several', glyph: 'folder', entry: null, from: null, code, build, estate: true });
  D.estateProject = estateWorkspace(D, membership, files);
  const own = Object.fromEntries(Object.entries(code).filter(([p]) => p === 'project.json' || !(p in D.estateProject.files)));
  const state = buildOpened(D, initial(D, D.start), own, s => namedBuild(D, s, D.project.name, build.interface));
  assert.equal(state.build.name, 'Several');
  assert.equal(state.build.iface, 'ui');
  assert.equal(state.build.feature, null, 'no converted feature is the new UI');
  assert.match(shellHtml(D, state), /data-t="build:workspace"/);
  assert.match(shellHtml(D, state), /data-t="page-files"/, 'Build from files is available on the first screen');
  assert.ok(D.estateProject.files[circuit]);
  assert.deepEqual(D.estateProject.pins.map((/** @type {any} */ p) => p.capabilityId), names);
  assert.equal(D.estateProject.files[experience.file].text,binding);
  const visible = apply(D,state,'build:run');
  assert.match(shellHtml(D,visible),/data-experience="source"/);
  assert.doesNotMatch(shellHtml(D,apply(D,visible,'experience:close')),/data-experience="source"/);
  await boundComponents(D.estateProject);
  const changed = { ...D.estateProject,origin:{...origin,runId:'another-run'} };
  await assert.rejects(boundComponents(changed));
  assert.deepEqual((await saved(await runProjectSnapshot(base, null))).files, base.files);
  await assert.rejects(runProjectSnapshot({ ...base, files: { 'project.json': 'kept' } }, 'ui'), /CONVERTED_FILE_NAME/);
});

test('build-beside-estate: Build opens beside the converted capabilities, and each face keeps its state', async () => {
  const D = open((await convert()).files);
  assert.ok(D.runs.length && D.build.kernel, 'Build runs on the frontend kernel in a converted project');
  const estateFace = { ...initial(D, D.start), ide: { ...openWorkspace(D, circuit), expanded: ['features'] } };
  assert.match(shellHtml(D, estateFace), /data-t="build:page"/, 'Build stands in the project toolbar');
  const build = apply(D, estateFace, 'build:page');
  assert.ok(build.build && !build.build.created, 'Build opens its own new-project editor');
  const html = shellHtml(D, build);
  assert.match(html, /data-t="build:workspace"/, 'Estate capabilities leads back to the circuits');
  assert.doesNotMatch(html, /data-t="ide:ask"/, 'Build stands in front of the estate run');
  const back = apply(D, build, 'build:workspace');
  assert.equal(back.build, null, 'the estate workspace returns');
  assert.equal(back.ide.file, circuit, 'the estate face keeps its open circuit');
  assert.deepEqual(back.ide.expanded, ['features'], 'the estate face keeps its explorer');
  assert.match(shellHtml(D, back), /data-t="ide:ask"/, 'the estate face keeps Run');
  const again = apply(D, back, 'build:page');
  assert.ok(again.build && again.ide.enabled, 'Build returns as it was left');
});

test('build-beside-estate: a converted project that keeps Build content opens in Build, the estate workspace one press away', async () => {
  const manifest = JSON.stringify({ project: '12345678-0000-4567-bbbb-123456789abc', interface: 'ui', files: [] });
  const D = open((await convert()).files, manifest);
  const s0 = initial(D, D.start);
  assert.ok(s0.build, 'the project opens in Build');
  assert.ok(D.estateProject.pins.length, 'the estate capabilities stay with the project');
  const back = apply(D, s0, 'build:workspace');
  assert.equal(back.build, null, 'Estate capabilities opens the converted circuits');
  assert.ok(D.estateProject.files[back.ide.file], 'the estate face opens on the estate manifest');
  const again = apply(D, back, 'build:page');
  assert.ok(again.build, 'Build returns with the project');
});
