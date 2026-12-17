import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
const D = bundle();
const ok = assert.ok;

test("Every file is accounted for and every writing credited", async () => {
  for (const [id, w] of Object.entries(D.writings)) {
    ok(w.holes.length === 0, `${id}: holes ${JSON.stringify(w.holes)}`);
    ok((w.forms.model ?? 0) === (w.rules < D.writings[D.roles.whole].rules ? Object.keys(D.model.holes ?? {}).length : 0), `${id}: the model read ${w.forms.model ?? 0} forms`);
    for (const [sid, src] of Object.entries(w.sources)) {
      const cr = w.credits[sid];
      for (const st of /** @type {any} */ (src).steps) ok(!!cr[`operation:${st.name}`], `${id}/${sid}: step ${st.name} is credited to nothing`);
      for (const oc of /** @type {any} */ (src).outcomes) ok(!!cr[`outcome:${oc.id}`] || oc.classification === 'success', `${id}/${sid}: outcome ${oc.id} is credited to nothing`);
    }
  }

  ok(D.measures.placed === D.measures.files, `placed ${D.measures.placed} of ${D.measures.files}`);
  ok(D.repository.areas.reduce((a, /** @type {any} */ x) => a + x.count, 0) === D.repository.files, 'every file in exactly one area');
});
