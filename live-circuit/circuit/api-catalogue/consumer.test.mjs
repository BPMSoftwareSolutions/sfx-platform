// The catalogue's consumers, each held to itself and to the documents it names before anything is drawn: every consumer the registry lists
// (data/consumers/<id>.json), whichever it is. Each need has one make, and each beat a need or a fixture comes from is a beat of the
// consumer's use cases; the needs every use case relies on and the needs it shares with Maintenance resolve; every lane is a way a need is
// made. A command calls an estate capability, a catalogue command or a capability the consumer names, from one of the catalogue's templates,
// and its fixtures end at that template's variants; a foundation adds to a contract the consumer names; a store's script parses and creates
// every object it names; an authored capability comes after makes the consumer has. Every command the consumer's own place sends is one of its
// command makes. A need's status is read: where the read it stands on has not answered it is not read yet, and where it has answered it is
// what that answer says. The estate's capability IDs are retained evidence (docs/maintenance/evidence/2026-12-08/api-catalogue-engineering);
// the active catalogue is the five declarations generation 25 published (2026-12-09/api-catalogue); the inventories, the active catalogue
// and the estate's catalogue as staging answered them are retained by GET only (2026-12-10/api-catalogue-consumers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { initial, step, view } from './js/app.js';
import { routeOf } from './js/engineering-of.js';
import { statementsOf } from './js/engineering.js';
import { neededOf } from './js/model.js';
import { publicationOf, catalogueIndex, withActive } from './js/publication.js';
import { batchesOf, parseOf } from '../sql/sql-text.js';
import { caseFacts, makeFor, placeOf, reliesOf, statusOf, unreadOf, usedBy } from './js/consumer.js';
import { estateIds, evidence, liveD as live, retainedActive as published } from './retained.mjs';
import { KEEP, READ } from '../../../tools/frontend-kernel/keeping/commands.mjs';

// A direct route already owns its steps. It needs the real route and a
// receipt comparison, never a template that would dispatch to itself.
function declaredCommands(owner) {
  const made = new Set(owner.makes.filter(m => m.kind === 'command').map(m => m.id));
  for (const m of owner.makes.filter(x => x.kind === 'foundation' && x.addition.routes)) {
    assert.deepEqual(Object.keys(m.addition.routes).sort(), [...m.commands].sort());
    for (const id of m.commands) {
      const declaration = [KEEP, READ].find(c => c.id === id);
      assert.ok(declaration, id);
      assert.deepEqual(m.addition.routes[id], declaration.route);
      const pins = m.fixtures.find(f => f.observation?.command === id)?.observation;
      assert.match(pins?.inputDigest, /^sha256:[a-f0-9]{64}$/);
      assert.match(pins?.expectedDigest, /^sha256:[a-f0-9]{64}$/);
      assert(!made.has(id));
      made.add(id);
    }
  }
  return made;
}

test('the console conversion routes have exact fixtures and are unavailable on an older catalogue', () => {
  const C = A.consumers['coding-agent'], m = C.makes.find(x => x.id === 'sej-conversion-store');
  const D = live(published(), [...estateIds], {});
  const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
  assert.equal(statusOf(S, D, m), 'open');
  const html = view(S, D);
  for (const {id} of [KEEP, READ]) {
    assert(declaredCommands(C).has(id));
    assert(html.includes(id));
    assert(!html.includes('data-t="declare:' + id + '"'));
  }
});

const consumers = Object.values(A.consumers);

test('conversation and project retention open their catalogue commands without offering obsolete table scripts', () => {
  const C = A.consumers['coding-agent'];
  for (const id of ['conversation-store', 'project-store']) {
    const m = C.makes.find((/** @type {any} */ x) => x.id === id);
    assert.equal(m.kind, 'foundation');
    assert.ok(m.commands.includes('list-agent-conversations'));
    assert.ok(m.commands.includes('follow-agent-conversations'));
    assert.equal(m.lines, undefined);
  }
});
const kinds = A.kinds.areas;
/** The templates' IDs, and each one's variants. */
const templates = new Map(A.kinds.templates.map((/** @type {any} */ t) => [t.id, t]));
/** Each make of a consumer, with the consumer it is of. */
const makes = consumers.flatMap((C) => C.makes.map((/** @type {any} */ m) => ({ C, m })));
/** The beats of a consumer's use cases, as `<case>#<beat>`. @param {any} C */
const beatsOf = (C) => new Set(C.cases.flatMap((/** @type {any} */ x) => x.beats.map((/** @type {string} */ b) => `${x.id}#${b}`)));
/** Schema and name, unbracketed. @param {string} s @param {string} n */
const nameOf = (s, n) => `${s}.${n}`.replace(/[[\]]/g, '');

test('the registry lists a consumer, and each one\'s place is one of the shell\'s places', () => {
  assert(consumers.length > 0, 'no consumer is listed');
  for (const C of consumers) assert(placeOf(C), `${C.id}'s place ${C.place} is not one of the shell's places`);
});

test('every need has one make, every make meets needs the consumer has, and every lane is a way a make is made', () => {
  for (const C of consumers) {
    const needs = new Set(C.needs.map((/** @type {any} */ n) => n.id)), ids = C.makes.map((/** @type {any} */ m) => m.id);
    assert.equal(needs.size, C.needs.length, `${C.id}: a need is listed twice`);
    assert.equal(new Set(ids).size, ids.length, `${C.id}: a make is listed twice`);
    for (const n of C.needs) assert.equal(C.makes.filter((/** @type {any} */ m) => m.meets.includes(n.id)).length, 1, `${C.id}: ${n.id} has no one make`);
    for (const m of C.makes) assert.deepEqual(m.meets.filter((/** @type {string} */ id) => !needs.has(id)), [], `${C.id}: ${m.id} meets a need the consumer does not have`);
    const lanes = C.lanes.map((/** @type {any} */ l) => l.id), made = new Set(C.makes.map((/** @type {any} */ m) => m.kind));
    assert.deepEqual(lanes.filter((id) => !made.has(id)), [], `${C.id}: a lane with no make`);
    assert.deepEqual([...made].filter((k) => !lanes.includes(k)), [], `${C.id}: a make in no lane`);
  }
});

test('every beat a need, a shared need or a fixture comes from is a beat of the consumer\'s use cases, and some use case relies on every need', () => {
  for (const C of consumers) {
    const beats = beatsOf(C);
    const from = [...C.needs.flatMap((/** @type {any} */ n) => n.seen), ...Object.values(C.shared).flatMap((/** @type {any} */ s) => s.seen),
      ...C.makes.flatMap((/** @type {any} */ m) => (m.fixtures ?? []).map((/** @type {any} */ f) => f.from))];
    assert.deepEqual(from.filter((b) => !beats.has(b)), [], `${C.id}: a beat no use case has`);
    for (const n of C.needs) assert(usedBy(C, n.id).length > 0, `${C.id}: no use case relies on ${n.id}`);
    for (const x of C.cases) assert(reliesOf(C, x.id).length > 0, `${C.id}: ${x.id} relies on nothing`);
  }
});

test('the needs every use case relies on are needs; each need shared with Maintenance is one the consumer shares, and a need that shares one names it', () => {
  for (const C of consumers) {
    const byId = new Map(C.needs.map((/** @type {any} */ n) => [n.id, n]));
    assert.deepEqual(C.every.needs.filter((/** @type {string} */ id) => !byId.has(id)), [], `${C.id}: every use case relies on a need it does not have`);
    const shared = C.needs.filter((/** @type {any} */ n) => n.shared).map((/** @type {any} */ n) => n.id);
    assert.deepEqual(shared.toSorted(), Object.keys(C.shared).toSorted(), `${C.id}: the needs shared are not the needs it shares`);
    for (const id of shared) assert.deepEqual(byId.get(id).seen, C.shared[id].seen, `${C.id}: ${id} is seen at other beats than it is shared at`);
    for (const n of C.needs.filter((/** @type {any} */ x) => x.shares)) assert(byId.get(n.shares)?.shared, `${C.id}: ${n.id} shares ${n.shares}, which it does not share`);
  }
});

test('every command make is added from one of the catalogue\'s templates, to one of the consumer\'s domains, and calls what the estate, the catalogue or the consumer has', () => {
  const commands = new Set(A.commands.commands.map((/** @type {any} */ c) => c.id));
  assert(estateIds.size > 100, 'the estate\'s capability IDs are not retained');
  for (const { C, m } of makes.filter((x) => x.m.kind === 'command')) {
    const t = templates.get(m.template), at = `${C.id}: ${m.id}`;
    assert(t, `${at} is made from ${m.template}, which is not a template`);
    assert(C.domains.includes(m.domain), `${at} is added to ${m.domain}, which is not one of its domains`);
    assert(Object.hasOwn(A.kinds.domains, m.domain), `${at} is added to ${m.domain}, which is not a catalogue domain`);
    const calls = m.target ?? t.calls, own = C.capabilities.some((/** @type {any} */ c) => c.id === calls);
    assert(estateIds.has(calls) || commands.has(calls) || own, `${at} calls ${calls}, which the estate, the catalogue and the consumer do not have`);
    assert(m.fixtures.length > 0, `${at} has no fixture`);
    const variants = t.circuit.then.variants.map((/** @type {any} */ v) => v.id);
    for (const f of m.fixtures) assert(variants.includes(f.outcome), `${at}: a fixture ends at ${f.outcome}, which ${m.template} does not answer`);
  }
});

test('every capability a consumer names is one the estate does not have yet, and the catalogue counts it as needed', () => {
  const needed = neededOf(A);
  for (const C of consumers) for (const c of C.capabilities) {
    assert(!estateIds.has(c.id), `${C.id}: ${c.id} is already an estate capability`);
    assert(needed.includes(c.id), `${C.id}: ${c.id} is not counted as needed`);
  }
});

test('every foundation adds to a contract the consumer names, with fixtures from its use cases', () => {
  for (const { C, m } of makes.filter((x) => x.m.kind === 'foundation')) {
    assert(Object.hasOwn(C.contracts, m.contract), `${C.id}: ${m.id} adds to ${m.contract}, which the consumer does not name`);
    assert(m.fixtures.length > 0, `${C.id}: ${m.id} has no fixture`);
  }
});

test('every store\'s script parses batch by batch, and creates every object it names, in a database an SQL area reads', () => {
  const S = A.kinds.sql.statements;
  for (const { C, m } of makes.filter((x) => x.m.kind === 'sql')) {
    const at = `${C.id}: ${m.id}`;
    assert(Object.values(kinds).some((/** @type {any} */ a) => a?.kind === 'sql' && a.database === m.db), `${at} is run on ${m.db}, which no SQL area reads`);
    const batches = batchesOf(A, m.lines.join('\n'));
    assert(batches.length > 0, `${at} has nothing to run`);
    const created = new Set();
    for (const b of batches) {
      assert.equal(parseOf(A, b.text), null, `${at}: the batch at line ${b.line} does not parse`);
      const text = statementsOf(b.text);
      for (const re of [S.module, S.createTable]) for (const x of text.matchAll(new RegExp(re, 'gim'))) {
        const [s, n] = re === S.module ? [x[3], x[4]] : [x[1], x[2]];
        if (re !== S.module || /^CREATE/i.test(x[1])) created.add(nameOf(s, n));
      }
    }
    assert.deepEqual(m.objects.filter((/** @type {string} */ o) => !created.has(o)), [], `${at} names an object its script does not create`);
  }
});

test('every authored capability is authored by one of the consumer\'s command makes, after makes the consumer has', () => {
  for (const { C, m } of makes.filter((x) => x.m.kind === 'authored')) {
    const ids = new Set(C.makes.map((/** @type {any} */ x) => x.id));
    assert.equal(C.makes.find((/** @type {any} */ x) => x.id === m.by)?.kind, 'command', `${C.id}: ${m.id} is authored by ${m.by}, which is not a command make`);
    assert.deepEqual(m.after.filter((/** @type {string} */ id) => !ids.has(id)), [], `${C.id}: ${m.id} comes after a make it does not have`);
    assert(m.after.includes(m.by), `${C.id}: ${m.id} does not wait for ${m.by}`);
    assert(!estateIds.has(m.declaration.id), `${C.id}: ${m.declaration.id} is already an estate capability`);
  }
});

test('every command the consumer sends has an authoring template or a qualified direct route', () => {
  for (const C of consumers) {
    const owner = C.commandConsumer ? A.consumers[C.commandConsumer] : C;
    assert.equal(owner.place, C.place);
    const file = new URL(`..${placeOf(owner).replace(/^\/circuit/, '')}/data/commands.json`, import.meta.url);
    if (!existsSync(file)) continue;
    const made = declaredCommands(owner);
    const own = JSON.parse(readFileSync(file, 'utf8')).commands.map((/** @type {any} */ c) => c.id);
    assert.deepEqual(own.filter((/** @type {string} */ id) => !made.has(id)), [], `${C.id}: its place sends a command it has no make for`);
  }
});

test('a consumer sharing commands opens the owning declaration and links back to its own view', () => {
  const D = live(published(), [...estateIds], {});
  for (const C of consumers.filter((c) => c.commandConsumer)) {
    const owner = A.consumers[C.commandConsumer];
    assert.equal(placeOf(C), `${placeOf(owner)}?${C.query}`);
    for (const m of C.makes.filter((x) => x.kind === 'foundation')) {
      const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
      const html = view(S, D);
      assert.ok(html.includes(`href="${placeOf(C)}"`));
      for (const id of m.commands) {
        const button = [...html.matchAll(/<button [^>]+>/g)].find(([tag]) => tag.includes(`data-t="declare:${id}"`));
        assert.ok(button, id);
        const command = JSON.parse(button[0].match(/data-cmd="([^"]+)"/)[1].replaceAll('&quot;', '"'));
        const opened = step(S, command, D);
        if (command.open) assert.equal(command.open, id);
        else {
          assert.equal(opened.consumer, owner.id);
          assert.equal(opened.sel, 'need:' + owner.makes.find((x) => x.id === id).meets[0]);
        }
      }
    }
  }
});

// ------------------------------------------------------------------ statuses

/** What a make's status is, from what the reads answered: never from the page's own derivation. @param {any} m */
function answered(/** @type {any} */ active, /** @type {Set<string>} */ estate, /** @type {Record<string, Set<string>>} */ inventories, m) {
  if (m.kind === 'own') return 'own';
  if (m.kind === 'command') return active.manifest.capabilities.some((/** @type {any} */ c) => c.capabilityId === m.id) ? 'served' : 'open';
  if (m.kind === 'foundation') return 'open'; // This read has no activation observations.
  if (m.kind === 'sql') return m.objects.every((/** @type {string} */ o) => inventories[m.db]?.has(o)) ? 'served' : 'open';
  return estate.has(m.declaration.id) ? 'served' : 'open';
}

test('with nothing read, every need but the consumer\'s own is not read yet, says which read it waits for, and no use case can run but on its own', () => {
  const D = live(null, null, {});
  for (const C of consumers) {
    const S = initial(D, { consumer: C.id });
    for (const m of C.makes) {
      assert.equal(statusOf(S, D, m), m.kind === 'own' ? 'own' : 'unread', `${C.id}: ${m.id}`);
      if (m.kind !== 'own') assert(unreadOf(D, m)?.trim(), `${C.id}: ${m.id} does not say what it waits for`);
    }
    for (const x of C.cases) {
      const f = caseFacts(S, D, C, x.id), own = f.needs.filter((n) => makeFor(C, n.id).kind === 'own').length;
      assert.equal(f.served, own, `${C.id}: ${x.id} counts a need not read as served`);
    }
  }
});

test('The selected index answers command coverage without claiming foundation evidence or a working Resume scene', () => {
  const C = A.consumers.foundry;
  const m = id => makeFor(C, id);
  const index = catalogueIndex({ contractId:'host-catalog-list.v1', revision:'89@sha256:' + 'a'.repeat(64),
    capabilities:[m('github-public').id], operations:[] });
  const base = live(null, null, {});
  const D = { ...base, index, catalogue: withActive(base.catalogue, index) };
  const S = initial(D, { consumer:C.id });
  const open = view(step(S, { sel:'case:open' }, D), D);
  assert.ok(open.includes('href="' + placeOf(C) + '" data-t="act:visit"'));
  assert.ok(open.includes('Open SideFX Foundry'));
  assert.equal(statusOf(S, D, m('github-public')), 'served');
  assert.equal(statusOf(S, D, m('public-file-text')), 'open');
  assert.equal(statusOf(S, D, m('consumer-launch')), 'unread');
  for (const x of C.cases) assert.equal(caseFacts(S, D, C, x.id).ready, false, x.id);
  const resume = reliesOf(C, 'resume').map(n => n.id);
  for (const need of ['working-copy','run-identity','environment-file','dependency-lock','task-run','consumer-launch'])
    assert.ok(resume.includes(need), need);
});

test('on generation 25\'s catalogue and the estate\'s capability IDs, each command, foundation and authored capability stands as those reads say; a store waits for its inventory', () => {
  const active = published(), D = live(active, [...estateIds], {});
  for (const C of consumers) {
    const S = initial(D, { consumer: C.id });
    for (const m of C.makes) {
      if (m.kind === 'sql') { assert.equal(statusOf(S, D, m), 'unread', `${C.id}: ${m.id}`); continue; }
      assert.equal(statusOf(S, D, m), answered(active, estateIds, {}, m), `${C.id}: ${m.id}`);
    }
  }
});

/** The answers a person gives a made command's fixtures, one for each: here each fixture's own beat and input, as an object. @param {any} m */
const answersOf = (m) => m.fixtures.map((/** @type {any} */ f) => ({ from: f.from, input: f.input }));
/** Those answers as the make editor's form holds them, each fixture's under its place. @param {any} m */
const answerForm = (m) => Object.fromEntries(answersOf(m).map((a, i) => [`expected:${i}`, JSON.stringify(a)]));

test('commands stage with their fixtures and behavior requirements lead to declarations', () => {
  const D = live(published(), [...estateIds], {});
  for (const C of consumers) {
    let S = initial(D, { consumer: C.id });
    for (const m of C.makes.filter((/** @type {any} */ x) => x.kind === 'command' || x.kind === 'foundation')) {
      if (statusOf(S, D, m) !== 'open') continue;
      const O = step(S, { make: m.id }, D);
      if (m.kind === 'foundation') {
        assert.equal(O.sel, 'need:' + m.meets[0]);
        assert.equal(O.editor, null);
        assert.deepEqual(O.found, []);
        for (const id of m.commands) assert(declaredCommands(C.commandConsumer ? A.consumers[C.commandConsumer] : C).has(id), id);
        continue;
      }
      const T = step(step(O, { form: answerForm(m) }, D), { commit: true }, D);
      assert.equal(statusOf(T, D, m), 'staged', `${C.id}: ${m.id} is not staged`);
      assert.equal(T.changes.length, S.changes.length + 1, `${C.id}: ${m.id} is not one change`);
      S = T;
    }
  }
});

// The publisher holds every fixture to the whole answer it declares, as it holds every command's (HOST_CATALOG_FIXTURE_INVALID where one
// declares none). A consumer's fixture comes with its input and the beat it comes from; its answer is the person's word, as a fixture
// added to any command takes it.
test('on the live catalogue a command made asks for each fixture\'s expected answer, stages nothing until each is given, and is published with each fixture whole', () => {
  const D = live(published(), [...estateIds], {});
  for (const C of consumers) {
    const S = initial(D, { consumer: C.id });
    for (const m of C.makes.filter((/** @type {any} */ x) => x.kind === 'command')) {
      if (statusOf(S, D, m) !== 'open') continue;
      const O = step(S, { make: m.id }, D), html = view(O, D), form = answerForm(m);
      for (const name of Object.keys(form)) assert(html.includes(`data-form="${name}"`), `${C.id}: ${m.id} does not ask for ${name}`);
      assert.match(html, /<button[^>]*data-t="ok"[^>]*disabled/, `${C.id}: ${m.id} can be added with no expected answers`);
      assert.equal(statusOf(step(O, { commit: true }, D), D, m), 'open', `${C.id}: ${m.id} was staged with no expected answers`);
      const first = Object.keys(form)[0];
      const short = step(step(O, { form: { ...form, [first]: '' } }, D), { commit: true }, D);
      assert.equal(statusOf(short, D, m), 'open', `${C.id}: ${m.id} was staged without its ${first}`);
      const T = step(step(O, { form }, D), { commit: true }, D);
      assert.equal(statusOf(T, D, m), 'staged', `${C.id}: ${m.id} is not staged with its answers`);
      const entry = publicationOf(T, D).capabilities.find((/** @type {any} */ x) => x.document.capabilityId === m.id);
      assert.deepEqual(entry?.fixtures, m.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => ({ input: f.input, expected: answersOf(m)[i] })), `${C.id}: ${m.id} is not published with its fixtures whole`);
    }
  }
});

test('as staging answered them: the active catalogue, the inventories and the estate\'s catalogue give every need the status those answers say', () => {
  const file = evidence('2026-12-10/api-catalogue-consumers/reads.json.gz');
  const { answers } = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
  const at = (/** @type {string} */ p) => answers.find((/** @type {any} */ a) => a.path === p);
  const active = at('/host-catalog/active'), circuits = at('/circuits');
  assert.equal(active?.status, 200, 'the active catalogue was not read');
  assert.equal(circuits?.status, 200, 'the estate\'s catalogue was not read');
  const estate = (Array.isArray(circuits.body) ? circuits.body : circuits.body.capabilities ?? circuits.body.circuits).map((/** @type {any} */ c) => c.capabilityId ?? c.id);
  /** @type {Record<string, any>} */
  const byPath = {};
  /** @type {Record<string, Set<string>>} */
  const inventories = {};
  for (const id of kinds.order.filter((/** @type {string} */ k) => kinds[k].kind === 'sql')) {
    const p = routeOf(A, kinds[id].reads[0], { database: kinds[id].database }), r = at(p.replace(/^\/workspace/, ''));
    assert(r, `${p} was not read`);
    byPath[p] = { status: r.status, body: r.body };
    if (r.status === 200) inventories[kinds[id].database] = new Set(r.body.objects.map((/** @type {any} */ o) => nameOf(o.schema, o.name)));
  }
  // The publisher's receipts, as the page reads them: its retained runs, newest first, and the four newest runs' outputs.
  const runs = answers.find((/** @type {any} */ a) => a.path.startsWith('/retained-runs?'));
  assert.equal(runs?.status, 200, 'the publisher\'s runs were not read');
  const receipts = answers.filter((/** @type {any} */ a) => /^\/runs\/[^/]+\/output$/.test(a.path)).map((/** @type {any} */ a) => ({ runId: decodeURIComponent(a.path.split('/')[2]), output: a.body?.output ?? a.body }));
  assert(receipts.length > 0, 'no receipt was read');
  const D = live(active.body, estate, byPath, receipts);
  for (const C of consumers) {
    const S = initial(D, { consumer: C.id });
    for (const m of C.makes) {
      const read = m.kind !== 'sql' || inventories[m.db];
      assert.equal(statusOf(S, D, m), read ? answered(active.body, new Set(estate), inventories, m) : 'unread', `${C.id}: ${m.id}`);
    }
  }
});

test('Consumers prepares the fixed estate search as editable catalogue steps and preserves the route at publication', async () => {
  const { declaration } = await import('../../../docs/coding-agent/search-catalogue/form.mjs');
  const C = A.consumers['coding-agent'], m = makeFor(C, 'search-catalogue');
  assert.deepEqual(m.declarationForm, declaration);
  const D = live(published(), [...estateIds], {});
  const S = step(initial(D, { consumer: C.id }), { make: m.id }, D);
  assert.equal(S.form.template, 'ports');
  assert.deepEqual(JSON.parse(S.form.ports), declaration.ports);
  const T = step(step(S, { form: answerForm(m) }, D), { commit: true }, D);
  const payload = publicationOf(T, D);
  const route = payload.operations.find((/** @type {any} */ o) => o.path === '/catalogue/search');
  assert.deepEqual(route.input, { text: '$query.text', kinds: '$query.kinds', offset: '$query.offset' });
  assert.equal(route.method, 'GET');
  const command = payload.capabilities.find((/** @type {any} */ c) => c.document.capabilityId === m.id);
  assert(JSON.stringify(command.document).includes('model.estate_capability'));
  assert(!JSON.stringify(command.document).includes('search-provider-registry'));
  assert(!Object.hasOwn(payload, 'foundations'));
});
