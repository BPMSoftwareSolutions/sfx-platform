// @ts-check
// Every line of the coding agent's page (js/page.js) is bound to a contract. frontend/data/interface/page.binding.json puts each line in one
// range and names the canonical scenarios it serves, the providers it calls and the contracts it carries. This checks each against the page,
// the features and the experience contracts: the calls are read from the code, never taken from the binding. A range bound here can still
// fail its scenario, and the tests beside each feature say whether it holds.
//   node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/page-coverage.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inlined, problems } from '../../contract-check.js';
import { WORKED_OUT } from '../../sej/js/feature.js';
import { HEADER, callsIn, contractsOf, featuresOf, headerOf, json, kept, rangesOf, read, schemaOf } from './interface-binding.mjs';

const binding = json('frontend/data/interface/page.binding.json'), page = read('../retirement/agent/js/page.js'), lines = page.replace(/\n$/, '').split('\n');
const bound = featuresOf(), units = binding.units;
/** Each registered feature by its id. @type {Map<string, any>} */
const features = new Map([...bound].map(([id, F]) => [id, F.spec]));
/** Where each range stands in the page as it is now. */
const { lost, ranges } = rangesOf(units, page);
const at = (/** @type {number} */ i) => `${ranges[i].join('-')} ${units[i].does}`;
const textOf = (/** @type {number} */ i) => lines.slice(ranges[i][0] - 1, ranges[i][1]).join('\n');
const scenarioOf = (/** @type {string} */ key) => { const [f, id] = key.split('#'); return features.get(f)?.scenarios.find((/** @type {any} */ s) => s.id === id); };

test('the binding holds its contract, and every line of the page is in exactly one of its ranges', () => {
  const { schema } = /** @type {any} */ (schemaOf('page-binding'));
  assert.deepEqual(problems(inlined(schema, []), binding), []);
  assert.deepEqual(lost, [], 'the page no longer has these lines: bind what took their place');
  let next = 1;
  for (const [i, [from, to]] of ranges.entries()) {
    assert.equal(from, next, `lines ${next} to ${from - 1} are in no range`);
    assert.ok(to >= from, at(i));
    next = to + 1;
  }
  assert.equal(next - 1, lines.length);
});

test('every range serves scenarios of features Project code registers, and every feature is served', () => {
  const served = new Set();
  for (const [i, u] of units.entries()) for (const key of u.scenarios) {
    assert.ok(scenarioOf(key), `${at(i)}: no registered scenario ${key}`);
    served.add(key.split('#')[0]);
  }
  assert.deepEqual([...features.keys()].filter((id) => !served.has(id)), [], 'no line of the page serves these');
});

test('every call a range makes is named by a scenario it serves, and answered under a consumer contract', () => {
  let calls = 0;
  for (const [i, u] of units.entries()) {
    const unknown = new Set(), found = callsIn(textOf(i), u.in, page, unknown);
    assert.deepEqual([...unknown], [], `${at(i)}: say in interface-binding.mjs who answers this`);
    assert.deepEqual(u.calls, found, `${at(i)}: the binding names other calls than the code makes`);
    const named = new Set(u.scenarios.flatMap((/** @type {string} */ key) => scenarioOf(key).providers));
    assert.deepEqual(found.filter((id) => !named.has(id)), [], `${at(i)}: no scenario it serves names this provider`);
    for (const id of found) assert.ok(u.scenarios.some((/** @type {string} */ key) => bound.get(key.split('#')[0])?.consumers.some((/** @type {any} */ c) => c.id === id)), `${at(i)}: ${id} holds no consumer contract`);
    calls += found.length;
  }
  assert.ok(calls > 80, 'the calls were read');
});

test('every range carries the contracts of its features and its providers, and each is a registered schema', () => {
  for (const [i, u] of units.entries()) {
    assert.deepEqual(u.contracts, contractsOf(u, bound), at(i));
    assert.deepEqual(u.contracts.filter((/** @type {string} */ k) => !kept.has(k)), [], at(i));
  }
});

test('every range says above its code what it is bound to, in the tags its features are written with', () => {
  /** @type {string[]} */ const off = [];
  for (const [i, u] of units.entries()) {
    const want = headerOf(u, bound), here = lines.slice(ranges[i][0] - 1, ranges[i][1]).map((l) => l.trim()), said = here.filter((l) => HEADER.test(l));
    const first = i === 0 ? here.findIndex((l) => HEADER.test(l)) : 0; // The page's own description stands above the first.
    if (said.join('\n') !== want.join('\n') || here.slice(first, first + want.length).join('\n') !== want.join('\n')) off.push(`${at(i)}: put this above it\n${want.join('\n')}`);
  }
  assert.equal(off.length, 0, `${off.length} of ${units.length} ranges don't:\n${off.slice(0, 3).join('\n\n')}`);
});

test('a range that uses the page’s client calls a provider, or is one of the helpers the others call through', () => {
  // What each is asked for is said where it is called. The holder reads a contract and the download reads the app's own library: files no provider answers.
  const helpers = ['call', 'readFrom', 'fetched', 'estateRead', 'bindRead', 'holder', 'downloadApplication'];
  const uses = /\bcall\(|\breadFrom\(|\bstarted\(|\bestateRead\(|\bfetched\(|\bbindRead\(|hostAdmissionOf\(/;
  const silent = units.flatMap((/** @type {any} */ u, /** @type {number} */ i) => {
    const code = textOf(i).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|import\b)/.test(l)).join('\n');
    return uses.test(code) && !u.calls.length && !u.in.some((/** @type {string} */ n) => helpers.includes(n)) ? [at(i)] : [];
  });
  assert.deepEqual(silent, []);
});

test('every function and value the page declares is in the range that names it', () => {
  const declared = [...page.matchAll(/^(?:export )?(?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/gm)];
  assert.ok(declared.length > 100, 'the page was read');
  const off = declared.filter((m) => {
    const line = page.slice(0, m.index).split('\n').length, i = ranges.findIndex(([from, to]) => from <= line && line <= to);
    return !units[i]?.in.includes(m[1]);
  }).map((m) => m[1]);
  assert.deepEqual(off, [], 'say what each does in a canonical feature, then bind it');
});

test('a changed page is read again: moved lines stay bound, and a lost line or a new call is named', () => {
  const moved = rangesOf(units, '// A line above the page.\n' + page.replace('\nfunction ', '\n\nfunction '));
  assert.deepEqual(moved.lost, []);
  const i = units.findIndex((/** @type {any} */ u) => u.calls.length === 1 && u.calls[0] === 'read-sej-conversion');
  const first = units[i].starts.find((/** @type {string} */ l) => l);
  assert.ok(rangesOf(units, page.replace(first, '// gone')).lost.length, 'a range whose first line is gone is lost');
  assert.deepEqual(callsIn(textOf(i) + "\nstarted(call, keptStream, hostAdmissionOf('stop-agent-turn', C.namespace, {}));", units[i].in, page), ['read-sej-conversion', 'stop-agent-turn']);
  const unknown = new Set();
  callsIn('started(call, keptStream, hostAdmissionOf(chosen, C.namespace, {}));', units[i].in, page, unknown);
  assert.equal(unknown.size, 1, 'a command whose name is computed is reported until someone says who answers it');
});

test('the line numbers are those of the page as it was read', (t) => {
  if ('sha256:' + createHash('sha256').update(page).digest('hex') !== binding.digest) return t.skip('the page changed since its lines were numbered; every check above read it as it is now');
  assert.deepEqual(units.map((/** @type {any} */ u) => u.lines), ranges);
  assert.equal(lines.length, binding.lines);
});

for (const id of ['converse-with-agent.v1', 'inspect-conversion.v1', 'work-in-project.v1']) {
  test(`${id} is whole: every scenario has its steps and its providers, and every provider and outcome is declared`, () => {
    const spec = features.get(id);
    assert.equal(spec?.id, id);
    // A step the feature's own rules work out is the circuit itself: nobody declares it, and no caption names it.
    const declared = new Set(spec.providers.filter((/** @type {any} */ p) => p.spec !== WORKED_OUT).map((/** @type {any} */ p) => p.id)), used = new Set(spec.scenarios.flatMap((/** @type {any} */ s) => s.providers));
    assert.deepEqual([...used].sort(), [...declared].sort(), 'the providers declared are the ones the scenarios name');
    assert.equal(new Set(spec.scenarios.map((/** @type {any} */ s) => s.id)).size, spec.scenarios.length, 'no scenario is named twice');
    for (const s of spec.scenarios) for (const part of ['given', 'when', 'then']) assert.ok(s[part].length, `${s.id} has no ${part}`);
    assert.ok(spec.outcomes.some((/** @type {any} */ o) => o.classification === 'success') && spec.outcomes.some((/** @type {any} */ o) => o.classification === 'failure'));
    // A scenario belongs to one feature: no other registered feature names it.
    for (const s of spec.scenarios) assert.deepEqual([...features.values()].filter((f) => f.scenarios.some((/** @type {any} */ x) => x.id === s.id)).map((f) => f.id), [id], s.id);
  });
}
