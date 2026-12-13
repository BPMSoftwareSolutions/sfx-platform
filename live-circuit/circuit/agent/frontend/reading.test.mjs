// The estate writes the SEJ. Verify the kept writing, its forms and the scene's selections independently.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kept as evidence, modules as ids, moduleOf, revisionsOf, checkedWritings, activeWritings, observedWritings, withAnswers } from '../../../../tools/frontend-kernel/compose.mjs';
import { dependency, mechanicsOf, proposal } from '../../../../tools/frontend-kernel/mapping.mjs';
import { attachment, vector } from '../../../../tools/frontend-kernel/catalogue.mjs';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';
import { contracts } from '../js/data.js';
import { liveD } from '../../api-catalogue/retained.mjs';
import { initial, step, view } from '../../api-catalogue/js/app.js';
import { savedChanges, restoreChanges, publicationOf } from '../../api-catalogue/js/publication.js';
import { fromConversation, readingOf } from '../js/frontend-reading.js';
import { addressOf } from '../js/frontend.js';
import { W as MW } from '../../workbench/js/data.js';
import { OPERATORS as CODING } from '../js/operators.js';
import { OPERATORS as MINE } from '../../kernel/js/operators.js';

const kept = evidence(), modules = ids().map(moduleOf);
const M = kept.mechanics, R = kept.reading;
/** Every mechanic and effect, by id. */
const groups = new Map([...M.mechanics, ...M.effects].map((/** @type {any} */ g) => [g.id, g]));
const writer = M.writes;
const rules = new Map(writer.rules.map((/** @type {any} */ r) => [r.id, r]));

test('the rules hold the mapping contract, with unambiguous identities and ordered revisions', () => {
  const schema = contracts.get('frontend/contracts/mechanics.schema.json');
  // The design identifies its parser by module. A published mapping identifies the authority by digest.
  const { module, ...parser } = M.parser;
  assert.ok(module);
  const shape = structuredClone(schema);
  shape.properties.parser.required = shape.properties.parser.required.filter((/** @type {string} */ key) => key !== 'authority');
  assert.deepEqual(problems(shape, { ...M, parser, $schema: shape.properties.$schema.const }), []);
  assert.equal(rules.size, writer.rules.length);
  const revisions = writer.revisions.map((/** @type {any} */ r) => r.n);
  assert.deepEqual(revisions, [...new Set(revisions)].sort((a, b) => a - b));
  for (const rule of rules.values()) for (const r of rule.revisions ?? []) assert.ok(revisions.includes(r.n));
});

test('every form a rule writes and every operator a plain kind is read as is one sej.js evaluates', () => {
  // The kernel's own operators (Maintenance's kernel, as the view's engine reads them), and the declared ones the kernel registers.
  const known = new Set([...MW.kernel.sej.operators.map((/** @type {any} */ o) => o.op), ...Object.keys(CODING), ...Object.keys(MINE)]);
  const out = [];
  for (const g of groups.values()) for (const r of g.rules) for (const op of r.sej?.op ?? []) if (!known.has(op)) out.push(`${g.id}/${r.id} writes ${op}`);
  for (const r of M.reads) for (const op of r.op) if (!known.has(op)) out.push(`${r.node[0]} is read as ${op}`);
  // A directive such as $push is resolved by the writer. Check actual operator templates at every revision.
  function check(/** @type {any} */ v) {
    if (!v || typeof v !== 'object') return;
    if (typeof v.op === 'string' && !known.has(v.op)) out.push(v.op);
    Object.values(v).forEach(check);
  }
  check(writer.rules);
  for (const revisions of Object.values(kept.written)) for (const w of revisions) check(w.sources);
  assert(M.reads.length && groups.size, 'the kept rules are read');
  assert.deepEqual(out, []);
});

for (const m of modules) {
  const scene = kept.scenes[m.scene];
  test(`${m.file}: all writing revisions match, with no holes and every detected mechanic represented`, () => {
    const revisions = revisionsOf(m.id);
    for (const w of revisions) {
      assert.deepEqual(w.holes, []);
      assert.deepEqual(Object.keys(w.trace).sort(), Object.keys(w.sources).sort());
      const forms = Object.values(w.trace).flat();
      const operators = new Set();
      function collect(/** @type {any} */ x) {
        if (!x || typeof x !== 'object') return;
        if (x.op) operators.add(x.op);
        Object.values(x).forEach(collect);
      }
      collect(w.sources);
      for (const g of M.mechanics) {
        const found = R[m.file].found.filter((/** @type {any} */ d) => d.of === g.id);
        if (!found.length) continue;
        const mapped = g.rules.filter((/** @type {any} */ r) => found.some((/** @type {any} */ d) => d.rule === r.id));
        assert.ok(forms.some((f) => f.of === g.id) || mapped.some((/** @type {any} */ r) => r.sej?.op?.some((/** @type {string} */ op) => operators.has(op))), g.id);
      }
      for (const [id, trace] of Object.entries(w.trace)) for (const f of trace) {
        const ref = `${id} ${f.at} ${f.form}`;
        if (f.by === 'model') {
          const outcome = f.at.split(':')[1];
          if (f.form === 'name') assert.equal(m.model.names[id + '#done'], outcome, ref);
          else if (f.form === 'failure') assert.ok(m.model.failures.some((/** @type {any} */ x) => x.source === id && x.id === outcome), ref);
          else assert.ok(f.form.startsWith('type:') && m.model.specs[id].input[f.form.slice(5)]?.type, ref);
          continue;
        }
        assert.ok(Number.isInteger(f.line) && f.line > 0, ref);
        if (!f.rule) { assert.equal(f.by, 'read', ref); continue; }
        const rule = rules.get(f.rule);
        if (!rule) {
          assert.equal(f.rule, 'boundary.' + w.original.kind, ref);
          assert.ok(writer.boundary[w.original.kind], ref);
        } else {
          assert.equal(f.of, rule.of, ref);
          assert.equal(f.by, rule.of === 'read' ? 'read' : 'rule', ref);
          const last = rule.revisions?.filter((/** @type {any} */ x) => x.n <= w.n).at(-1);
          assert.equal(f.n, last?.n ?? writer.revisions[0].n, ref);
        }
      }
    }
  });

  test(`${m.file}: every edit is credited from its selected parts at that writing revision`, () => {
    let n = scene.rules;
    const totals = { rule: 0, read: 0, model: 0 };
    const revisions = new Map(revisionsOf(m.id).map(r => [r.n, r]));
    for (const beat of scene.chapters.flatMap((/** @type {any} */ c) => c.beats)) {
      n = beat.mend?.n ?? n;
      const w = revisions.get(n);
      const credits = kept.authored[m.scene][beat.id] ?? [];
      assert.equal(credits.length, beat.sej?.length ?? 0, beat.id);
      for (const [i, e] of credits.entries()) {
        assert.equal(e.source, beat.sej[i].source);
        if (beat.write) assert.ok(beat.write.some((/** @type {any} */ p) => p.source === e.source));
        const relevant = w.trace[e.source].filter((/** @type {any} */ f) => e.parts.includes(f.at) && (!beat.mend || f.n === n));
        const unique = new Map(relevant.map((/** @type {any} */ f) => [canonical(f), f]));
        for (const f of unique.values()) totals[f.by]++;
        assert.deepEqual(e.forms, [...unique.values()], `${beat.id} edit ${i}`);
      }
    }
    // Credit each edit as written, including revisions. Summing the final trace
    // would count repeated forms while losing edits replaced by later rules.
    assert.deepEqual(totals, m.id === 'navigation' ? { rule: 110, read: 33, model: 14 } : { rule: 215, read: 283, model: 15 });
  });
}

test('the kept reading is whole: each file\'s counts are its detections, and the totals are the files\'', () => {
  const files = Object.values(R);
  assert.equal(files.length, kept.totals.files);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.nodes, 0), kept.totals.nodes);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.found.length, 0), kept.totals.found);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.plain, 0), kept.totals.plain);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.model.length, 0), kept.totals.model);
  for (const [file, r] of Object.entries(R)) for (const d of /** @type {any} */ (r).found) assert(groups.get(d.of)?.rules.some((/** @type {any} */ x) => x.id === d.rule), `${file}: ${d.of}/${d.rule} is no rule the kept rules hold`);
});

const consumer = JSON.parse(readFileSync(new URL('../../api-catalogue/data/consumers/frontend-kernel.json', import.meta.url), 'utf8'));
const foundation = consumer.makes.find((/** @type {any} */ m) => m.kind === 'foundation');
const hash = (/** @type {any} */ v) => sha256(canonical(v));
test('Consumers requires the exact reading and every writing, including repeat revisions and credits', () => {
  assert.equal(foundation.addition.rules, hash(writer));
  assert.deepEqual(foundation.addition.revisions, writer.revisions);
  const cases = [];
  for (const [file, r] of Object.entries(R)) {
    const input = { file, digest: r.digest };
    cases.push(input);
    const m = modules.find((x) => x.file === file);
    if (m) for (const w of kept.written[m.id]) cases.push({ ...input, revision: w.n });
  }
  assert.deepEqual(foundation.fixtures.map((/** @type {any} */ f) => f.input), cases);
  const inputs = new Set();
  for (const f of foundation.fixtures) {
    const { expected } = vector(f.input.file, f.input.revision);
    assert.equal(f.observation.command, foundation.commands[0]);
    assert.equal(f.observation.expectedDigest, hash(expected), f.from);
    assert.equal(f.outcome, expected.status);
    assert.match(f.observation.inputDigest, /^sha256:[a-f0-9]{64}$/);
    inputs.add(f.observation.inputDigest);
  }
  assert.equal(inputs.size, cases.length);
  assert.equal(new Set(foundation.fixtures.map((/** @type {any} */ f) => f.label)).size, cases.length);
});

const base = JSON.parse(readFileSync(new URL('../../../../docs/frontend-kernel/design/node-syntax-mappings.v1.r2.json', import.meta.url), 'utf8'));
const candidate = proposal(M, base);
test('the mapping follows the selected Node revision and preserves every existing mapping', () => {
  const { frontend, frontendQuestions, frontendParser, ...keptNode } = candidate.definition.semantics;
  assert.deepEqual(frontendQuestions, contracts.get('frontend/contracts/frontend-turn.schema.json'));
  assert.equal(frontendParser.canonical, hash(dependency));
  assert.equal(frontendParser.dependencyId, dependency.address.id);
  assert.deepEqual(dependency.semantics.operations[0].programs.node[0].arguments[1].value, M.parser.options);
  assert.deepEqual(keptNode, base.declaration.semantics);
  assert.equal(candidate.follows, base.digest);
  assert.equal(hash(candidate.definition), foundation.addition.canonical);
  assert.equal(Object.hasOwn(frontend.parser, 'module'), false);
  assert.deepEqual(frontend.writes, writer);
  assert.deepEqual(frontend.reads, M.reads);
  assert.deepEqual(frontend.mechanics, M.mechanics);
  assert.deepEqual(frontend.effects, M.effects);
  assert.throws(() => proposal(M, { ...base, current: false }), /superseded/);
  assert.throws(() => proposal(M, { ...base, digest: base.follows }), /basis/);
  assert.throws(() => mechanicsOf(base, M), /forward/);
  assert.throws(() => attachment(modules[0].file, Buffer.from('')), /Wrong original/);
});

test('only the selected forward declaration can supply mechanics, and only observed writings feed the importer', () => {
  // Exercise the join in isolation. This supplies no activation and cannot advance a source.
  const next = { ...base, revision: 3, revisions: 3, follows: base.digest,
    digest: hash(candidate.definition), declaration: candidate.definition };
  const mapping = mechanicsOf(next, M);
  assert.deepEqual(mapping.parser.authority, { id: next.id, revision: next.revision, digest: next.digest });
  for (const patch of [{ current: false }, { revision: 4 }, { follows: base.follows },
    { digest: base.digest }, { declaration: base.declaration }]) assert.throws(() => mechanicsOf({ ...next, ...patch }, M));
  const records = foundation.fixtures.map((/** @type {any} */ f) => {
    const { frontend, expected } = vector(f.input.file, f.input.revision);
    return { command: f.observation.command, input: { frontend }, outcome: expected };
  });
  const results = observedWritings(records, mapping);
  for (const m of modules) {
    const rows = revisionsOf(m.id);
    assert.deepEqual([...results[m.id].keys()], kept.written[m.id].map(w => w.n));
    for (const [i, r] of withAnswers(rows, results[m.id]).entries()) {
      assert.equal(r.app, results[m.id].get(r.n).app);
      assert.equal(r.trace, results[m.id].get(r.n).trace);
      assert.deepEqual(r.sources, rows[i].sources);
    }
  }
  const i = records.findIndex((/** @type {any} */ row) => row.outcome.written);
  const change = (/** @type {any} */ patch) => observedWritings(records.map((/** @type {any} */ row, /** @type {number} */ j) =>
    i === j ? { ...row, outcome: { ...row.outcome, ...patch } } : row), mapping);
  assert.throws(() => change({ status: 'REFUSED' }), /Reading/);
  assert.throws(() => change({ authority: { ...records[i].outcome.authority, revision: 2 } }), /authority/);
  assert.throws(() => change({ written: { n: 2 } }), /revision/);
  assert.throws(() => change({ written: { n: 3, sources: {} } }), /Default/);
});

test('the file page reads a mapping once and only accepts results pinned to the run, file and served executable', async () => {
  const next = { ...base, revision: 3, revisions: 3, follows: base.digest, digest: hash(candidate.definition), declaration: candidate.definition };
  const { id, revision, digest } = next;
  const line = { kind: 'reading', object: { kind: 'authority', id, revision, digest }, run: 'reading-1' };
  const conversation = { turns: [{ lines: [line, line, { ...line, kind: 'forms', run: 'ignored' }] }] };
  const m = modules.find(row => row.id === 'playback-clock');
  const source = readFileSync(new URL('../../' + m.copy, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const manifest = JSON.parse(readFileSync(new URL('../../kernel/manifest.json', import.meta.url), 'utf8'));
  const { expected } = vector(m.file, undefined);
  const record = { runId: line.run, status: 'READ', output: { ...expected, source } };
  const reads = [];
  const result = await fromConversation(conversation, foundation, manifest, contracts, async (as, key) => {
    reads.push([as, key]);
    return as === 'declaration' ? next : record;
  });
  assert.deepEqual(reads, [['declaration', digest], ['run', line.run]]);
  assert.equal(result.mechanics.parser.authority.digest, digest);
  assert.equal(result.readings[m.file].found.length, 82);
  assert.equal(result.code[m.file], source);
  assert.deepEqual(result.traces[m.file], expected.written.trace);
  assert.deepEqual(result.writings[m.file], { run: line.run, written: expected.written });
  assert.equal(addressOf({ screen: 'files', conversation: 'c-1' }), '/circuit/agent?frontend=files&conversation=c-1');
  assert.deepEqual(await fromConversation(conversation, foundation, manifest, contracts, async () => base), { readFailed: true });
  assert.deepEqual(await fromConversation({ turns: [] }, foundation, manifest, contracts, async () => assert.fail()), {});
  for (const patch of [{ runId: 'different' }, { status: 'REFUSED' }, { output: { ...expected, source: source + ' ' } },
    { output: { ...expected, source, written: null } }, { output: { ...expected, source, authority: null } }])
    assert.equal(readingOf({ ...record, ...patch }, line.run, foundation, manifest), null);
  assert.equal(readingOf(record, line.run, foundation, { sources: [] }), null);
});

test('Consumer stages attachments as one local draft with no partial import, duplicates or activation', () => {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL(
    '../../../../docs/maintenance/evidence/2026-12-10/api-catalogue-fixtures/active-39.json.gz', import.meta.url))).toString());
  const data = liveD(raw, []);
  // Exercise both files in an ordinary checkout, including a shallow one.
  const byFile = new Map(modules.map(m => [m.file, m]));
  const fixtures = foundation.fixtures.filter(f => byFile.has(f.input.file));
  const rows = fixtures.map(f => {
    const { file, revision } = f.input, m = byFile.get(file);
    const bytes = Buffer.from(readFileSync(new URL('../../' + m.copy, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));
    const { frontend, expected } = vector(file, revision);
    const input = { file: attachment(file, bytes), frontend };
    assert.equal(hash(input), f.observation.inputDigest);
    return { input, expected };
  });
  const D = { ...data, consumers: { ...data.consumers, [consumer.id]: { ...consumer, makes: [{ ...foundation, fixtures }] } } };
  const S = initial(D, { consumer: consumer.id, sel: 'need:' + foundation.id });
  const batch = { fixtureList: foundation.id, rows };
  const html = view(S, D);
  assert.ok(html.includes('data-fixture-list'));
  for (const f of fixtures) assert.ok(html.includes(f.label));
  const wrong = structuredClone(rows);
  wrong.at(-1).expected.status = 'REFUSED';
  for (const invalid of [wrong, rows.slice(1), [...rows].reverse(), [...rows, rows[0]], null]) {
    const result = step(S, { ...batch, rows: invalid }, D);
    assert.equal(result.changes.length, 0);
    assert.equal(result.E, S.E);
  }
  assert.equal(step({ ...S, basis: 'stale' }, batch, D).changes.length, 0);
  const draft = step(S, batch, D);
  assert.equal(draft.changes.length, 1);
  assert.equal(draft.basis, data.active.catalogDigest);
  assert.equal(draft.pointer, S.pointer);
  assert.equal(step(draft, batch, D).toast, D.surface.consumer.editor.foundation.present);
  const saved = JSON.stringify(savedChanges(draft));
  assert.equal(JSON.parse(saved).changes[0].after, undefined);
  const restored = restoreChanges(S, JSON.parse(saved));
  assert.deepEqual(restored.changes, draft.changes);
  const command = foundation.commands[0];
  const changed = publicationOf(restored, D).capabilities.find(x => x.document.capabilityId === command);
  const original = data.active.originals.get(command);
  assert.deepEqual(changed.document, original.document);
  assert.deepEqual(changed.fixtures, [...original.fixtures, ...rows]);
});

const active = process.env.SFX_FRONTEND_READING;
test('the active declaration and read-code-into-circuit answers match the kept evidence', {
  skip: active ? false : 'Supply retained results of the active authority via SFX_FRONTEND_READING',
}, () => {
  const answer = JSON.parse(readFileSync(/** @type {string} */ (active), 'utf8'));
  const actual = activeWritings(answer);
  for (const m of modules) assert.deepEqual([...actual[m.id].keys()].sort(), kept.written[m.id].map((w) => w.n).sort());
});

test('the importer requires every reading, revision, boundary, trace and executable digest', () => {
  const [m] = modules;
  const rows = checkedWritings(kept);
  assert.equal(rows[m.id].size, kept.written[m.id].length);
  assert.throws(() => activeWritings(kept), /HOST_CATALOG_INCOMPLETE/);
  const record = (/** @type {string} */ name) => JSON.parse(gunzipSync(readFileSync(new URL(
    `../../../../docs/maintenance/evidence/2026-12-10/api-catalogue-fixtures/${name}.json.gz`, import.meta.url))).toString());
  assert.throws(() => activeWritings({ ...kept, active: record('active-39'), receipts: [record('round-3-receipt')] }), /Activation/);
  assert.throws(() => checkedWritings({ ...kept, reading: {} }), /Reading/);
  const revisions = kept.written[m.id], [first, ...rest] = revisions;
  const check = (/** @type {any[]} */ rs) => checkedWritings({ ...kept, written: { ...kept.written, [m.id]: rs } });
  assert.throws(() => check(rest), /writings/);
  assert.throws(() => check([rest[0], ...rest]), /writing/);
  for (const key of ['app', 'original', 'trace', 'holes', 'sources']) {
    assert.throws(() => check([{ ...first, [key]: {} }, ...rest]), /revision|writing/);
  }
});
