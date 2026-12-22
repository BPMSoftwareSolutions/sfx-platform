// Every contract identity Project code's experience contract names, resolved to its schema by rule (sej/js/contract-identities.js), never by
// hand or by a likeness of name or shape: the audit of 2026-12-22's first check to add (docs/frontend-kernel/experience-contract-audit-2026-12-22.md).
// Each scene's input contract is the request its feature's input fields make, and it is the request the agent's turn checks: every request
// it refuses, the turn refuses before it runs anything. Each identity a rule resolves points at a schema the contract check reads in full.
// The schemas are the ones every page registers (tools/coverage/contracts.mjs). Until every identity resolves, the last test is todo, and
// names the ones that don't.
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from '../../contract-check.js';
import { contractIdentities, requestSchemaOf } from '../../sej/js/contract-identities.js';
import { registries } from '../../../../tools/coverage/contracts.mjs';
import { turn } from '../../../../docs/coding-agent/transformation-agent/form.mjs';
import { experienceServed } from './resolution-design.mjs';

const ROOT = new URL('../../../../', import.meta.url);
/** The kept experience contract, as Project code serves it. */
const K = JSON.parse(readFileSync(new URL('data/resolution/experience-contract.json', import.meta.url), 'utf8'));
/** The experience as the agent's turn reads it: each scene's feature parsed from its Gherkin. */
const { experience: X } = experienceServed();
/** Every schema a page registers, from the repository's root. @type {{ path: string, doc: any }[]} */
const SCHEMAS = [...registries().registered.keys()].map((path) => ({ path, doc: JSON.parse(readFileSync(new URL(path, ROOT), 'utf8')) }));
const IDS = contractIdentities(K, SCHEMAS);

/** The first registered schema a test finds, or a failure naming what none has. @param {string} what @param {(s: { path: string, doc: any }) => any} has */
const first = (what, has) => { const s = SCHEMAS.find(has); assert.ok(s, `no registered schema ${what}`); return /** @type {{ path: string, doc: any }} */ (s); };
/** One identity, as a consumer that consumes only it finds it. @param {string} id @param {{ path: string, doc: any }[]} schemas */
const one = (id, schemas) => contractIdentities({ features: [], consumers: [{ consumes: [id], produces: [] }] }, schemas).get(id);
const segmentOf = (/** @type {any} */ doc) => typeof doc?.$id === 'string' && doc.$id.endsWith('.json') ? doc.$id.slice(doc.$id.lastIndexOf('/') + 1, -'.json'.length) : null;
const contractIdOf = (/** @type {any} */ s) => s?.properties?.contractId;

test('the rules resolve an identity by a scene\'s input, a constant contractId or a schema\'s $id, in that order, and nothing else', () => {
  // Every identity the experience names, once: each feature's input and outcome, each consumer's consumes and produces.
  const named = new Set([...K.features.flatMap((/** @type {any} */ f) => [f.feature.input.contract, f.feature.outcomeContract]), ...K.consumers.flatMap((/** @type {any} */ c) => [...c.consumes, ...c.produces])]);
  assert.deepEqual(new Set(IDS.keys()), named);

  // input: a scene's input contract is its feature's request; two scenes that name it with different fields leave it unresolved.
  const [a, b] = K.features, F = a.feature;
  const input = contractIdentities({ features: [a], consumers: [] }, []).get(F.input.contract);
  assert.deepEqual(input, { id: F.input.contract, rule: 'input', scenes: [a.scene], schema: requestSchemaOf(F) });
  const alike = contractIdentities({ features: [a, { scene: b.scene, feature: { ...b.feature, input: F.input } }], consumers: [] }, []).get(F.input.contract);
  assert.deepEqual(alike, { id: F.input.contract, rule: 'input', scenes: [a.scene, b.scene], schema: requestSchemaOf(F) });
  assert.notDeepEqual(requestSchemaOf(b.feature), requestSchemaOf(F));
  const apart = contractIdentities({ features: [a, { scene: b.scene, feature: { ...b.feature, input: { ...b.feature.input, contract: F.input.contract } } }], consumers: [] }, []).get(F.input.contract);
  assert.deepEqual(apart, { id: F.input.contract, rule: null, candidates: [a.scene, b.scene] });

  // contractId: a constant at the top or in one of its $defs; a pattern or an enum that admits the identity does not resolve it.
  const top = first('with a constant contractId', (s) => typeof contractIdOf(s.doc)?.const === 'string');
  const topId = contractIdOf(top.doc).const;
  assert.deepEqual(one(topId, [top]), { id: topId, rule: 'contractId', path: top.path, pointer: '#', schema: top.doc });
  const def = first('with a constant contractId in its $defs', (s) => Object.values(s.doc.$defs ?? {}).some((d) => typeof contractIdOf(d)?.const === 'string'));
  const [defName, defSchema] = /** @type {[string, any]} */ (Object.entries(def.doc.$defs).find(([, d]) => typeof contractIdOf(d)?.const === 'string'));
  assert.deepEqual(one(contractIdOf(defSchema).const, [def]), { id: contractIdOf(defSchema).const, rule: 'contractId', path: def.path, pointer: `#/$defs/${defName}`, schema: def.doc });
  assert.deepEqual(one(topId, [top, top]), { id: topId, rule: null, candidates: [`${top.path}#`, `${top.path}#`] }, 'two schemas that hold one identity leave it unresolved');
  const pattern = first('with a contractId pattern', (s) => typeof contractIdOf(s.doc)?.pattern === 'string' && !('const' in contractIdOf(s.doc)));
  const admitted = [...named].find((id) => new RegExp(contractIdOf(pattern.doc).pattern, 'u').test(id));
  assert.ok(admitted, 'the experience names an identity the pattern admits');
  assert.deepEqual(one(admitted, [pattern]), { id: admitted, rule: null, candidates: [] });
  const listed = first('with a contractId enum', (s) => Array.isArray(contractIdOf(s.doc)?.enum));
  assert.deepEqual(one(contractIdOf(listed.doc).enum[0], [listed]), { id: contractIdOf(listed.doc).enum[0], rule: null, candidates: [] });

  // $id: an identity without a version is the last segment of exactly one schema's $id; with a version, or shared, it is not resolved.
  const segments = SCHEMAS.map((s) => segmentOf(s.doc));
  const once = first('with an $id of its own', (s) => { const g = segmentOf(s.doc); return !!g && !/\.v\d+$/.test(g) && !contractIdOf(s.doc) && segments.filter((x) => x === g).length === 1; });
  const seg = /** @type {string} */ (segmentOf(once.doc));
  assert.deepEqual(one(seg, SCHEMAS), { id: seg, rule: '$id', path: once.path, pointer: '#', schema: once.doc });
  assert.deepEqual(one(`${seg}.v1`, SCHEMAS), { id: `${seg}.v1`, rule: null, candidates: [] }, 'a versioned identity is never its schema\'s name');
  const shared = first('whose $id another shares', (s) => { const g = segmentOf(s.doc); return !!g && segments.filter((x) => x === g).length > 1; });
  const sharing = SCHEMAS.filter((s) => segmentOf(s.doc) === segmentOf(shared.doc)).map((s) => `${s.path}#`);
  assert.deepEqual(one(/** @type {string} */ (segmentOf(shared.doc)), SCHEMAS), { id: segmentOf(shared.doc), rule: null, candidates: sharing });

  // In order: a scene's input before a constant contractId.
  const precedence = contractIdentities({ features: [{ scene: a.scene, feature: { ...F, input: { ...F.input, contract: topId } } }], consumers: [] }, [top]).get(topId);
  assert.equal(precedence?.rule, 'input');
});

test('every scene\'s input contract resolves by its feature\'s input fields, to the request the agent\'s turn checks', async () => {
  // A field's value as its own schema admits it: its first listed value, an object, or the words that say what it is.
  const valueOf = (/** @type {any} */ f) => Array.isArray(f.schema.enum) ? f.schema.enum[0] : f.schema.type === 'object' ? {} : f.schema.type === 'string' ? f.says : assert.fail(`${f.name}: no value its schema admits`);
  let extra = 0;
  for (const { scene, feature } of K.features) {
    const got = IDS.get(feature.input.contract);
    assert.equal(got?.rule, 'input', `${scene}'s input ${feature.input.contract} resolves by its feature's input fields`);
    assert.ok(got.scenes.includes(scene));
    // The turn reads the feature as served, parsed from its Gherkin.
    const served = X.features.find((/** @type {any} */ f) => f.scene === scene)?.feature;
    assert.deepEqual(got.schema, requestSchemaOf(served), `${scene}: the kept and the served feature make one request`);
    const fields = /** @type {any[]} */ (feature.input.fields), valid = Object.fromEntries(fields.map((f) => [f.name, valueOf(f)]));
    assert.deepEqual(problems(got.schema, valid), [], `${scene}: a request of every field holds its input contract`);
    /** @type {[string, any][]} */ const refused = [];
    for (const f of fields) {
      const { [f.name]: _, ...rest } = valid;
      refused.push([`without ${f.name}`, rest], [`${f.name} as null`, { ...valid, [f.name]: null }]);
    }
    for (const { feature: other } of K.features) for (const f of other.input.fields) if (!fields.some((x) => x.name === f.name) && !refused.some(([w]) => w === `with ${f.name}`)) { refused.push([`with ${f.name}`, { ...valid, [f.name]: valueOf(f) }]); extra += 1; }
    for (const [why, request] of refused) {
      assert.notDeepEqual(problems(got.schema, request), [], `${scene} ${why}: its input contract refuses it`);
      await assert.rejects(turn(scene, request, { D: { experience: X } }), /INVALID_TURN_REQUEST/, `${scene} ${why}: the agent's turn refuses it`);
    }
  }
  assert.ok(extra > 0, 'some scene is asked with a field of another scene\'s');
});

test('each identity a rule resolves points at a schema the contract check reads in full', () => {
  assert.ok([...IDS.values()].some((x) => x.rule));
  for (const x of IDS.values()) {
    if (!x.rule) continue;
    assert.deepEqual(unknown(x.schema), [], `${x.id} (${x.rule})`);
    if (x.rule === 'input') continue;
    assert.ok(SCHEMAS.some((s) => s.path === x.path && s.doc === x.schema), `${x.id}: ${x.path} is registered`);
    const part = x.pointer.slice(1).split('/').filter(Boolean).map((k) => k.replaceAll('~1', '/').replaceAll('~0', '~')).reduce((s, k) => s?.[k], x.schema);
    assert.equal(x.rule === 'contractId' ? contractIdOf(part)?.const : segmentOf(part), x.id, `${x.id}: ${x.path}${x.pointer}`);
  }
});

test('every contract id the experience names resolves to a schema', { todo: 'contracts no rule resolves yet: the audit of 2026-12-22 lists them, and three it counts as held name no contractId' }, () => {
  const open = [...IDS.values()].filter((x) => !x.rule).map((x) => x.rule === null && x.candidates.length ? `${x.id} (${x.candidates.join(', ')})` : x.id);
  assert.deepEqual(open, [], `unresolved: ${open.join(', ')}`);
});
