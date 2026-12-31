import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { sha256 } from '../../sej/js/declaration.js';
import { foldEdits } from '../js/ide.js';
import { projectExperience } from '../js/project-experience.js';
import { prepareTransformFeatures, readTransformFeatures } from '../js/transform-feature.js';
import { projectFiles } from '../js/project-files.js';
import { apply, initial, shellHtml, workspaceApi, openTransformFeature, editorShortcuts, drawnOf } from '../js/resolution-view.js';

const path = 'features/view-project-file.v1.feature', circuit = 'circuits/view-project-file.v1.sej.json';
const text = readFileSync(new URL('./data/interface/view-project-file.v1.feature', import.meta.url),'utf8').replaceAll('\r\n','\n');
const source = {path,text,digest:sha256(text)};
const binding = {provider:'transform-agent',candidate:sha256('candidate')};
function imported(files = {}) {
  const code = { 'src/file.js': 'export const message = 1;' };
  const D = projectExperience({id:'37a32ae2-49fb-4dd2-9929-08b315aa86cf',name:'Editor',entry:'src/file.js',code,
    from:{repo:'org/editor',commit:'a'.repeat(40),sources:[{path:'src/file.js',digest:sha256(code['src/file.js'])}]}});
  D.snapshot = {files:{...code,...files}};
  D.checkpoint = {run:'c'.repeat(36),status:'SCENARIO_EVIDENCE_REQUIRED',stages:[],coverage:{steps:6894,claimed:0}};
  return D;
}
const save = D => async edits => { D.snapshot.files = foldEdits(D.snapshot.files,edits); };

test('transform-feature-first saves and opens the readback before Build, with a live link to every scaffold operation',async () => {
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/transform-feature.js'));
  const D = imported(), before = structuredClone(D.checkpoint);
  let s = initial(D,D.start);
  const phases = [];
  await prepareTransformFeatures(D,binding,[source],{
    keep:async edits => { phases.push('keep'); await save(D)(edits); },
    open(draft) {
      s = openTransformFeature(D,s,draft);
      const files = projectFiles(D,workspaceApi(D,s));
      assert.equal(files[path].text,text);
      assert.equal(s.ide.file,path);
      assert.equal(files['project.json'],undefined);
      const html = shellHtml(D,s);
      assert.ok(drawnOf(D,s,'file:'+path));
      assert.ok(shellHtml(D,apply(D,s,'lay:peek:explorer')).includes('Transform draft'));
      assert.match(html,/Resume Transform/);
      assert.match(html,/view-project-file.v1.feature/);
      phases.push(files[circuit] ? 'scaffold' : 'feature');
    }
  });
  assert.deepEqual(phases,['keep','feature','scaffold']);
  const files = projectFiles(D,workspaceApi(D,s));
  assert.deepEqual(files[circuit].value.steps.map(step=>step.name),['open','again','ready','ports','named','active','runs','saved','run','bound','documents','compile','made','write','sends','still','goes','keep','kept','back','came','draw','ended']);
  assert.equal(files[circuit].value.steps[11].provider,'compile-gherkin');
  assert.deepEqual(files[circuit].value.outcomes.map(o=>o.id),['SHOWN','NEEDS_EDIT']);
  assert.deepEqual(D.checkpoint,before);
  assert.deepEqual(Object.keys(D.code),['src/file.js']);
  const action = editorShortcuts(D,s,path,text.indexOf('| draw ')).commands[0].action;
  assert.match(action,/operation:draw/);
  s = apply(D,s,action);
  assert.equal(s.ide.file,circuit);
  assert.match(shellHtml(D,apply(D,s,'ide:circuit')),/Unbound scaffold/);
});

test('resume-feature-first reopens after interruption without resending a request or replacing the checkpoint',async () => {
  const D = imported();
  await assert.rejects(prepareTransformFeatures(D,binding,[source],{keep:save(D),open(){throw Error('interrupted');}}),/interrupted/);
  const fresh = imported(D.snapshot.files);
  const draft = readTransformFeatures(fresh,binding);
  assert.equal(draft.files[path].text,text);
  assert.ok(draft.files[circuit]);
  assert.equal(readTransformFeatures(fresh,{...binding,candidate:sha256('different')}),null);
  await prepareTransformFeatures(fresh,binding,[source],{keep:assert.fail,open(){}});
  assert.deepEqual(fresh.checkpoint,D.checkpoint);
  const file = Object.keys(fresh.snapshot.files).find(p=>p.endsWith(path));
  fresh.snapshot.files[file] += 'changed';
  assert.throws(()=>readTransformFeatures(fresh,binding),/Changed feature/);
});

test('missing or stale evidence and failed readback cannot scaffold',async () => {
  const D = imported(), io = { keep:assert.fail, open:assert.fail };
  await assert.rejects(prepareTransformFeatures(D,binding,[],io),/required/);
  await assert.rejects(prepareTransformFeatures(D,binding,[{...source,text:'changed'}],io),/changed feature/);
  await assert.rejects(prepareTransformFeatures(D,binding,[source],{...io,keep(){}}),/readback/);
  assert.equal(readTransformFeatures(D,binding),null);
});

test('the engineer can still read refused Gherkin without fabricated design tables or credit',async () => {
  const D = imported(), text = 'Feature: Read a project file\n';
  await assert.rejects(prepareTransformFeatures(D,binding,[{path,text,digest:sha256(text)}],{keep:save(D),open(){}}),/Line 1/);
  const draft = readTransformFeatures(D,binding);
  assert.equal(draft.files[path].text,text);
  assert.equal(draft.files[circuit],undefined);
  assert.match(draft.files[path].canonical.issue,/capability/);
  assert.equal(D.checkpoint.coverage.claimed,0);
});
