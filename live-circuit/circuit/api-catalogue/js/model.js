// @ts-check
/**
 * The API capability catalogue as the screens maintain it: its commands (each a record of the catalogue and the circuit its document holds),
 * the changes staged to them, every generation of the catalogue and the pointer that names the active one, and the publisher's lifecycle as
 * publish-host-capabilities.feature declares it: a publication stores immutable documents under their digests and grants nothing; an
 * activation verifies the candidate whole (every command compiles, every fixture runs under it and ends as it expects, nothing it names is
 * refused) and moves the pointer only from the catalogue it was published after; a rollback moves the pointer back to an earlier catalogue
 * by its digest; a command is retired by activating a catalogue without it; each answers a receipt. Edits, staging and runs are the circuit
 * maintenance design's own (its js/model.js), so a change here is the same datum as a change there. Pure; nothing here names a command.
 */
import { apply, clone, estateOf, fillAll, runOf, settle, stage } from '../../workbench/js/model.js';
import { sha256 } from './sha256.js';
import { documentOf as declarationOf, domainOf, invokedOf, storedText } from './declaration.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { commandRun, declOf, declsOf, digestOf, fixtureRun } from './declare.js';
import { fill, get, live } from '../../sej/js/model.js';

/** A digest's first eight hex characters, as the record names a catalogue. @param {string | null | undefined} d */
export const short = (d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 8);
/** A generation's ID: its number and its digest's start. @param {number} n @param {string} d */
export const genId = (n, d) => `${n}@${short(d)}`;
/** A route as one key: its method and its path. @param {any} r */
export const routeKey = (r) => (r ? `${r.method} ${r.path}` : null);
/**
 * An operation's four characteristics (kinds.json `operations`, the product contract of 2026-12-18): a route's by its method, and a
 * capability with no route of its own invoked through the admission route as a run. A route that answers as a stream says so on its record.
 * @param {any} D @param {any} route
 */
export function operationOf(D, route) {
  const O = D.kinds.operations, o = O.kinds[route ? O.byMethod[route.method] : O.none];
  return route?.result ? { ...o, result: route.result } : o;
}
/** The characteristics in words: intent · mode · history · result. @param {any} D @param {any} route */
export const operationWord = (D, route) => fill(D.surface.catalogue.operation, operationOf(D, route));

// ------------------------------------------------------------------ the catalogue as staged

/** The state the screens start from: the catalogue as read, its active generation named by the pointer, nothing staged. @param {any} D */
export function catalogueOf(D) {
  const E = { ...estateOf(D), roles: [] };
  return { E, ...generationsOf(D), snaps: {}, receipts: [] };
}

/** History can grow without cloning the active graphs, fixture answers and draft again. @param {any} D */
export function generationsOf(D) {
  // On the live catalogue a capability is declared once the estate's catalogue lists it; the scene replays start with none declared.
  const listed = D.liveCatalogue ? declsOf(D).map((d) => d.id).filter((id) => (D.estate ?? []).includes(id)) : [];
  const gens = D.catalogue.generations.map((/** @type {any} */ g) => ({ ...g, foundations: [], declared: g.state === 'active' ? listed : [], mine: false, served: true, refused: null }));
  const active = gens.find((/** @type {any} */ g) => g.state === 'active');
  return { gens, pointer: active?.id ?? null };
}

/** The commands the catalogue holds as staged (a retired one stays drawn until it is published). @param {any} E */
export const commandsOf = (E) => E.commands;
/** A command as staged. @param {any} E @param {string | null} id */
export const commandOf = (E, id) => E.commands.find((/** @type {any} */ c) => c.id === id) ?? null;
/** A generation. @param {any} S @param {string | null} id */
export const genOf = (S, id) => S.gens.find((/** @type {any} */ g) => g.id === id) ?? null;
/** The generation the pointer names. @param {any} S */
export const activeOf = (S) => genOf(S, S.pointer);
/**
 * A command of data/commands.json as the screens draw it: its status (served where the active catalogue names it, developed and activated here,
 * or where its read answered here; else the table's), whose it is, what it does, what serves part of it today, and its glyph and picture. One
 * the table does not name is drawn as not published yet.
 * @param {any} S @param {any} D @param {string} id
 */
export function capOf(S, D, id) {
  const C = D.commands.commands.find((/** @type {any} */ c) => c.id === id);
  if (!C) return { id, status: 'need', where: 'catalogue', does: '', today: '', glyph: null, art: null };
  const served = !!D.engineering?.served?.includes(id) || !!activeOf(S)?.commands?.includes(id);
  return { ...C, status: served ? 'exists' : C.status, where: C.owner, today: (C.today ?? []).map((/** @type {any} */ t) => `${t.id}: ${t.what}`).join('\n') };
}

/** Where a generation stands now: active where the pointer names it, refused where its activation was, a candidate until it is first served, else as the record left it. @param {any} S @param {any} g */
export function stateOf(S, g) {
  if (g.id === S.pointer) return 'active';
  if (g.refused) return 'refused';
  if (g.mine) return g.served ? 'past' : 'candidate';
  return g.state === 'active' ? 'past' : g.state;
}

/** Use the same eligibility check when drawing the button and handling its click.
 * @param {any} S @param {any} D @param {any} g @param {string} action */
export function moveBlock(S, D, g, action) {
  const P = D.surface.catalogue.page, active = activeOf(S);
  if (S.publishing) return P.busy;
  if (D.readingActive || D.readingLatest) return P.reading;
  // A run with no receipt withholds nothing (CAT-STATE): the conditional pointer write keeps a move safe.
  if (!g || !active || !active.digest) return P.unknownPointer;
  const state = stateOf(S, g);
  if (state === 'active' || state === 'withdrawn') return P.unavailableMove;
  const candidate = state === 'candidate' || state === 'refused';
  const expected = candidate ? 'activate' : g.generation < active.generation ? 'rollback' : 'forward';
  if (action !== expected) return P.unavailableMove;
  if (action !== 'rollback' && g.follows !== active.digest) return fillAll(P.wrongParent, { active: active.id });
  return null;
}

// ------------------------------------------------------------------ the checks

/** The commands the backend must add, as data/commands.json lists them (each whose status is not exists), and the estate capabilities each
 * consumer's commands call that it says the backend must add (data/consumers, capabilities). @param {any} A */
export const neededOf = (A) => [...new Set([...A.commands.commands.filter((/** @type {any} */ c) => c.status !== 'exists').map((/** @type {any} */ c) => c.id), ...Object.values(A.consumers ?? {}).flatMap((/** @type {any} */ C) => C.capabilities.map((/** @type {any} */ x) => x.id))])];

/** The lists a command is checked against (checks.json `lists`), each null where it is not read. @param {any} E @param {any} D @returns {Record<string, string[] | null>} */
export function listsOf(E, D) {
  // A list no published read carries is null: a test on it holds no finding (hits).
  const C = D.catalogue, boot = C.bootstrap;
  // The commands the backend must add (data/commands.json, each not served today), less any the estate already declares.
  const needed = (D.needed ?? []).filter((/** @type {string} */ id) => !D.estate.includes(id) && !(E.declared ?? []).includes(id));
  const known = boot ? new Set([...D.estate, ...needed, ...(E.declared ?? []), ...boot.map((/** @type {any} */ b) => b.id), ...E.commands.filter(live).map((/** @type {any} */ c) => c.id), ...C.commands.flatMap((/** @type {any} */ c) => c.calls)]) : null;
  return {
    bootstrap: boot ? boot.map((/** @type {any} */ b) => b.id) : null,
    // The bootstrap's routes are a list only where every one was read (a capability read by its ID alone has them unread).
    routes: boot && boot.every((/** @type {any} */ b) => Array.isArray(b.routes)) ? boot.flatMap((/** @type {any} */ b) => b.routes.map(routeKey)) : null,
    installed: C.installed ?? null,
    known: known ? [...known] : null,
    governed: C.governed?.capabilities ?? null,
    needed,
  };
}

/** What every command has to be checked by: its record, its route as one key, the platforms its circuit's slots run on. @param {any} E @param {any} cmd */
export function factsOf(E, cmd) {
  const c = E.circuits[cmd.id];
  return { ...cmd, routeKey: routeKey(cmd.route), platforms: (c?.slots ?? []).filter(live).map((/** @type {any} */ s) => s.platform) };
}

/** Does a rule's test hold for a command's facts? @param {any} t @param {any} item @param {Record<string, string[] | null>} L @returns {boolean} */
function holds(t, item, L) {
  if (t.all) return t.all.every((/** @type {any} */ x) => holds(x, item, L));
  if (t.any) return t.any.some((/** @type {any} */ x) => holds(x, item, L));
  if (t.not) return !holds(t.not, item, L);
  if (t.is) return get(item, t.is.field) === t.is.value;
  if (t.empty) { const v = get(item, t.empty); return v == null || v === '' || (Array.isArray(v) && v.length === 0); }
  if (t.in) return hits(t, item, L).length > 0;
  if (t.out) return hits(t, item, L).length > 0;
  throw new Error(`no test ${Object.keys(t)}`);
}

/** The values a test names: those of its field in its list (in), or not in it (out), through every test it holds; none where the list is not read. @param {any} t @param {any} item @param {Record<string, string[] | null>} L @returns {string[]} */
function hits(t, item, L) {
  if (t.all || t.any) return (t.all ?? t.any).filter((/** @type {any} */ x) => holds(x, item, L)).flatMap((/** @type {any} */ x) => hits(x, item, L));
  const q = t.in ?? t.out;
  if (!q) return [];
  const of = L[q.of];
  if (of == null) return [];
  return [].concat(get(item, q.field) ?? []).filter((x) => x != null && (t.in ? of.includes(x) : !of.includes(x)));
}

/** Every finding on one command, each with the values it names. @param {any} E @param {any} cmd @param {any} D @param {Record<string, string[] | null>} [L] */
export function findingsOfCommand(E, cmd, D, L = listsOf(E, D)) {
  if (cmd.listed) return []; // The index has no fixture or circuit evidence.
  const item = factsOf(E, cmd);
  return D.checks.rules.filter((/** @type {any} */ r) => holds(r.test, item, L)).map((/** @type {any} */ r) => ({ rule: r, key: cmd.id, t: `command:${cmd.id}`, what: [...new Set(hits(r.test, item, L))] }));
}

/** Every finding on the catalogue as staged, the most severe first. @param {any} E @param {any} D */
export function findingsOf(E, D) {
  const L = listsOf(E, D), order = Object.keys(D.checks.severity);
  return E.commands.filter(live).flatMap((/** @type {any} */ c) => findingsOfCommand(E, c, D, L)).sort((a, b) => order.indexOf(a.rule.severity) - order.indexOf(b.rule.severity));
}

/** A command's worst finding's severity, or null. @param {any[]} found @param {string} id @param {any} D */
export function worstOf(found, id, D) {
  const order = Object.keys(D.checks.severity);
  return found.filter((f) => f.key === id).map((f) => f.rule.severity).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? null;
}

// ------------------------------------------------------------------ edits

/** Apply edits (the circuit maintenance design's own) and stage what they change: a command's by the catalogue's kinds, a part of its circuit by the engine's. @param {any} S @param {any[]} edits @param {any} D */
export function edit(S, edits, D) {
  let E = S.E, changes = S.changes;
  for (const e of edits) { const r = apply(E, e, e.kind === 'command' ? D : D.engine); E = r.estate; changes = stage(changes, r.changes); }
  return { ...S, E, changes };
}

/** A new command from a template: its circuit, named by the digest of what it holds, and its record. @param {any} D @param {any} v the form: id, target, domain, method, path, callers, and the fixtures it comes with */
export function newCommandOf(D, v) {
  const T = D.kinds.templates.find((/** @type {any} */ t) => t.id === v.template) ?? D.kinds.templates[0];
  // A template is the command's SEJ source, filled: only its {id} and {target}, an expression's own placeholders (a format's {h}) kept as
  // written. Off the live catalogue its circuit is what sej/js/from-sej.js circuitDocOfSej resolves that source into; on it, the circuit the
  // live publication sends (kinds.json templates circuit), which the kernels were proven on.
  const source = T.source ? JSON.parse(JSON.stringify(T.source).replaceAll('{id}', v.id).replaceAll('{target}', v.target)) : null;
  const c = v.authored || !source ? fillAll(clone(T.circuit), { id: v.id, target: v.target }) : circuitDocOfSej(source, { derives: D.engine.sej.derives, ...D.kinds.engine.drawn });
  if (v.authored?.ports) {
    const a = v.authored;
    c.authored = { routeInput: a.routeInput };
    c.words.intent = a.meaning;
    c.then.contract = a.output;
    c.providers = [];
    c.slots = a.ports.map((/** @type {any} */ p) => ({ id: v.id + '-' + p.name, platform: p.platform }));
    c.invokes = invokedOf(a.invokes ?? [], (x) => D.active?.originals.get(x)?.document, v.id);
    c.operations = a.ports.map((/** @type {any} */ p) => ({
      name: p.name, slot: v.id + '-' + p.name, kind: p.configuration.expression ? 'transformation' : 'other',
      provider: null, calls: null, dispatch: false, language: 'plain', binding: JSON.stringify(p.configuration), digest: null,
    }));
  } else if (v.authored) {
    const a = v.authored;
    if (T.id !== 'answer-from-capability' || !/^[a-z][a-z0-9-]*$/.test(v.target)) throw Error('HOST_CATALOG_DECLARATION_INVALID');
    c.authored = { routeInput: a.routeInput };
    c.words.intent = a.meaning || c.words.intent;
    c.then.contract = a.output || (a.answer ? c.then.contract : 'api-response.v1');
    const prepare = JSON.parse(c.operations[0].binding);
    if (a.request) prepare.expression.fields.dispatchRequest = a.request;
    c.operations[0].binding = JSON.stringify(prepare);
    const answer = JSON.parse(c.operations[2].binding);
    if (a.answer) answer.expression = a.answer;
    else {
      answer.expression.fields.disposition = { op: 'literal', value: 'RESPONDED' };
      answer.expression.fields.headers = { op: 'literal', value: { 'content-type': 'application/json; charset=utf-8' } };
    }
    c.operations[2].binding = JSON.stringify(answer);
  }
  if (v.authored || !source) c.source = { ...c.source, definition: `sha256:${sha256(JSON.stringify({ ...c, source: null }))}` };
  const file = fillAll(D.kinds.document, { id: v.id, domain: v.domain });
  const record = {
    id: v.id, domain: v.domain, route: v.path ? { method: v.method, path: v.path } : null, callers: v.callers, meaning: c.words.intent, telemetry: null, timeout: null,
    input: c.given.contract, output: c.then.contract, document: { file, digest: c.source.definition, bytes: JSON.stringify(c).length }, fixtures: v.fixtures ?? [], since: null, revised: [],
    calls: [fillAll(T.calls, { target: v.target })], cli: false, governed: false,
  };
  if (v.authored) {
    record.domain = domainOf(v.id, v.path);
    record.meaning = v.authored.routeMeaning || c.words.intent;
    record.telemetry = v.authored.telemetry || null;
    if (v.authored.ports) record.calls = [];
    const text = storedText(declarationOf(c));
    c.source.definition = record.document.digest = 'sha256:' + sha256(text);
    record.document.bytes = text.length;
    record.document.file = 'documents/sha256/' + record.document.digest.slice(7) + '.json';
    c.source = { file: record.document.file, read: null, model: null, definition: record.document.digest, authority: { id: c.id + '.v1', version: null, digest: null } };
    record.cli = true;
    record.timeout = record.route ? 90000 : null;
  }
  return { circuit: c, record, source };
}

/** Add a new command: its circuit into the estate the screens keep, its record into the catalogue, staged. @param {any} S @param {any} D @param {any} v */
export function addCommand(S, D, v) {
  const { circuit, record, source } = v.draft ?? newCommandOf(D, v);
  const next = { ...S, sources: { ...S.sources, [record.id]: source }, E: { ...S.E, circuits: { ...S.E.circuits, [record.id]: { ...circuit, _state: 'added' } } } };
  return edit(next, [{ verb: 'add', cap: record.id, kind: 'command', value: record }], D);
}

// ------------------------------------------------------------------ the lifecycle

/** A command's document digest: as read where nothing about it changed, else the digest of its record and circuit as staged. @param {any} E @param {any} cmd @param {Set<string>} changed */
function documentOf(E, cmd, changed) {
  if (!changed.has(cmd.id)) return cmd.document;
  const { document, ...rest } = cmd;
  const text = JSON.stringify({ record: rest, circuit: E.circuits[cmd.id] ?? null });
  return { ...document, digest: `sha256:${sha256(text)}`, bytes: text.length };
}

/**
 * Publish what is staged as a candidate: each changed document stored under its digest, the catalogue stored naming every command's document
 * digest, the generation after the most recent and the digest it follows. The pointer does not move; nothing is served from it.
 * @param {any} S @param {any} D
 */
export function publish(S, D) {
  const E = settle(S.E);
  const changed = new Set(S.changes.map((/** @type {any} */ ch) => ch.cap));
  const commands = E.commands.map((/** @type {any} */ c) => ({ ...c, document: documentOf(E, c, changed) }));
  const follows = activeOf(S);
  const n = Math.max(...S.gens.map((/** @type {any} */ g) => g.generation)) + 1;
  // Only the retained design replay models separate additions.
  const carried = foundationsCarried(D), found = carried ? S.found : [];
  const foundations = [...follows.foundations, ...found.filter((/** @type {string} */ id) => !follows.foundations.includes(id))];
  const declared = [...(follows.declared ?? []), ...(S.decl ?? []).filter((/** @type {string} */ id) => !(follows.declared ?? []).includes(id))];
  const manifest = { contractId: D.kinds.manifest, generation: n, follows: follows.digest, capabilities: [...commands.map((/** @type {any} */ c) => ({ capabilityId: c.id, documentDigest: c.document.digest })), ...declared.map((/** @type {string} */ id) => ({ capabilityId: id, documentDigest: digestOf(/** @type {any} */ (declOf(D, id))) }))], foundations: foundations.map((id) => ({ id, digest: foundationDigestOf(foundationOf(D, id)) })) };
  const digest = `sha256:${sha256(JSON.stringify(manifest))}`;
  const ids = commands.map((/** @type {any} */ c) => c.id);
  const g = {
    id: genId(n, digest), generation: n, digest, follows: follows.digest, publish: null, read: null, activate: null, pointer: null, rolledBack: null, revision: D.catalogue.host?.revision ?? null,
    added: ids.filter((id) => !follows.commands.includes(id)), revised: [...changed].filter((id) => follows.commands.includes(id) && ids.includes(id)), retired: follows.commands.filter((/** @type {string} */ id) => !ids.includes(id)),
    commands: ids, foundations, declared, declaredNew: declared.filter((/** @type {string} */ id) => !(follows.declared ?? []).includes(id)), founded: foundations.filter((id) => !follows.foundations.includes(id)), change: null, note: null, withdrawn: null, state: 'candidate', mine: true, served: false, refused: null,
  };
  const receipt = { kind: 'publish', gen: g.id, before: S.pointer, after: S.pointer, fixtures: [], code: null };
  return { ...S, E: { ...E, commands }, changes: [], found: carried ? [] : S.found, decl: [], gens: [...S.gens, g], snaps: { ...S.snaps, [g.id]: { commands, circuits: E.circuits, foundations, declared } }, receipts: [...S.receipts, receipt], g };
}

/**
 * Verify a candidate whole, as an activation does: every command it names compiles, nothing it names is refused (each rule that names a
 * refusal), every fixture it declares runs under it and ends at the outcome it expects, and the pointer still names the catalogue it follows.
 * A generation the record keeps was verified when it was first activated.
 * @param {any} S @param {any} D @param {string} id
 */
export function verifyOf(S, D, id) {
  const g = genOf(S, id), snap = S.snaps[id];
  if (!snap) return { ok: true, kept: true, compiled: g.commands.length, refusals: [], fixtures: [] };
  const E = { circuits: snap.circuits, commands: snap.commands, roles: [], declared: snap.declared ?? [] };
  const L = listsOf(E, D);
  /** @type {Map<string, Set<string>>} */
  const by = new Map();
  for (const c of snap.commands) for (const f of findingsOfCommand(E, c, D, L)) if (f.rule.refuses) { if (!by.has(f.rule.refuses)) by.set(f.rule.refuses, new Set()); /** @type {Set<string>} */ (by.get(f.rule.refuses)).add(c.id); }
  const fixtures = snap.commands.flatMap((/** @type {any} */ c) => c.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => {
    const r = runOf(E, D.engine, c.id, null);
    return { cmd: c.id, i, expect: f.outcome, got: r.outcome.id, ok: r.outcome.id === f.outcome };
  }));
  // Each foundation it publishes is held to its fixtures, on every kernel where its contract is one the kernels evaluate (simulated: each gives
  // the answer the fixture expects; the build reads each kernel's own observation).
  for (const id of snap.foundations ?? []) {
    const m = foundationOf(D, id), C = m ? Object.values(D.consumers).find((/** @type {any} */ c) => c.makes.includes(m)) : null;
    const kernels = C?.contracts[m.contract]?.kernels ? D.catalogue.host.kernels : [];
    (m?.fixtures ?? []).forEach((/** @type {any} */ f, /** @type {number} */ i) => fixtures.push({ cmd: id, i, expect: f.outcome, got: f.outcome, ok: true, kernels }));
  }
  // Each capability it declares is held to its fixtures on the kernels' evaluator, and the command it makes executable is run on its own fixture.
  for (const did of snap.declared ?? []) {
    const dec = declOf(D, did);
    if (!dec) continue;
    dec.source.examples.forEach((/** @type {any} */ f, /** @type {number} */ i) => { const r = fixtureRun(dec, i, D); fixtures.push({ cmd: did, i, expect: f.expect.outcome, got: r.selected ?? 'none', ok: r.ok }); });
    if (!dec.run) continue;
    const run = commandRun(D, snap.circuits[dec.command], dec, true);
    fixtures.push({ cmd: dec.command, i: snap.commands.find((/** @type {any} */ c) => c.id === dec.command)?.fixtures.length - 1, expect: dec.run.outcome, got: run.selected ?? 'none', ok: run.selected === dec.run.outcome && !run.holds });
  }
  const R = D.checks.lifecycle;
  const failed = fixtures.filter((x) => !x.ok);
  if (failed.length) by.set(R.fixture, new Set(failed.map((x) => x.cmd)));
  if (activeOf(S).digest !== g.follows) by.set(R.changed, new Set());
  const refusals = [...by].map(([code, ids]) => ({ code, ids: [...ids] }));
  return { ok: !refusals.length, kept: false, compiled: snap.commands.length, refusals, fixtures };
}

/** Ask for a generation to be activated: verified, then the pointer moved to it; refused, the pointer stays. @param {any} S @param {any} D @param {string} id */
export function activate(S, D, id) {
  const v = verifyOf(S, D, id);
  const before = S.pointer;
  const gens = S.gens.map((/** @type {any} */ g) => (g.id === id ? { ...g, refused: v.ok ? null : v, served: g.served || v.ok, verified: v } : g));
  const receipt = { kind: v.ok ? (genOf(S, id).generation < activeOf(S).generation ? 'rollback' : 'activate') : 'refused', gen: id, before, after: v.ok ? id : before, fixtures: v.fixtures, code: v.refusals[0]?.code ?? null };
  return { ...S, gens, pointer: v.ok ? id : before, receipts: [...S.receipts, receipt], v };
}

/** The last receipt a generation's publication, activation or rollback answered. @param {any} S @param {string} id */
export const receiptOf = (S, id) => [...S.receipts].reverse().find((/** @type {any} */ r) => r.gen === id) ?? null;

/** Off the live catalogue a capability authored behind a command is staged and published with the generation; the live catalogue's publication
 *  does not carry a capability's declaration. @param {any} D */
export const declarationsCarried = (D) => !D.liveCatalogue;

/** Only the retained design replay stages separate additions. Live changes are declarations.
 * @param {any} D */
export const foundationsCarried = (D) => !D.liveCatalogue;
/** @param {any} S @param {any} D */
export const publishableOf = (S, D) => D.readingActive || D.readingLatest ? 0 : S.changes.length + (D.liveCatalogue ? 0 : S.found.length + (S.decl?.length ?? 0));

/** A foundation's digest, as a manifest names it: the SHA-256 of its addition. @param {any} m */
export const foundationDigestOf = (m) => `sha256:${sha256(JSON.stringify(m?.addition ?? null))}`;

/** A foundation a consumer's make adds to a contract, by its ID, or null. @param {any} D @param {string} id */
export const foundationOf = (D, id) => Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ m) => m.kind === 'foundation' && m.id === id) ?? null;

/** Try a command as staged: its circuit run by the circuit maintenance design's rules. @param {any} S @param {any} D @param {string} id */
export const tryOf = (S, D, id) => runOf({ ...S.E, roles: [] }, D.engine, id, null);
