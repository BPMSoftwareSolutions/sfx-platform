// The scenarios of view-project-file.v1 that follow one canonical scenario from its Gherkin to its runs. The two features are cut from the
// owner's projects Read Public Source Repository and Extract Code Mechanics (2026-12-26): their provider rows and contracts are verbatim.
import assert from 'node:assert/strict';
import test from 'node:test';
import { projectExperience, projectFilesOf, buildOpened, buildChanges, savedProjectInput, projectInputShape } from '../js/project-experience.js';
import { bindPorts, runRequest, compileSavedFeature } from '../js/page-provider.js';
import { initial, apply, drawnOf, shellHtml } from '../js/resolution-view.js';
import { buildType, buildPress, buildKeptFiles, compileOf, compileTransformFeature, estateCompiled, openOf, syncOf, workOf, worldOf, workingRevision } from '../js/build.js';
import { ATTEMPTS, attemptsOf, checkProviderStop, fixturesRan, scenarioEvidence, withAttempt, requestEnded, runPreflight } from '../js/scenario-evidence.js';
import { outcomeReceipt } from '../../sej/js/estate-fixtures.js';
import { joinFlow } from '../../deck-trace.js';
import { sha256, canonical } from '../../sej/js/declaration.js';

const id = 'p-reader', TRANSFORM = 'sda-authority-transformation-port.v1', HTTP = 'http-exchange-public';
const reader = `@capability:read-public-source-repository
Feature: See every file at a public GitHub commit
  As an engineer
  I want Extract Code Mechanics to read the exact revision I selected
  So that Transform can start with the code and report any missing source.

  Background:
    Given the input read-public-source-repository-request.v1
      | field | type | what it is | schema |
      | organization | string | The public GitHub owner. | {"type":"string","pattern":"^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$"} |
      | repository | string | The repository name within that owner. | {"type":"string","pattern":"^(?![.]{1,2}$)[A-Za-z0-9_.-]{1,100}$"} |
      | commit | string | The exact Git commit in the import. | {"type":"string","pattern":"^[0-9a-f]{40}$"} |
    When Extract Code Mechanics requests the public inventory
    Then it ends at one of its outcomes in read-public-source-repository-result.v1
      | outcome | classification | what it means | decided by |
      | RETURNED | success | The pinned inventory contains every verified file path once. | inventory.status is "RETURNED" |
      | REFUSED | failure | I see which check failed and no usable inventory. | inventory.status is "REFUSED" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | revision | http-exchange-public | capability | method, url | http-exchange-public | GET https://api.github.com/repos/{organization}/{repository}/git/commits/{commit} for the requested commit and root tree identity. |
      | tree | http-exchange-public | capability | method, url | http-exchange-public | Only after a matching commit, GET https://api.github.com/repos/{organization}/{repository}/git/trees/{rootTreeSha}?recursive=1 using the verified tree SHA. |
      | inventory | sda-authority-transformation-port.v1 | platform | organization, repository, commit, revision, tree | sda-authority-transformation-port.v1 | Verify both responses and their identities, reject incomplete trees and return ordered file paths or a precise refusal. |

  @scenario:read-pinned-commit @providers:http-exchange-public,sda-authority-transformation-port.v1
  Scenario: Open the selected mp3-editor revision without preparing a reading
    Given the repository is BPMSoftwareSolutions/mp3-editor
    When Extract Code Mechanics asks for the public inventory
    Then I see RETURNED for that commit with the files in ascending path order
    Examples: the fixtures that prove it
      | fixture |
      | Exact public commit |

  @scenario:wrong-revision @providers:http-exchange-public,sda-authority-transformation-port.v1
  Scenario: Stop before reading an unrelated tree
    Given the public commit read names another repository or commit or has no valid root tree SHA
    When the revision is checked
    Then I see REFUSED with the failed identity check
    Examples: the fixtures that prove it
      | fixture |
      | Commit mismatch |

  @scenario:unproven @providers:sda-authority-transformation-port.v1
  Scenario: A scenario that names no fixture
    Given nothing proves it
    When I read it
    Then it says so
`;
const settledTree = reader.replace('{rootTreeSha}', '{revision.rootTreeSha}');
const files = (feature, more = {}) => ({ 'project.json': JSON.stringify({ project: id, interface: 'api', files: [] }), 'features/read-public-source-repository.feature': feature, ...more });
function open(code) {
  const D = projectExperience({ id, name: 'Reader', glyph: 'cube', entry: null, code, from: null, build: projectFilesOf(code).build });
  return { D, s: buildOpened(D, initial(D, D.start), code, () => assert.fail('Missing build')) };
}
const sourceOf = (D, s) => Object.values(worldOf(D, workOf(s.build)))[0];
const stepOf = (src, name) => src.steps.find(x => x.name === name);
const port = { id: HTTP, definitionDigest: 'a'.repeat(64), inputContract: 'http-exchange-public-request.v1', resultContract: 'http-exchange-public-result.v1',
  request: { type: 'object', required: ['method', 'url'], properties: { method: { type: 'string', enum: ['GET', 'HEAD'] }, url: { type: 'string', pattern: '^https://' } } },
  answer: { type: 'object', properties: { status: { type: 'string' }, httpStatus: { type: 'integer' }, body: { type: 'string' }, rootTreeSha: { type: 'string' } } } };
const declared = { ...port, declared: { ...port } };
const bind = (D, s) => { D.ports = [declared]; return buildPress(D, s, 'stage:bind'); };
const type = (D, s, step, change) => {
  let x = buildPress(D, s, 'write:' + step);
  const value = change(JSON.parse(x.build.writing.text));
  x = buildType(D, x, 'input:build-sej', JSON.stringify(value));
  return buildPress(D, x, 'keep');
};
/** The inventory's rule, typed as the engineer types it: the commit read back is the commit asked for. */
const rule = x => ({ ...x, expression: { op: 'object', fields: { status: { op: 'if', when: { op: 'equals', left: { op: 'path', path: 'revision.httpStatus' }, right: { op: 'literal', value: 200 } },
  then: { op: 'literal', value: 'RETURNED' }, else: { op: 'literal', value: 'REFUSED' } } } } });
const answers = httpStatus => ({ revision: { status: 'EXCHANGED', httpStatus, body: '{}', rootTreeSha: 'd'.repeat(40) }, tree: { status: 'EXCHANGED', httpStatus, body: '{}', rootTreeSha: '' } });
const given = { organization: 'BPMSoftwareSolutions', repository: 'mp3-editor', commit: 'a00e534fbd32b85fb55c9924b683a055f01d5103' };
/** The reader with every rule written, its ports bound and, for each fixture asked for, that fixture typed. */
function whole(...fixtures) {
  const { D, s } = open(files(settledTree));
  let x = type(D, bind(D, s), 'inventory', rule);
  for (const [label, status, outcome] of fixtures) {
    x = buildPress(D, x, 'fixture-for:' + label);
    x = buildType(D, x, 'input:build-sej', JSON.stringify({ label, given, answers: answers(status), expect: { outcome } }));
    x = buildPress(D, x, 'keep');
  }
  return { D, s: x };
}
const of = (D, s, scenario) => scenarioEvidence(D, s).scenarios.find(x => x.id === scenario);

test('rebind-providers: only a bound estate call offers a refresh, which keeps edits and updates the saved pin', () => {
  const show = (D, s) => shellHtml(D, apply(D,s,'build:scenario:read-pinned-commit'));
  const fresh = open(files(settledTree));
  assert.match(show(fresh.D, fresh.s), /title="Bind providers"/);
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']);
  assert.match(show(D,s), /data-t="build:stage:bind" title="Rebind providers"/);
  assert.doesNotMatch(show({ ...D, bindingBusy:true },s), /title="Rebind providers"/);
  const local = open(files(settledTree.replace('@providers:' + HTTP + ',' + TRANSFORM, '@providers:' + TRANSFORM)));
  assert.doesNotMatch(show(local.D,bind(local.D,local.s)), /title="Rebind providers"/);
  const next = { ...port, definitionDigest:'b'.repeat(64), resultContract:'refreshed.v1' };
  const data = { ...D, ports:[{ ...next, declared:next }] };
  const bound = buildPress(data,s,'stage:bind');
  const back = open(buildKeptFiles(data,bound));
  const reopened = sourceOf(back.D,back.s);
  assert.equal(reopened.providers[0].definitionDigest, next.definitionDigest);
  assert.equal(reopened.providers[0].resultContract, next.resultContract);
  assert.deepEqual(reopened.examples,sourceOf(D,s).examples);
  assert.equal(sourceOf(D,s).providers[0].definitionDigest, port.definitionDigest);
});

test('large-fixture: show the entire editable answer and reopen it without rendering a span per token', () => {
  const { D, s } = whole();
  const value = answers(200);
  value.tree.body = 'x'.repeat(270000) + '</textarea>last';
  const data = { ...D, build:{ ...D.build, run:{ given, answers:value } } };
  const draft = buildPress(data,s,'fixture-for:Exact public commit');
  const html = shellHtml(data,draft);
  assert.match(html, /<textarea class="sr-plain-fixture"[^>]*data-form="build-sej"/);
  assert.ok(html.includes('&lt;/textarea&gt;last'));
  const f = JSON.parse(draft.build.writing.text);
  f.expect.outcome = 'RETURNED';
  const kept = buildPress(data,buildType(data,draft,'input:build-sej',JSON.stringify(f)),'keep');
  const back = open(buildKeptFiles(data,kept));
  const edit = buildPress(back.D,back.s,'revise-fixture:Exact public commit');
  assert.deepEqual(JSON.parse(edit.build.writing.text).answers,value);
  assert.match(shellHtml(back.D,edit), /<textarea readonly class="sr-plain-fixture"/);
  assert.doesNotMatch(shellHtml(D,buildPress(D,s,'fixture-for:Exact public commit')), /sr-plain-fixture/);
});

test('saved-project-input: only saved bytes and the matching fixture run may cross the project boundary', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']);
  const kept = buildKeptFiles(D, fixturesRan(D,s,apply(D,s,'build:part:fixtures'),'2026-12-26T18:00:00.000Z'));
  const before = structuredClone(kept);
  const load = (fields, files = kept) => savedProjectInput({ id, name:'Reader', files,
    given:Object.entries(fields).map(([name,required]) => ({ name,schema:{ type:'object',required } })) });
  const fields = { revision:['capabilityId','digest','files'], feature:['spec','digest'], circuit:['sej','digest'], bindings:[], runs:[], fixtures:[] };
  const { input, digest } = load(fields);
  assert.equal(digest,workingRevision(D,s.build));
  assert.equal(input.feature.digest,sha256(kept[input.feature.path]));
  assert.deepEqual(input.circuit.sej,JSON.parse(kept[input.circuit.path]));
  assert.deepEqual(input.runs,[{ label:'Exact public commit',revision:digest,reached:'RETURNED' }]);
  assert.equal(input.bindings[0].bound,port.definitionDigest);
  assert.deepEqual(input.fixtures.examples,JSON.parse(kept[input.fixtures.path]));
  assert.equal(input.revision.declaration,null);
  assert.deepEqual(load({ feature:['text','digest'] }).input.feature,{ text:settledTree, digest:sha256(settledTree) });
  assert.equal(load({ feature:['id','input','providers','outcomes'] }).input.feature.providers.length,3);
  assert.deepEqual(load({ circuit:['id','steps','answer'], spec:['input','scenarios'] }).input.circuit,input.circuit.sej);
  assert.deepEqual(load({ revision:['capabilityId','digest','document'] }).input,{ revision:{ capabilityId:input.circuit.sej.id,digest,base:null,document:null } });
  assert.equal(projectInputShape([{ name:'feature',schema:{ type:'object' } }]),'');
  assert.throws(() => load(fields,{ ...kept,[ATTEMPTS]:undefined }),/Run the fixtures/);
  assert.throws(() => load(fields,{ ...kept,[ATTEMPTS]:kept[ATTEMPTS].replace(digest,sha256('other')) }),/Run the fixtures/);
  assert.throws(() => load(fields,{ ...kept,[input.circuit.path]:undefined }));
  assert.throws(() => load(fields,{ ...kept,[input.circuit.path]:kept[input.circuit.path] + ' ' }));
  assert.deepEqual(kept,before);
});

test('review-provider-change: a new provider name is called at once, with the operations, edits and fixtures kept and the binding expired', () => {
  const { D, s } = whole(['Exact public commit',200,'RETURNED']);
  const before = sourceOf(D,s), text = s.build.feature.replaceAll(HTTP,HTTP + '-v2'), path = 'build:open:features/read-public-source-repository.feature';
  const changed = buildType(D,s,'build-feature',text), after = sourceOf(D,changed);
  assert.equal(changed.build.conflict,null);
  assert.deepEqual(after.steps,before.steps.map(step => step.provider ? {...step,provider:HTTP+'-v2'} : step));
  assert.deepEqual(after.examples,before.examples);
  assert.equal(after.providers?.length ?? 0,0);
  assert.ok(!changed.build.ran && !changed.build.covered);
  const html = shellHtml(D,apply(D,changed,path));
  assert.doesNotMatch(html,/Apply provider changes/);
  for (const step of ['revision','tree']) assert.ok(html.includes(step + ' · ' + HTTP + ' → ' + HTTP + '-v2'));
  // The changed project is what the next save keeps, and it opens the same.
  assert.ok(Object.keys(buildChanges(D,changed,buildChanges(D,s,null).kept).changed).length);
  const reopened = open(buildKeptFiles(D,changed));
  assert.deepEqual(sourceOf(reopened.D,reopened.s).steps,after.steps);
  // Typed one letter at a time, and typed back, it says nothing changed.
  const typed = ['-','-v','-v2','-v','-',''].reduce((x,end) => buildType(D,x,'build-feature',text.replaceAll(HTTP + '-v2',HTTP + end)),s);
  assert.deepEqual(sourceOf(D,typed).steps,before.steps);
  assert.ok(!shellHtml(D,apply(D,typed,path)).includes(HTTP + ' → '));
});

test('map-each-request: one list drives both item fields and text rules round-trip', () => {
  const feature = reader + '\n#@map tree.url = each(revision.files,"url",100)\n#@map tree.method = each(revision.files,"method",100)' +
    '\n#@rule inventory.parts = matches-all(repository,"^([^/]+)/([^/]+)$")\n#@rule inventory = {ok:matches(commit,"[0-9a-f]{40}"),paths:slice(parts,0,1)}';
  const {D,s} = open(files(feature)), src = sourceOf(D,s), tree = stepOf(src,'tree');
  assert.deepEqual(tree.each,{op:'path',path:'revision.files'});
  assert.equal(tree.limit,100);
  assert.deepEqual(tree.expression.fields.method,{op:'path',from:tree.as,path:'method'});
  assert.equal(stepOf(src,'inventory').expression.bindings.parts.pattern,'^([^/]+)/([^/]+)$');
  const reopened = open(buildKeptFiles(D,s));
  assert.deepEqual(sourceOf(reopened.D,reopened.s).steps,src.steps);
  for (const bad of ['each(tree.files,"url",100)','each(revision.files,"url",0)','each(revision.files,"url",101)',
    'each(revision.files,"url",99)','each(revision.other,"url",100)','each(revision.files,"constructor",100)',
    'if(true,each(revision.files,"url",100),null)','matches(commit,repository)','matches(commit,"[")']) {
    assert.ok(compileOf(D,feature.replace('each(revision.files,"url",100)',bad)).refused,bad);
  }
  // A row I write is the last word on its step, over the rule and the request the saved circuit already holds; without it, they are back.
  const saved = JSON.parse(files(reader)[Object.keys(files(reader)).find(x => x.startsWith('circuits/'))] ?? 'null') ?? sourceOf(open(files(reader)).D,open(files(reader)).s);
  const held = { op:'object', fields:{ status:{ op:'literal', value:'HELD' } } }, own = { ...saved, steps:saved.steps.map(x => x.name === 'inventory' ? { ...x, expression:held } : x) };
  delete own.examples; delete own.providers; delete own.feature;
  const q = open({ ...files(reader), 'circuits/read-public-source-repository.sej.json':JSON.stringify(own,null,2) });
  assert.deepEqual(stepOf(sourceOf(q.D,q.s),'inventory').expression,held);
  const ruled = buildType(q.D,q.s,'build-feature',feature);
  assert.deepEqual(sourceOf(q.D,ruled).steps,src.steps);
  assert.deepEqual(stepOf(sourceOf(q.D,buildType(q.D,ruled,'build-feature',reader)),'inventory').expression,held);
  // While I debug, the step after the list reads every answer in order, and so does a breakpoint's condition.
  const listed = ['one','two'].map(url => ({ url:'https://example.org/'+url, method:'GET' })), each = listed.map((x,i) => ({ ...answers(200).tree, body:String(i + 1) }));
  const row = '\n#@case ' + JSON.stringify({ label:'Exact public commit', given, answers:{ revision:{ ...answers(200).revision, files:listed }, tree:each }, outcome:'RETURNED', check:{ status:'RETURNED' } });
  const p = open(files(feature.replace('{ok:matches(commit,"[0-9a-f]{40}"),paths:slice(parts,0,1)}','{status:"RETURNED",paths:slice(parts,0,1)}') + row));
  let at = apply(p.D,p.s,'ide:open:circuits/read-public-source-repository.sej.json');
  at = ['ide:point:inventory','ide:debug'].reduce((x,t) => apply(p.D,x,t),at);
  assert.equal(at.ide.frames.length,1,at.ide.message);
  const frame = at.ide.frames.at(-1), now = frame.events[frame.index];
  assert.equal(now.name,'inventory');
  assert.deepEqual(now.scope.tree,each);
  assert.deepEqual(JSON.parse(frame.events.find(e => e.name === 'tree').value),each);
});

test('feature-rule: declarative mappings, objects, collections and checked cases survive a Build round trip', () => {
  const rows = [
    '#@const revision.method = "GET"',
    '#@map tree.url = concat("https://example.org/",revision.rootTreeSha)',
    '#@rule inventory.paths = map([revision,tree],item,item.httpStatus)',
    '#@rule inventory.ok = every(paths,code,equals(code,200))',
    '#@rule inventory = {status:if(ok,"RETURNED","REFUSED"),codes:paths,request:objectOf(object-from-entries(map(["url"],field,{key:field,value:pathOf(field)}))),check:equalTo(pathOf("tree.httpStatus"),literalOf(200))}',
    '#@case ' + JSON.stringify({label:'Exact public commit',given,answers:answers(200),outcome:'RETURNED',check:{'codes.1':200,'request.fields.url.path':'url','check.right.value':200}})
  ];
  const text = reader + '\n' + rows.join('\n') + '\n', p = open(files(text));
  const s = bind(p.D,p.s), src = sourceOf(p.D,s), f = src.examples[0];
  assert.deepEqual(src.steps.map(st=>st.name),['revision','tree','inventory']);
  const result = buildPress(p.D,s,'run-fixtures');
  assert.equal(result.build.ran != null,true);
  const back = open(buildKeptFiles(p.D,result));
  assert.deepEqual(sourceOf(back.D,back.s),src);
  assert.equal(src.examples.length,1);
  assert.equal(buildPress(back.D,back.s,'run-fixtures').build.ran != null,true);
  assert.equal(f.expect.check['codes.1'],200);
  assert.equal(of(p.D,result,'read-pinned-commit').status,'passed');
  const wrong = open(files(text.replace('"codes.1":200','"codes.1":404'))), bound = bind(wrong.D,wrong.s);
  assert.equal(of(wrong.D,buildPress(wrong.D,bound,'run-fixtures'),'read-pinned-commit').status,'failed');
});

test('quote-rule: the compiler can return an unevaluated template and a scoped provider request', () => {
  const rows = [
    '#@rule inventory.template = formatOf("https://api.github.com/repos/{owner}/{tree}",{owner:pathOf("organization"),tree:fromOf("checked","rootTreeSha")})',
    '#@rule inventory = {status:"RETURNED",request:letOf({url:template},whenOf(pathOf("matched"),fromOf("url",""),literalOf(null)))}',
    '#@case ' + JSON.stringify({label:'Exact public commit',given,answers:answers(200),outcome:'RETURNED',
      check:{ 'request.op':'let','request.bindings.url.op':'format','request.bindings.url.values.owner.path':'organization',
        'request.bindings.url.values.tree.from':'checked','request.value.op':'if','request.value.then.from':'url' }})
  ];
  const {D,s} = open(files(settledTree + '\n' + rows.join('\n') + '\n'));
  const ran = buildPress(D,bind(D,s),'run-fixtures');
  assert.equal(of(D,ran,'read-pinned-commit').status,'passed');
  assert.ok(compileOf(D,reader + '\n#@rule inventory = formatOf("no values")').refused);
});

test('feature-rule: bad rows refuse at the source and preserve the previous circuit', () => {
  const {D,s} = whole(['Exact public commit',200,'RETURNED']);
  const earlier = sourceOf(D,s);
  for (const row of ['#@map revision.url = tree.url','#@rule inventory = call("provider")',
    '#@rule unknown = 1','#@map tree.method = revision.constructor','#@const tree.url = bad',
    '#@rule inventory = {a:1,a:2}', '#@map revision.bad = commit', '#@rule inventory = missing',
    '#@rule inventory = 1\n#@rule inventory = 2', '#@rule inventory = {status:1} window()']) {
    const text = reader + row, result = compileOf(D,text);
    assert.ok(result.refused, row);
    assert.equal(result.line,text.split('\n').length,row);
    assert.deepEqual(sourceOf(D,buildType(D,s,'input:build-feature',text)),earlier);
  }
  // A saved fixture follows the row that wrote it, in a project opened again too; one I changed apart from its row stops the feature.
  const rowOf = (given) => reader + '#@case ' + JSON.stringify({label:'Exact public commit',given,answers:answers(200),outcome:'RETURNED',check:{status:'RETURNED'}});
  const moved = { ...given, repository:'another' }, back = open(buildKeptFiles(D,buildType(D,open(files(reader)).s,'build-feature',rowOf(given))));
  const followed = buildType(back.D,back.s,'build-feature',rowOf(moved));
  assert.equal(followed.build.conflict,null);
  assert.deepEqual(sourceOf(back.D,followed).examples.map(x => x.given),[moved]);
  assert.deepEqual(sourceOf(back.D,buildType(back.D,followed,'build-feature',reader)).examples ?? [],[]);
  const opened = buildPress(back.D,followed,'revise-fixture:Exact public commit'), byHand = { ...JSON.parse(opened.build.writing.text), given:{ ...given, repository:'by-hand' } };
  const changed = buildPress(back.D,buildType(back.D,opened,'input:build-sej',JSON.stringify(byHand)),'keep');
  assert.deepEqual(sourceOf(back.D,changed).examples.map(x => x.given.repository),['by-hand']);
  assert.match(buildType(back.D,changed,'build-feature',rowOf({ ...given, repository:'third' })).build.conflict.refused,/fixture differs/);
  const clash = reader + '#@case ' + JSON.stringify({label:'Exact public commit',given,answers:answers(404),outcome:'REFUSED',check:{status:'REFUSED'}});
  const typed = buildType(D,s,'input:build-feature',clash);
  assert.match(typed.build.conflict.refused,/fixture differs/);
  assert.deepEqual(sourceOf(D,typed),earlier);
});

// Transport doubles exercise the editor boundary only. No test result here qualifies an estate compiler.
const compilerId = 'compile-gherkin', resultId = 'compiled-feature.v1', pin = 'c'.repeat(64);
const compilerCase = ({ D, s }, change = {}) => {
  const text = s.build.feature, circuit = structuredClone(compileTransformFeature(D, text));
  const result = { contractId:resultId, status:'COMPILED', featureDigest:sha256(text), spec:structuredClone(s.build.spec),
    circuit, circuitDigest:sha256(canonical(circuit)), open:[], sourceLines:{ revision:1 }, ...change };
  const log = { at:'2026-12-26T18:23:00.000Z' }, reads = [];
  const io = {
    async read(path) {
      reads.push(path);
      if (path.endsWith('/operations')) return { status:200, body:{ contractId:'capability-operations.v1', capabilityId:compilerId, digest:pin,
        scenarios:[{ id:'compile', authority:{ state:'RESOLVED' }, inputs:[{ state:'RESOLVED', contract:'compile-gherkin-request.v1', schema:{ type:'object', required:['feature'] } }],
          outcomes:[{ terminal:true, contract:resultId, schema:{ type:'object' } }] }] } };
      assert.equal(path, '/workspace/circuits/compile-gherkin/scenario?scenarioId=compile');
      return { status:200, body:{ identity:{ capabilityId:compilerId, definitionDigest:pin }, snapshotDigest:'x',
        observationMap:{ snapshotDigest:'x', boundaries:[{ scenarioId:'compile', variants:[
          { variantId:'COMPILED', classification:'success' }, { variantId:'DOES_NOT_COMPILE', classification:'failure' }] }] } } };
    },
    async invoke(admission, admitted) {
      assert.equal(admission.subject,compilerId);
      assert.deepEqual(admission.input,{ feature:{ text, digest:sha256(text) } });
      admitted('run-editor');
      return { runId:'run-editor', output:result, returns:[{ semanticAddress:'compile-gherkin/scenario/compile',
        outcomeContractId:resultId, outcomeVariant:result.status }] };
    }
  };
  return { io, result, log, reads, run:() => compileSavedFeature(text, io, log) };
};

test('estate-compiler: compile exact saved text, retain edited rule, binding and fixtures and reopen evidence', async () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED'], ['Commit mismatch',404,'REFUSED']);
  const before = buildKeptFiles(D,s), { reads, run, log } = compilerCase({ D,s });
  assert.match(shellHtml(D,s), /data-t="build:compile".*Compile feature/);
  assert.deepEqual(reads,[]);
  const answer = await run(), next = estateCompiled(D,s,answer);
  assert.equal(next.build.spec,answer.spec);
  assert.equal(next.build.scaffold,answer.circuit);
  assert.deepEqual(buildKeptFiles(D,next),before);
  const complete = withAttempt(D,next,{ ...log, status:'passed', stage:'outcome', outcome:'COMPILED', findings:[] });
  const kept = buildKeptFiles(D,complete), back = open(kept);
  assert.deepEqual(sourceOf(back.D,back.s),sourceOf(D,s));
  assert.equal(attemptsOf(back.s.build)[0].compiler,pin);
  assert.equal(kept[ATTEMPTS].includes('Feature:'),false);
  assert.match(shellHtml(back.D,back.s), /Run evidence · run-edit/);
  assert.notEqual(of(back.D,back.s,'read-pinned-commit').status,'passed');
  const edited = buildType(D,complete,'input:build-feature',settledTree.replace('See every file','See every source'));
  assert.equal(edited.build.scaffold,undefined);
  assert.match(shellHtml(D,edited),/Local draft/);
  assert.throws(() => estateCompiled(D,edited,answer), /different feature/);
});

// Reader run 1cf768cd returned intent after outcomes and when after expression.
// The editor used to mark its own successful run as an earlier revision on reload.
test('estate-compiler: equivalent object order keeps the saved circuit bytes and the current receipt', async () => {
  const p = open(files(conditioned.replace('  Background:', '  Use only the public GitHub API.\n\n  Background:')));
  const { D, s } = p, before = buildKeptFiles(D,s), revision = workingRevision(D,s.build);
  const { result, log, run } = compilerCase(p);
  const { intent, ...fields } = result.circuit;
  assert.ok(intent);
  result.circuit = { ...fields, intent };
  const tree = result.circuit.steps.findIndex(x => x.name === 'tree');
  const { when, ...rest } = result.circuit.steps[tree];
  assert.ok(when);
  result.circuit.steps[tree] = { ...rest, when };
  const answer = await run();
  const next = estateCompiled(D,s,answer);
  assert.equal(workingRevision(D,next.build),revision);
  assert.deepEqual(buildKeptFiles(D,next),before);
  const complete = withAttempt(D,next,{ ...log, status:'passed', stage:'outcome', outcome:'COMPILED', findings:[] });
  const back = open(buildKeptFiles(D,complete));
  assert.equal(attemptsOf(back.s.build)[0].revision,workingRevision(back.D,back.s.build));
  assert.equal(part(of(back.D,back.s,'read-pinned-commit'),'runs').items[0].status,'ready');
  const changed = structuredClone(answer);
  delete changed.circuit.steps[tree].when;
  assert.throws(() => estateCompiled(D,s,changed),/unbound scaffold/);
  const reordered = structuredClone(answer);
  reordered.circuit.steps.reverse();
  assert.throws(() => estateCompiled(D,s,reordered),/unbound scaffold/);
});

// Project Store MongoDB's run e4defb1b returned COMPILED for its saved text. The editor then refused it: the returned circuit carries no
// fixtures, and the 12 its #@case rows supply were gone from the project built on it.
test('compile-with-cases: the cases in the feature stay when the estate compiler returns its circuit', async () => {
  const cases = [['Exact public commit',200,'RETURNED'],['Commit mismatch',404,'REFUSED']].map(([label,status,outcome]) =>
    '#@case ' + JSON.stringify({ label,given,answers:answers(status),outcome,check:{ status:outcome } }));
  const p = open(files(settledTree + ['#@rule inventory = {status:if(equals(revision.httpStatus,200),"RETURNED","REFUSED")}',...cases,''].join('\n')));
  const { D } = p, s = bind(D,p.s), before = buildKeptFiles(D,s), saved = sourceOf(D,s).examples;
  assert.deepEqual(saved.map(f => [f.label,f.expect.outcome]),[['Exact public commit','RETURNED'],['Commit mismatch','REFUSED']]);
  const { run, log } = compilerCase({ D,s }), answer = await run();
  assert.equal('examples' in answer.circuit,false);
  const next = estateCompiled(D,s,answer);
  assert.equal(next.build.scaffold,answer.circuit);
  assert.deepEqual(sourceOf(D,next).examples,saved);
  assert.deepEqual(buildKeptFiles(D,next),before);
  const complete = withAttempt(D,next,{ ...log, status:'passed', stage:'outcome', outcome:'COMPILED', findings:[] });
  const back = open(buildKeptFiles(D,complete));
  assert.deepEqual(sourceOf(back.D,back.s).examples,saved);
  for (const [data,state] of [[D,complete],[back.D,back.s]]) assert.match(shellHtml(data,state),/>Compiled · /);
  const ran = buildPress(D,complete,'run-fixtures');
  assert.equal(of(D,ran,'read-pinned-commit').status,'passed');
  assert.equal(of(D,ran,'wrong-revision').status,'refusal');
  // A returned circuit that brings its own fixtures, or none in their place, never replaces the saved ones.
  for (const examples of [[],saved.slice(0,1),[{ ...saved[0],given:{ ...given,repository:'another' } },saved[1]]])
    assert.throws(() => estateCompiled(D,s,{ ...answer,circuit:{ ...answer.circuit,examples } }),/unbound scaffold/);
});

test('compiler-stopped: missing declaration is kept for every scenario without sending the source or disturbing the circuit',async () => {
  const { D,s } = open(files(reader)), { io,log,run } = compilerCase({D,s});
  io.read = async () => ({ status:404, code:'CAPABILITY_NOT_FOUND' });
  io.invoke = () => assert.fail('admitted');
  await assert.rejects(run(), /CAPABILITY_NOT_FOUND/);
  const stopped = withAttempt(D,s,{ ...log, status:'failed', findings:[{provider:compilerId,code:'CAPABILITY_NOT_FOUND'}] });
  const kept = buildKeptFiles(D,stopped), back = open(kept);
  assert.equal(attemptsOf(back.s.build)[0].admitted,false);
  for (const scenario of scenarioEvidence(back.D,back.s).scenarios)
    assert.match(part(scenario,'runs').items[0].why,/CAPABILITY_NOT_FOUND/);
  delete kept[ATTEMPTS];
  assert.deepEqual(kept,buildKeptFiles(D,s));
});

test('compiler-stopped: refusal identifies the line, mismatched revisions, missing receipts and lost operations are rejected', async () => {
  const p = open(files(reader)), before = buildKeptFiles(p.D,p.s);
  await assert.rejects(compilerCase(p,{status:'DOES_NOT_COMPILE',diagnostic:{line:9,message:'Unclosed row'}}).run(), /Line 9 · Unclosed row/);
  for (const change of [{ featureDigest:sha256('other') },{ circuitDigest:sha256('other') }])
    await assert.rejects(compilerCase(p,change).run(), /different feature or circuit digest/);
  const stale = compilerCase(p), read = stale.io.read;
  stale.io.read = async path => { const r = await read(path); if (stale.reads.length === 3) r.body.digest = 'd'.repeat(64); return r; };
  await assert.rejects(stale.run(), /compiler changed/);
  const unconfirmed = compilerCase(p), invoke = unconfirmed.io.invoke;
  unconfirmed.io.invoke = async (...args) => ({ ...await invoke(...args), returns:[] });
  await assert.rejects(unconfirmed.run(), /OUTCOME_RETURN_NOT_OBSERVED/);
  const answer = await compilerCase(p).run();
  answer.circuit.steps.pop();
  answer.circuitDigest = sha256(canonical(answer.circuit));
  assert.throws(() => estateCompiled(p.D,p.s,answer),/unbound scaffold/);
  assert.deepEqual(buildKeptFiles(p.D,p.s),before);
});
const part = (e, name) => e.parts.find(p => p.part === name);

test('worked-out-step: a row naming the transformation port compiles to a step with no provider and one open rule', () => {
  const { D, s } = open(files(reader)), src = sourceOf(D, s);
  assert.deepEqual(stepOf(src, 'inventory'), { name: 'inventory', expression: { op: 'literal', value: null } });
  assert.deepEqual(syncOf(D, s.build).drift, []);
  assert.equal(syncOf(D, s.build).compiled, true);
  // The row stays in the feature: the spec brought back in step with its SEJ still names it.
  const typed = buildType(D, s, 'input:build-feature', reader.replace('See every file', 'Read every file'));
  assert.ok(!typed.build.conflict);
  assert.ok(typed.build.spec.providers.some(p => p.step === 'inventory' && p.id === TRANSFORM));
});

test('worked-out-step: Bind asks only for the capabilities, and a saved call to the port reopens corrected', async () => {
  const asked = [];
  const { spec } = compileOf(open(files(reader)).D, reader);
  const r = await bindPorts(spec.providers, async path => { asked.push(path); return { status: 200, body: operations() }; });
  assert.deepEqual(asked, ['/workspace/circuits/http-exchange-public/operations']);
  assert.deepEqual(r.failed, []);
  assert.deepEqual(r.rest, []);
  // As the older compiler saved both owner projects: a call to the port, every field it takes left null.
  const old = { id: 'read-public-source-repository', given: compileOf(open(files(reader)).D, reader).spec.input.fields.map(({ name, type, schema }) => ({ name, type, schema })),
    steps: [...['revision', 'tree'].map(name => ({ name, provider: HTTP, expression: { op: 'object', fields: { method: { op: 'literal', value: null }, url: { op: 'literal', value: null } } } })),
      { name: 'inventory', provider: TRANSFORM, expression: { op: 'object', fields: { organization: { op: 'path', path: 'organization' }, revision: { op: 'literal', value: null }, tree: { op: 'literal', value: null } } } }],
    outcomes: ['RETURNED', 'REFUSED'].map((x, i) => ({ id: x, classification: i ? 'failure' : 'success', when: { op: 'equals', left: { op: 'path', path: 'inventory.status' }, right: { op: 'literal', value: x } } })) };
  const again = open(files(reader, { 'circuits/read-public-source-repository.sej.json': JSON.stringify(old, null, 2) }));
  const src = sourceOf(again.D, again.s);
  assert.equal(stepOf(src, 'inventory').provider, undefined);
  assert.equal(stepOf(src, 'revision').expression.fields.method.value, 'GET');
  assert.deepEqual(again.s.build.extra, []);
});

test('request-address: the method and url are written from the names the address uses, and a name nothing supplies stays open with its reason', () => {
  const { D, s } = open(files(reader)), src = sourceOf(D, s);
  assert.deepEqual(stepOf(src, 'revision').expression.fields, { method: { op: 'literal', value: 'GET' }, url: { op: 'format',
    template: 'https://api.github.com/repos/{organization}/{repository}/git/commits/{commit}',
    values: Object.fromEntries(['organization', 'repository', 'commit'].map(k => [k, { op: 'path', path: k }])) } });
  assert.equal(stepOf(src, 'tree').expression.fields.method.value, 'GET');
  assert.equal(stepOf(src, 'tree').expression.fields.url.value, null);
  const why = openOf(src, s.build.spec);
  assert.deepEqual(why.map(x => [x.step, x.field ?? null]), [['tree', 'url'], ['inventory', null]]);
  assert.match(why[0].why, /rootTreeSha/);
  const next = open(files(settledTree)), tree = stepOf(sourceOf(next.D, next.s), 'tree').expression.fields.url;
  assert.deepEqual(tree.values['revision.rootTreeSha'], { op: 'path', path: 'revision.rootTreeSha' });
  assert.ok(tree.template.endsWith('/git/trees/{revision.rootTreeSha}?recursive=1'));
});

test('request-address: an input that could change the address, or a later step, leaves the url open', () => {
  for (const [was, now, says] of [
    ['{"type":"string","pattern":"^[0-9a-f]{40}$"}', '{"type":"string"}', /commit/],
    ['{"type":"string","pattern":"^(?![.]{1,2}$)[A-Za-z0-9_.-]{1,100}$"}', '{"type":"string","pattern":"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$"}', /repository/],
    ['git/commits/{commit}', 'git/commits/{tree.sha}', /tree\.sha/],
  ]) {
    const { D, s } = open(files(reader.replace(was, now))), src = sourceOf(D, s);
    assert.equal(stepOf(src, 'revision').expression.fields.url.value, null, now);
    assert.match(openOf(src, s.build.spec)[0].why, says);
  }
});

const checkedRow = `| checked | ${TRANSFORM} | platform | commit, revision | ${TRANSFORM} | Check the commit and give its root tree SHA. |`;
const conditioned = reader.replace('Only after a matching commit, GET', 'Only when checked.status is "MATCHED", GET').replace('{rootTreeSha}', '{checked.rootTreeSha}').replace('      | tree |', `      ${checkedRow}\n      | tree |`);
const matched = { op: 'equals', left: { op: 'path', path: 'checked.status' }, right: { op: 'literal', value: 'MATCHED' } };
const check = x => ({ ...x, expression: { op: 'object', fields: { status: { op: 'if', when: { op: 'equals', left: { op: 'path', path: 'revision.httpStatus' }, right: { op: 'literal', value: 200 } },
  then: { op: 'literal', value: 'MATCHED' }, else: { op: 'literal', value: 'REFUSED' } }, rootTreeSha: { op: 'path', path: 'revision.rootTreeSha' } } } });

test('request-condition: a row that begins with Only when sends its request only on that answer', () => {
  const { D, s } = open(files(conditioned)), src = sourceOf(D, s);
  assert.deepEqual(stepOf(src, 'tree').when, matched);
  assert.ok(!('when' in stepOf(src, 'revision')));
  assert.deepEqual(openOf(src, s.build.spec).map(x => x.name), ['checked', 'inventory']);
  // With both rules written, a commit read that failed leaves the tree unread, and the fixture needs no answer for it.
  let x = type(D, type(D, bind(D, s), 'checked', check), 'inventory', rule);
  x = buildType(D, buildPress(D, x, 'fixture-for:Commit mismatch'), 'input:build-sej', JSON.stringify({ label: 'Commit mismatch', given, answers: { revision: answers(404).revision }, expect: { outcome: 'REFUSED' } }));
  x = buildPress(D, buildPress(D, x, 'keep'), 'run-fixtures');
  assert.equal(part(of(D, x, 'wrong-revision'), 'fixtures').items[0].status, 'refusal');
});

test('request-condition: a condition on a step that is not earlier is named, and a project saved without it reopens with it', () => {
  const late = open(files(conditioned.replace('Only when checked.status', 'Only when inventory.status'))), why = openOf(sourceOf(late.D, late.s), late.s.build.spec).find(x => x.step === 'tree');
  assert.equal(stepOf(sourceOf(late.D, late.s), 'tree').when, undefined);
  assert.match(why.why, /inventory/);
  assert.equal(of(late.D, late.s, 'read-pinned-commit').status, 'blocked');
  const { D, s } = open(files(conditioned)), at = 'circuits/read-public-source-repository.sej.json', kept = buildKeptFiles(D, s), saved = JSON.parse(kept[at]);
  const reopen = when => { const again = open({ ...kept, [at]: JSON.stringify({ ...saved, steps: saved.steps.map(({ when: was, ...x }) => (x.name === 'tree' && when ? { ...x, when } : x)) }) }); return stepOf(sourceOf(again.D, again.s), 'tree').when; };
  assert.deepEqual(reopen(null), matched);
  const own = { ...matched, right: { op: 'literal', value: 'CHECKED' } };
  assert.deepEqual(reopen(own), own);
});

test('write-step: a step already written is listed, and Write opens it as it stands and keeps the change', () => {
  const { D, s } = whole(), step = 'inventory', items = part(of(D, s, 'read-pinned-commit'), 'circuit').items;
  assert.deepEqual(items.slice(1).map(x => [x.name, x.status, x.write]), ['revision', 'tree', step].map(x => [x, 'ready', 'build:write:' + x]));
  assert.match(shellHtml(D, buildPress(D, s, 'scenario:read-pinned-commit')), /data-t="build:write:inventory"/);
  const again = buildPress(D, s, 'write:' + step);
  assert.deepEqual(JSON.parse(again.build.writing.text), stepOf(sourceOf(D, s), step));
  const next = type(D, s, step, x => ({ ...x, expression: { op: 'object', fields: { status: { op: 'literal', value: 'REFUSED' } } } }));
  assert.equal(stepOf(sourceOf(D, next), step).expression.fields.status.value, 'REFUSED');
});

test('write-scenario-fixture: the field comes in front of Live preview, with the last request kept behind it', () => {
  const { D, s } = whole(), sent = apply(D, apply(D, s, 'build:scenario:read-pinned-commit'), 'build:run');
  assert.equal(sent.build.preview.front, true);
  for (const press of ['build:fixture-for:Exact public commit', 'build:write:inventory']) {
    const x = apply(D, sent, press);
    assert.ok(x.build.writing, press);
    assert.equal(x.build.preview.front, false, press);
    assert.match(shellHtml(D, x), /data-writing/);
  }
});

test('write-scenario-fixture: a saved fixture that has not run offers Run fixtures in the scenario, and its result stands there after', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']), x = apply(D, s, 'build:scenario:read-pinned-commit');
  const trail = html => /<section class="sr-scen se-trail".*<\/section>/s.exec(html)[0];
  assert.match(trail(shellHtml(D, x)), /data-t="build:part:fixtures"/);
  const ran = apply(D, x, 'build:part:fixtures'), e = of(D, ran, 'read-pinned-commit');
  assert.deepEqual([e.status, e.why], ['passed', 'Its fixture holds.']);
  assert.doesNotMatch(trail(shellHtml(D, ran)), /data-t="build:part:fixtures"/);
});

test('write-step: the engineer writes a rule no contract completes, and the step keeps its name and provider', () => {
  const { D, s } = open(files(settledTree)), bound = bind(D, s);
  assert.match(shellHtml(D, apply(D, bound, 'ide:open:circuits/read-public-source-repository.sej.json')), /data-t="build:write:inventory"/);
  const done = type(D, bound, 'inventory', rule), src = sourceOf(D, done);
  assert.equal(stepOf(src, 'inventory').expression.op, 'object');
  assert.deepEqual(openOf(src, done.build.spec), []);
  const wrong = type(D, bound, 'inventory', x => ({ ...x, provider: HTTP }));
  assert.ok(wrong.build.writing.error);
  assert.equal(stepOf(sourceOf(D, wrong), 'inventory').provider, undefined);
  // Kept in the circuit file and read back from it.
  const back = open(buildKeptFiles(D, done));
  assert.deepEqual(sourceOf(back.D, back.s).steps, src.steps);
});

test('write-step: a written request that misses a field its port requires is still the step Write reopens', () => {
  const { D, s } = whole(), at = 'circuits/read-public-source-repository.sej.json';
  // The engineer's request stands as typed, so nothing in the step is left unwritten.
  const short = type(D, s, 'revision', x => ({ ...x, expression: { ...x.expression, fields: Object.fromEntries(Object.entries(x.expression.fields).filter(([f]) => f !== 'method')) } }));
  const src = sourceOf(D, short);
  assert.equal(stepOf(src, 'revision').expression.fields.method, undefined);
  assert.deepEqual(openOf(src, short.build.spec).map(x => [x.name, x.why]), [['revision.method', HTTP + ' requires it.']]);
  assert.doesNotMatch(buildKeptFiles(D, short)[at], /"value": null/);
  // Write reaches it from the circuit, and opens the step whole.
  assert.match(shellHtml(D, apply(D, short, 'ide:open:' + at)), /data-t="build:write:revision"/);
  const again = buildPress(D, short, 'write:revision');
  assert.deepEqual(JSON.parse(again.build.writing.text), stepOf(src, 'revision'));
  const full = type(D, short, 'revision', x => ({ ...x, expression: { ...x.expression, fields: { method: { op: 'literal', value: 'GET' }, ...x.expression.fields } } }));
  assert.deepEqual(openOf(sourceOf(D, full), full.build.spec), []);
  // Nothing is open now, and each step is still reopened from the circuit, once.
  const shown = shellHtml(D, apply(D, full, 'ide:open:' + at));
  for (const step of ['revision', 'tree', 'inventory'])
    assert.equal(shown.split(`data-t="build:write:${step}"`).length - 1, 1, step);
});

test('keep-provider-binding: a failed bind names each provider it could not bind and why', async () => {
  const rows = ['read-public-source-repository', 'project-store', HTTP].map((name, i) => ({ step: 's' + i, id: name, kind: 'capability' }));
  const r = await bindPorts(rows, async path => path.includes(HTTP) ? { status: 200, body: operations() }
    : path.includes('project-store') ? { status: 503, body: null, code: 'UPSTREAM_BUSY' } : { status: 404, body: null, code: 'CAPABILITY_NOT_FOUND' });
  assert.deepEqual(r.ports.map(p => p.id), [HTTP]);
  assert.deepEqual(r.missing, [{ provider: 'read-public-source-repository', code: 'CAPABILITY_NOT_FOUND' }]);
  assert.deepEqual(r.failed, [{ provider: 'project-store', code: 'UPSTREAM_BUSY' }]);
  // One the project already keeps a binding for is not dropped as undeclared: the bind stops and the binding stays.
  const again = await bindPorts(rows.slice(0, 1), async () => ({ status: 404, body: null, code: 'CAPABILITY_NOT_FOUND' }), ['read-public-source-repository']);
  assert.deepEqual([again.missing, again.failed.map(f => f.provider)], [[], ['read-public-source-repository']]);
});

test('bind-estate-ports: Bind providers stays on the toolbar until every provider is bound', () => {
  const { D, s } = open(files(reader)), offers = (/** @type {any[]} */ ports, press = true) => {
    const data = { ...D, ports };
    return /data-t="build:stage:bind"/.test(shellHtml(data, press ? buildPress(data, s, 'stage:bind') : s));
  };
  assert.deepEqual([offers([], false), offers([]), offers([declared])], [true, true, false]);
});

test('bind-estate-ports: a port binds to its listed estate revision, one the estate does not declare is named, and an unread estate binds none', async () => {
  // The estate's own declaration of the port, as staging serves it.
  const id = 'sfx-estate-data-source-port.v1', namespace = 'sidefx:platform-capabilities', digest = 'sha256:12a910e3c308d212854189b720087c0266ff75b2d7a82ce055dee1c35d935bed';
  const rows = [{ step: 'a', id: HTTP, kind: 'capability' }, { step: 'b', id, kind: 'platform' }, { step: 'c', id: 'sfx-mongodb-document-read-port.v1', kind: 'platform' },
    { step: 'd', id: TRANSFORM, kind: 'platform' }, { step: 'e', id, kind: 'platform' }];
  const catalog = { contractId: 'circuit-catalog.v1', capabilities: [{ capabilityId: id, namespaceId: namespace, definitionDigest: digest }] };
  const declaration = { contractId: 'agent-declaration.v1', kind: 'CAPABILITY', namespace, id, digest, current: true };
  const asked = [], read = (listed = catalog, declared = declaration) => async path => { asked.push(path);
    return path === '/workspace/circuits' ? listed ? { status: 200, body: listed } : { status: 503, body: null, code: 'UPSTREAM_BUSY' }
      : path === '/workspace/declarations/' + digest ? { status: 200, body: declared } : { status: 200, body: operations() }; };
  const r = await bindPorts(rows, read());
  assert.deepEqual(asked.toSorted(), ['/workspace/circuits', '/workspace/circuits/' + HTTP + '/operations', '/workspace/declarations/' + digest]);
  assert.deepEqual(r.ports.map(p => [p.id, p.definitionDigest]), [[HTTP, port.definitionDigest], [id, digest.slice(7)]]);
  assert.deepEqual([r.failed, r.missing], [[], [{ provider: 'sfx-mongodb-document-read-port.v1', code: 'CAPABILITY_NOT_FOUND' }]]);
  assert.deepEqual(r.rest, ['sfx-mongodb-document-read-port.v1']);
  assert.deepEqual(r.ports[1].declared, { id, namespace, definitionDigest: digest.slice(7), inputContract: null, resultContract: null, request: { type: 'object' }, answer: { type: 'object' } });
  // A read that fails, or a declaration that is not the one listed, is a stop and never an undeclared provider.
  assert.deepEqual((await bindPorts(rows, read(null))).failed.map(f => f.code), ['UPSTREAM_BUSY', 'UPSTREAM_BUSY']);
  assert.deepEqual((await bindPorts(rows, read(catalog, { ...declaration, digest: 'sha256:' + '0'.repeat(64) }))).failed.map(f => f.provider), [id]);
});

test('scenario-evidence: open rules and unbound providers block a scenario, each finding naming its file and reason', () => {
  const { D, s } = open(files(reader)), e = of(D, s, 'read-pinned-commit');
  assert.equal(e.status, 'blocked');
  assert.deepEqual(e.parts.map(p => p.part), ['feature', 'circuit', 'bindings', 'fixtures', 'runs']);
  assert.equal(part(e, 'feature').line, reader.split('\n').findIndex(l => l.includes('@scenario:read-pinned-commit')) + 1);
  assert.deepEqual(part(e, 'circuit').items.map(x => [x.name, x.status]), [['tree.url', 'blocked'], ['inventory', 'blocked'], ['revision', 'ready']]);
  assert.ok(part(e, 'circuit').items.every(x => x.open === 'ide:open:circuits/read-public-source-repository.sej.json' && x.why));
  assert.deepEqual(part(e, 'bindings').items.map(x => [x.name, x.status]), [[HTTP, 'blocked']]);
  assert.deepEqual(part(e, 'fixtures').items.map(x => [x.name, x.status]), [['Exact public commit', 'untested']]);
  // The request can't be sent while something is open, and Live preview says what.
  const preview = apply(D, s, 'build:run').build.preview;
  assert.match(preview.problem, /tree\.url/);
  assert.match(preview.problem, /http-exchange-public/);
});

test('scenario-evidence: a bound name match whose contract refuses what the input admits blocks the scenario with the counterexample', () => {
  const wide = settledTree.replace('{"type":"string","pattern":"^(?![.]{1,2}$)[A-Za-z0-9_.-]{1,100}$"}', '{"type":"string","pattern":"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$"}')
    .replace('| method, url | http-exchange-public | GET https://api.github.com/repos/{organization}/{repository}/git/commits/{commit} for', '| repository | http-exchange-public | Read');
  const { D, s } = open(files(wide));
  D.ports = [{ ...declared, request: { type: 'object', properties: { repository: { type: 'string', pattern: '^[A-Za-z0-9_.-]{1,100}$' } } } }];
  const bound = buildPress(D, s, 'stage:bind'), src = sourceOf(D, bound);
  const found = openOf(src, bound.build.spec).find(x => x.step === 'revision');
  assert.equal(found.field, 'repository');
  assert.match(found.why, /"-\/-"/);
});

test('scenario-evidence: only a held fixture that ends in success passes, a refusal is shown apart, and a missed one fails', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED'], ['Commit mismatch', 404, 'REFUSED']);
  assert.equal(of(D, s, 'read-pinned-commit').status, 'untested');
  const ran = buildPress(D, s, 'run-fixtures');
  assert.equal(of(D, ran, 'read-pinned-commit').status, 'passed');
  assert.equal(of(D, ran, 'wrong-revision').status, 'refusal');
  assert.equal(of(D, ran, 'unproven').status, 'untested');
  const missed = whole(['Exact public commit', 404, 'RETURNED']);
  const e = of(missed.D, buildPress(missed.D, missed.s, 'run-fixtures'), 'read-pinned-commit');
  assert.equal(e.status, 'failed');
  assert.match(e.why, /REFUSED/);
});

test('scenario-evidence: Explorer lists each scenario with its status, and selecting one runs nothing', () => {
  const { D, s } = open(files(reader)), path = 'features/read-public-source-repository.feature';
  const html = shellHtml(D, apply(D, s, 'ide:folder:' + path));
  for (const x of ['read-pinned-commit', 'wrong-revision', 'unproven']) assert.ok(html.includes(`data-t="build:scenario:${x}"`), x);
  assert.match(html, /data-status="blocked"/);
  const before = buildKeptFiles(D, s), chosen = apply(D, s, 'build:scenario:read-pinned-commit'), shown = shellHtml(D, chosen);
  assert.equal(chosen.build.scenario, 'read-pinned-commit');
  assert.equal(chosen.ide.file, path);
  assert.match(shown, /data-evidence="read-pinned-commit"/);
  assert.equal((shown.match(/aria-label="Show evidence · /g) ?? []).length, 3);
  const hidden = apply(D, chosen, 'lay:hide:scenario');
  assert.equal(drawnOf(D, hidden, 'scenario'), false);
  const again = apply(D, hidden, 'build:scenario:read-pinned-commit');
  assert.equal(drawnOf(D, again, 'scenario'), true);
  assert.match(shellHtml(D, again), /data-evidence="read-pinned-commit"/);
  assert.equal(apply(D, again, 'build:close-evidence').build.scenario, null);
  assert.match(shown, /data-t="build:fixture-for:Exact public commit"/);
  assert.match(shown, /data-t="build:write:inventory"/);
  assert.deepEqual(buildKeptFiles(D, chosen), before);
  assert.equal(chosen.build.ran, null);
});

test('write-scenario-fixture: it starts from the last request, and its result shows once the fixtures run', () => {
  const { D, s } = whole();
  D.build = { ...D.build, run: { given, answers: answers(200) } };
  const writing = buildPress(D, s, 'fixture-for:Exact public commit').build.writing;
  assert.deepEqual(JSON.parse(writing.text), { label: 'Exact public commit', given, answers: answers(200), expect: { outcome: '' } });
  const unset = buildPress(D, { ...s, build: { ...s.build, writing } }, 'keep');
  assert.ok(unset.build.writing.error);
  const { D: E, s: x } = whole(['Exact public commit', 200, 'RETURNED']), back = open(buildKeptFiles(E, x));
  assert.equal(sourceOf(back.D, back.s).examples[0].label, 'Exact public commit');
});

test('retain-attempt: a stop before admission is kept with its reason and revision, never the input, and counts for no other revision', () => {
  const { D, s } = open(files(reader)), input = JSON.stringify(given);
  const attempt = { at: '2026-12-26T18:00:00.000Z', kind: 'bind', status: 'failed', stage: 'bind', admitted: false, input: sha256(input),
    findings: [{ provider: HTTP, code: 'CAPABILITY_NOT_FOUND' }], runs: [], fixtures: [] };
  const kept = withAttempt(D, s, attempt), { changed } = buildChanges(D, kept, buildChanges(D, s, null).kept);
  assert.deepEqual(Object.keys(changed), [ATTEMPTS]);
  assert.ok(!changed[ATTEMPTS].includes(given.organization));
  // Evidence is about a revision and never part of it.
  assert.equal(workingRevision(D, kept.build), workingRevision(D, s.build));
  const back = open({ ...buildKeptFiles(D, kept) });
  assert.equal(attemptsOf(back.s.build)[0].revision, workingRevision(back.D, back.s.build));
  const runs = part(of(back.D, back.s, 'read-pinned-commit'), 'runs').items;
  assert.equal(runs[0].status, 'failed');
  assert.match(runs[0].why, /CAPABILITY_NOT_FOUND|not declared/);
  // Another revision's attempt is still shown, and never counted.
  const next = buildType(back.D, back.s, 'input:build-feature', reader.replace('See every file', 'Read every file'));
  assert.equal(part(of(back.D, next, 'read-pinned-commit'), 'runs').items[0].status, 'earlier');
  assert.match(part(of(back.D, back.s, 'read-pinned-commit'), 'bindings').items[0].why, /CAPABILITY_NOT_FOUND/);
  assert.equal(part(of(back.D, next, 'read-pinned-commit'), 'bindings').items[0].why, 'It is not bound yet.');
  // A file that isn't this contract's is neither trusted nor written over.
  const bad = open({ ...buildKeptFiles(D, s), [ATTEMPTS]: '{"attempts":"x"}' });
  assert.equal(attemptsOf(bad.s.build).length, 0);
  assert.equal(buildKeptFiles(bad.D, withAttempt(bad.D, bad.s, attempt))[ATTEMPTS], undefined);
});

test('run-preflight: Run stops before input, keeps the actual open step and missing port, and survives reopening', () => {
  const { D, s } = open(files(reader)), at = '2026-12-26T18:23:00.000Z';
  const selected = apply(D, s, 'build:scenario:read-pinned-commit');
  assert.equal(runPreflight(D, selected, at), selected);
  const run = apply(D, selected, 'build:run'), stopped = runPreflight(D, run, at);
  const back = open(buildKeptFiles(D, stopped)), [attempt] = attemptsOf(back.s.build);
  assert.equal(attempt.stage, 'preflight');
  assert.equal(attempt.input, undefined);
  assert.equal(attempt.admitted, false);
  assert.deepEqual(attempt.runs, []);
  assert.ok(attempt.findings.some(x => x.step === 'inventory'));
  assert.ok(attempt.findings.some(x => x.provider === HTTP));
  assert.equal(attempt.revision, workingRevision(back.D, back.s.build));
  assert.equal(part(of(back.D, back.s, 'wrong-revision'), 'runs').items.length, 0);
  const html = shellHtml(back.D, apply(back.D, back.s, 'build:scenario:read-pinned-commit'));
  assert.ok(html.includes('Scenario · preflight · revision ' + attempt.revision.slice(7,17)));
  assert.match(html, /Stopped before a run started/);
  assert.match(html, /data-t="build:stage:bind"/);
  const ready = whole(), preview = apply(ready.D, ready.s, 'build:run');
  assert.equal(runPreflight(ready.D, preview, at), preview);
});

test('retain-attempt: a project request is visible without changing a different scenario verdict', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']);
  const failed = { at: '2026-12-26T18:30:00.000Z', ...requestEnded({ log: {}, outcomes: [], error: 'Invalid request' }) };
  const ran = buildPress(D, s, 'run-fixtures'), project = withAttempt(D, ran, failed);
  assert.equal(part(of(D, project, 'read-pinned-commit'), 'runs').items.length, 1);
  assert.equal(of(D, project, 'read-pinned-commit').status, 'passed');
  const other = withAttempt(D, project, { ...failed, scenario: 'wrong-revision' });
  assert.equal(of(D, other, 'read-pinned-commit').status, 'passed');
  assert.equal(of(D, other, 'wrong-revision').status, 'failed');
});

test('keep-project-evidence: pending, confirmed and retryable saves are distinct in the workspace', () => {
  const { D, s } = open(files(reader));
  D.keeping = { state: 'saving', words: 'Keeping 1…' };
  assert.match(shellHtml(D, s), /role="status">Keeping 1…/);
  D.keeping = { state: 'saved', words: 'Saved' };
  assert.match(shellHtml(D, s), /role="status">Saved</);
  D.keeping = { state: 'failed', why: 'Readback failed', words: 'Retry' };
  const failed = shellHtml(D, s);
  assert.match(failed, /Readback failed/);
  assert.match(failed, /data-t="keep:again"/);
  assert.doesNotMatch(failed, /role="status">Saved</);
});

test('retain-attempt: a fixture run is kept for its revision, so a reopened project still shows what passed', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']), at = '2026-12-26T18:00:00.000Z';
  // Whatever runs them keeps the run: the scenario's Run fixtures, and the chip and a fixture on the circuit.
  for (const press of ['build:run-fixtures', 'build:part:fixtures', 'build:part:fixture:Exact public commit'])
    assert.equal(attemptsOf(fixturesRan(D, s, apply(D, s, press), at).build).length, 1, press);
  const ran = fixturesRan(D, s, apply(D, s, 'build:part:fixtures'), at);
  assert.equal(fixturesRan(D, ran, ran, '2026-12-26T18:01:00.000Z'), ran);
  assert.equal(fixturesRan(D, s, ran, '2026-12-26T18:01:00.000Z'), ran);
  const back = open(buildKeptFiles(D, ran));
  assert.equal(back.s.build.ran, null);
  assert.equal(of(back.D, back.s, 'read-pinned-commit').status, 'passed');
});

// http-exchange-public as staging runs it: run d9de085a-0d09-73b2-7f21-ecb220f12fab recorded the variant completed at cursor 22, and its
// declaration names EXCHANGED and HTTP_ERROR.
const outcomes = [{ id: 'EXCHANGED', classification: 'success', terminal: true, contract: port.resultContract }, { id: 'HTTP_ERROR', classification: 'failure', terminal: true, contract: port.resultContract }];
const operations = () => ({ contractId: 'capability-operations.v1', capabilityId: HTTP, digest: port.definitionDigest,
  scenarios: [{ id: HTTP, authority: { state: 'RESOLVED' }, inputs: [{ state: 'RESOLVED', contract: port.inputContract, schema: port.request }],
    // As staging serves it: one terminal result. The outcomes it can be are the scenario read's.
    outcomes: [{ id: HTTP + '-outcome', terminal: true, contract: port.resultContract, schema: port.answer }] }] });
const scenarioRead = (more = {}) => ({ identity: { capabilityId: HTTP, definitionDigest: port.definitionDigest }, scenarioId: HTTP, snapshotDigest: 'x',
  observationMap: { snapshotDigest: 'x', boundaries: [{ scenarioId: HTTP, variants: outcomes.map(o => ({ variantId: o.id, classification: o.classification })) }] }, ...more });
const estate = (scenario = scenarioRead()) => async path => path.includes('/scenario?') ? scenario ? { status: 200, body: scenario } : { status: 503, body: null } : { status: 200, body: operations() };
const exchanged = { disposition: 'completed', status: 'EXCHANGED', httpStatus: 200, body: '{}', rootTreeSha: 'd'.repeat(40) };
const returnOf = (answer, more = {}) => ({ cellAltitude: 'scenario', semanticAddress: HTTP + '/scenario/' + HTTP, disposition: 'completed', outcomeVariant: 'completed',
  outcomeContractId: port.resultContract, outcomeShape: { contractId: port.resultContract, payloadRef: { digest: sha256(JSON.stringify(answer)) } }, ...more });

test('provider-receipt: a generic receipt counts only with the retained response it names, and an undeclared one is a failed check', () => {
  const declaredEnds = outcomes.map(({ id, classification }) => ({ id, classification }));
  const read = (end, answer) => outcomeReceipt(end, declaredEnds, { answer, contract: port.resultContract });
  assert.deepEqual(read(returnOf(exchanged), exchanged), { outcome: 'EXCHANGED', reported: 'completed', declared: ['EXCHANGED', 'HTTP_ERROR'], classification: 'success', code: null });
  assert.equal(read(returnOf(exchanged), { ...exchanged, httpStatus: 201 }).code, 'OUTCOME_VARIANT_NOT_DECLARED');
  assert.equal(read(returnOf(exchanged)).code, 'OUTCOME_VARIANT_NOT_DECLARED');
  assert.equal(read(returnOf(exchanged, { outcomeContractId: 'other.v1' }), exchanged).code, 'OUTCOME_CONTRACT_MISMATCH');
  assert.equal(read(null, exchanged).code, 'OUTCOME_RETURN_NOT_OBSERVED');
  assert.equal(read(returnOf(exchanged, { outcomeVariant: 'EXCHANGED' })).outcome, 'EXCHANGED');
});

test('provider-receipt: a failure the provider declares is named, held to the same retained response, and never passes', () => {
  const ends = outcomes.map(({ id, classification }) => ({ id, classification })), failed = { ...exchanged, disposition: 'http-error', status: 'HTTP_ERROR', httpStatus: 404 };
  const read = (end, answer) => outcomeReceipt(end, ends, { answer, contract: port.resultContract }), end = returnOf(failed, { outcomeVariant: 'http-error', disposition: 'http-error' });
  assert.deepEqual(read(end, failed), { outcome: 'HTTP_ERROR', reported: 'http-error', declared: ['EXCHANGED', 'HTTP_ERROR'], classification: 'failure', code: null });
  for (const [e, answer] of [[end, { ...failed, httpStatus: 500 }], [end, undefined], [{ ...end, outcomeVariant: 'completed' }, failed], [{ ...end, outcomeClassification: 'success' }, failed], [returnOf({ ...failed, status: 'EXCHANGED' }, { outcomeVariant: 'http-error' }), { ...failed, status: 'EXCHANGED' }]])
    assert.equal(read(e, answer).code, 'OUTCOME_VARIANT_NOT_DECLARED');
});

test('verify-provider-stop: require the exact call, reason and a valid input, without claiming an outcome', () => {
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']), src = sourceOf(D, s);
  const fault = { step: 'tree', kind: 'receipt', receipt: returnOf(exchanged, { outcomeContractId: 'other.v1' }) };
  const expect = { stop: { step: 'tree', code: 'OUTCOME_CONTRACT_MISMATCH' } };
  const f = { label: 'Commit mismatch', given, answers: answers(200), fault, expect };
  const check = (extra = {}) => checkProviderStop(D, src, { ...f, ...extra });
  assert.deepEqual([check().holds, check().success], [true, false]);
  assert.equal(check({ answers: { tree: exchanged } }).holds, false);
  assert.equal(check({ given: {} }).holds, false);
  assert.equal(check({ fault: { ...fault, receipt: returnOf(exchanged) } }).holds, false);
  assert.equal(check({ expect: { stop: { ...expect.stop, step: 'revision' } } }).holds, false);
  assert.equal(check({ expect: { stop: { ...expect.stop, code: 'RUN_NOT_CONFIRMED' } } }).holds, false);
  const none = { fault: { step: 'revision', kind: 'no-response' }, answers: {}, expect: { stop: { step: 'revision', code: 'RUN_NOT_CONFIRMED' } } };
  assert.equal(check(none).holds, true);
  let x = buildPress(D, s, 'fixture-for:' + f.label);
  x = buildPress(D, buildType(D, x, 'input:build-sej', JSON.stringify(f)), 'keep');
  assert.equal(x.build.writing, null);
  assert.notEqual(workingRevision(D, x.build), workingRevision(D, s.build));
  const tested = fixturesRan(D, x, apply(D, x, 'build:part:fixtures'), '2026-12-26T20:16:00.000Z');
  const back = open(buildKeptFiles(D, tested));
  assert.equal(of(back.D, back.s, 'read-pinned-commit').status, 'passed');
  const evidence = of(back.D, back.s, 'wrong-revision');
  assert.equal(evidence.status, 'refusal');
  assert.match(part(evidence, 'fixtures').items[0].why, /tree · OUTCOME_CONTRACT_MISMATCH/);
  assert.deepEqual(JSON.parse(buildPress(back.D, back.s, 'fixture-for:' + f.label).build.writing.text), f);
});

test('verify-provider-stop: a missing answer or conflicting contract stops actual request processing at the first call', async () => {
  const { D, s } = whole(), { page } = apply(D, s, 'build:run').build.preview;
  for (const [reply, code] of [[{}, 'RUN_NOT_CONFIRMED'], [{ output: exchanged, returns: [returnOf(exchanged, { outcomeContractId: 'other.v1' })] }, 'OUTCOME_CONTRACT_MISMATCH']]) {
    const log = {}, calls = [];
    await assert.rejects(runRequest(page, JSON.stringify(given), { log, read: estate(), observe: async () => {},
      invoke: async (_a, e) => { calls.push(e.name); return { runId: 'one', ...reply }; } }), new RegExp(code));
    assert.deepEqual(calls, ['revision']);
    assert.equal(log.stage, 'receipt');
    assert.equal(log.runs[0].code, code);
  }
});

test('provider-receipt: the request result carries each provider run with its declared outcome or the failed check', async () => {
  const { D, s } = whole(), { page, problem } = apply(D, s, 'build:run').build.preview;
  assert.equal(problem, '');
  const send = async (returns, log = {}, read = estate()) => ({ log, r: await runRequest(page, JSON.stringify(given), { log, read, observe: async () => {},
    invoke: async (_a, _e, admitted) => { admitted?.('run-1'); return { runId: 'run-1', output: exchanged, returns }; } }) });
  const good = await send([returnOf(exchanged)]);
  assert.equal(good.r.outcome, 'RETURNED');
  assert.deepEqual(good.r.receipts.map(x => [x.step, x.provider, x.run, x.outcome, x.code]), [['revision', HTTP, 'run-1', 'EXCHANGED', null], ['tree', HTTP, 'run-1', 'EXCHANGED', null]]);
  const bare = await send([]);
  assert.ok(bare.r.receipts.every(x => x.code === 'OUTCOME_RETURN_NOT_OBSERVED'));
  assert.deepEqual(good.r.receipts[0].declared, ['EXCHANGED', 'HTTP_ERROR']);
  // The declared outcomes unread, or read of another revision: the outcome isn't established, and says so.
  for (const scenario of [null, scenarioRead({ identity: { capabilityId: HTTP, definitionDigest: 'b'.repeat(64) } })])
    assert.ok((await send([returnOf(exchanged)], {}, estate(scenario))).r.receipts.every(x => x.code === 'DECLARED_OUTCOMES_NOT_READ' && x.outcome === null));
  // A stop before admission says where it stopped.
  const log = {};
  await assert.rejects(runRequest(page, JSON.stringify(given), { log, read: async () => ({ status: 200, body: { ...operations(), digest: '0'.repeat(64) } }), observe: async () => {}, invoke: async () => assert.fail('admitted') }));
  assert.deepEqual([log.stage, log.step, log.provider, log.runs], ['declaration', 'revision', HTTP, []]);
});

test('retain-attempt: a request passes only in a success with every receipt read, a stop says how far it got, and a later bind never hides it', () => {
  const ends = [{ id: 'RETURNED', classification: 'success' }, { id: 'REFUSED', classification: 'failure' }];
  const ran = code => ({ step: 'revision', provider: HTTP, run: 'run-1', outcome: code ? null : 'EXCHANGED', reported: 'completed', declared: ['EXCHANGED', 'HTTP_ERROR'], classification: code ? null : 'success', code });
  const end = (log, more) => requestEnded({ log, outcomes: ends, ...more });
  assert.deepEqual([end({ runs: [ran(null)] }, { outcome: 'RETURNED' })].map(x => [x.status, x.stage, x.admitted, x.outcome]), [['passed', 'outcome', true, 'RETURNED']]);
  assert.deepEqual([end({ runs: [ran('OUTCOME_VARIANT_NOT_DECLARED')] }, { outcome: 'RETURNED' })].map(x => [x.status, x.stage]), [['failed', 'receipt']]);
  assert.equal(end({ runs: [ran(null)] }, { outcome: 'REFUSED' }).status, 'failed');
  const { D, s } = whole(['Exact public commit', 200, 'RETURNED']), at = '2026-12-26T18:00:00.000Z';
  const stop = end({ stage: 'declaration', step: 'revision', provider: HTTP, runs: [] }, { error: 'Check the active declaration' });
  assert.deepEqual([stop.status, stop.stage, stop.admitted, stop.findings], ['failed', 'declaration', false, [{ step: 'revision', provider: HTTP, code: 'Check the active declaration' }]]);
  let x = withAttempt(D, buildPress(D, s, 'run-fixtures'), { at, ...stop, scenario: 'read-pinned-commit' });
  const shown = () => of(D, x, 'read-pinned-commit');
  assert.equal(shown().status, 'failed');
  assert.match(shown().parts.at(-1).items[0].why, /^Stopped before a run started\./);
  assert.equal(shown().parts.at(-1).items[0].open, 'ide:open:' + ATTEMPTS);
  x = withAttempt(D, x, { at, kind: 'bind', status: 'passed', stage: 'bind', admitted: false, outcome: 'Bound', findings: [], runs: [], fixtures: [] });
  assert.equal(shown().status, 'failed');
  x = withAttempt(D, x, { at, ...end({ runs: [ran(null)] }, { outcome: 'RETURNED' }), scenario: 'read-pinned-commit' });
  assert.equal(shown().status, 'passed');
});

test('provider-receipt: Explorer reads the same outcome from the same receipt and response', () => {
  const cell = 'cell:scenario:' + HTTP, address = HTTP + '/scenario/' + HTTP;
  const variants = outcomes.map(o => ({ variantId: o.id, classification: o.classification, nodeId: 'variant:' + o.id }));
  const deck = { capabilityId: HTTP, snapshotDigest: 'x', nodes: [], edges: [], observationMap: { snapshotDigest: 'x', bindings: [{ semanticAddress: address, altitude: 'scenario', nodeId: 'event' }],
    flowPolicy: { completedDispositions: ['completed'], failureDispositions: ['failed'], admittedDispositions: ['admitted'], edgeKinds: [], providerIdentityPrefix: 'p:', boundaryPolicy: { failureClassification: 'failure', reportedVariantSuffix: '/reported-variant' } },
    boundaries: [{ scenarioId: HTTP, semanticAddress: address, eventNodeId: 'event', inputNodeId: 'input', outcomeNodeId: 'then', inputContractId: port.inputContract, outcomeContractId: port.resultContract, variants }] } };
  const run = output => ({ id: 'run-1', ambiguous: false, ended: true, output, edges: new Map(), other: [], cells: new Map([['k', returnOf(exchanged, { testimonyType: 'cell-execution-testimony.v1', cellId: cell, cellExecutionId: 'c1' })]]),
    graph: { graphId: 'graph:' + HTTP, cells: [{ cellId: cell, altitude: 'scenario', semanticAddress: address, ports: { input: { contractId: port.inputContract }, outcome: { contractId: port.resultContract, variants: ['EXCHANGED', 'HTTP_ERROR'] } } }], edges: [] },
    events: [{ at: 1, record: { observationKey: 'k', payload: returnOf(exchanged, { testimonyType: 'cell-execution-testimony.v1', cellId: cell, cellExecutionId: 'c1' }) } }] });
  const withResponse = joinFlow(deck, run(exchanged)), without = joinFlow(deck, run(undefined));
  assert.deepEqual(withResponse.boundaryFindings.filter(f => f.code.startsWith('OUTCOME')), []);
  assert.equal(withResponse.activity.get('variant:EXCHANGED').phase, 'completed');
  const [finding] = without.boundaryFindings.filter(f => f.code.startsWith('OUTCOME'));
  assert.deepEqual([finding.code, finding.reported, finding.declared], ['OUTCOME_VARIANT_NOT_DECLARED', 'completed', ['EXCHANGED', 'HTTP_ERROR']]);
});
