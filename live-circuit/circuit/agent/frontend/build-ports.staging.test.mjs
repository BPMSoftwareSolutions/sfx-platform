// Read a saved API project through the signed-in client. Only the saved cases
// run, in memory. No provider admission, project write or fixture generation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionStore } from '../../../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../../../clients/api/workspace.mjs';
import { inlined, problems } from '../../contract-check.js';
import { contracts } from '../js/data.js';
import { readProjectCode } from '../js/ide.js';
import { buildOpened, projectExperience, projectFilesOf } from '../js/project-experience.js';
import { initial } from '../js/resolution-view.js';
import { assembleRequest, buildData, buildPress, buildRequest } from '../js/build.js';
import { bindingOf, PROVIDERS } from '../js/project-verbs.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';

const id = process.env.SFX_CHECK_BUILD_PORTS;
test('bind-estate-ports: the saved API circuit and its coverage hold to the assembly request', { skip:!id }, async () => {
  assert.match(id,/^[a-z0-9-]{1,80}$/i);
  const endpoint = 'https://api-staging.sidefx.io', session = sessionStore().read(endpoint);
  assert.ok(session?.token,'Sign in to staging with the installed client.');
  const response = await declaredWorkspaceResponse(new URL('/workspace/agent-projects/'+id, endpoint),'GET',path => {
    assert.ok(path.startsWith('/sfx/v1/'));
    return fetch(endpoint+path,{ method:'GET', redirect:'error', headers:{ authorization:'Bearer '+session.token } });
  },session);
  assert.equal(response.status,200);
  const { files, issues } = readProjectCode(id,await response.json(),{});
  assert.equal(issues.size,0);
  const { code, build } = projectFilesOf(Object.fromEntries(Object.entries(files)
    .filter(([path]) => !path.startsWith('scenarios/') && !path.startsWith('drawings/'))));
  assert.equal(build?.interface,'api');
  const D = projectExperience({ id, name:id, glyph:'cube', entry:null, from:null, code, build });
  const opened = buildOpened(D,initial(D,D.start),code,() => assert.fail('Missing build'));
  const binding = bindingOf({ ...D, providerText:files[PROVIDERS] },'build');
  const ready = buildPress(D,opened,'run-fixtures'), data = buildData(D,ready);
  assert.ok(data.sync.inSync && data.held > 0 && data.held === data.total);
  const payload = assembleRequest(D,ready,buildRequest(D,ready));
  assert.equal(payload.runs.length,data.total);
  const schema = contracts.get('frontend/contracts/flow/assemble-software-request.v1.schema.json');
  assert.equal(binding.inputContract,payload.contractId);
  const errors = problems(inlined(schema,contracts.values()),payload);
  assert.deepEqual(errors.map(x => x.split(':')[0]),[]);
  for (const src of payload.circuits) {
    const digest = sha256(canonical(JSON.parse(files['circuits/'+src.id+'.sej.json'])));
    const proof = payload.coverage.find(c => c.circuit === digest);
    assert.ok(proof);
    assert.deepEqual([proof.status, proof.gaps.length, proof.unbounded],['COVERED',0,[]]);
    assert.ok(proof.tried > 0);
    const seen = new Set();
    for (const f of src.examples) {
      const r = fixtureRunOf(src,f,{ kernel:D.build.kernel });
      assert.ok(r.holds && r.outcome === f.expect.outcome);
      if (src.answer) assert.deepEqual(problems(src.answer,r.result).map(x => x.split(':')[0]),[]);
      seen.add(r.outcome);
    }
    assert.deepEqual(seen,new Set(src.outcomes.map(o => o.id)));
    for (const port of src.providers) {
      const saved = JSON.parse(files['bindings/'+port.id+'.json']);
      for (const key of ['definitionDigest','namespace','inputContract','resultContract'])
        assert.equal(port[key],saved[key],key);
    }
  }
});
