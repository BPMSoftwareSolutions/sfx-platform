// @ts-check
/**
 * The lens beneath the catalogue: what is open, as a few big tiles with icons (the rest in each tile's popup), its findings each a button to
 * its repair, its actions, and the editor open on it. Also the change set, the try-it panel and the popup each part of the drawing opens on
 * hover or focus. Every word is surface.json's; the controls are the circuit maintenance design's own (its btn, icon, input, choices).
 */
import { authoredOf, invokedOf, invokesIn, invokesOf, operationOf, revisedOf, stepsOf } from './declaration.js';
import { commandFile, queryInputOf } from './publication.js';
import { codeOf } from '../../agent/js/syntax.js';
import { cut } from '../../workbench/js/draw.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { btn, choices, icon, input, jsonIn } from '../../workbench/js/lens.js';
import { fill as words } from '../../sql/sql.js';
import { areaFactsOf, areaOf, engChangesOf } from './areas.js';
import { artWord, picHtml, rowTile } from './art.js';
import { activeOf, commandOf, findingsOf, findingsOfCommand, foundationOf, genOf, moveBlock, newCommandOf, operationWord, publishableOf, receiptOf, routeKey, short, stateOf } from './model.js';
import { programOfCircuit, sejOf, stripsOf, templateOf, trialOfCircuit } from './sej-view.js';
import { declOf, digestOf, sourceOfCommand } from './declare.js';
import { componentSejOf, findingsHtmlOf, specHtmlOf, specLinkOf, specOf } from './declare-draw.js';
import { toolOfFeature } from '../../sej/js/feature.js';

/** What a field that takes JSON is drawn with (the workbench's lens jsonIn), for this page's consumer screens too. */
export { jsonIn };

/** A command's steps as the active catalogue declares them, when it is one scenario of ordered steps that can be revised here; else null. @param {any} D @param {string | null} id */
const declaredSteps = (D, id) => (D.liveCatalogue && id ? stepsOf(D.active?.originals.get(id)?.document) : null);
/** The commands a published command names as invoked. @param {any} D @param {string | null} id */
const declaredInvokes = (D, id) => (D.liveCatalogue && id ? invokesOf(D.active?.originals.get(id)?.document) : []);
/** A published command's document, by id. @param {any} D */
const publishedFor = (D) => (/** @type {string} */ x) => D.active?.originals.get(x)?.document;

/** @param {string | null} t */
export const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };
/** The command a state is on: the circuit open, or the chip selected. @param {any} S */
export const cmdKey = (S) => (S.view === 'circuit' ? S.cap : partOf(S.sel).kind === 'command' ? partOf(S.sel).key : null);

/** A tile (with its picture in place of its glyph when it has one). @param {string} t @param {{ word: string, glyph: string, pic?: string, value: string, sub?: string, tone?: string, go?: any, pop?: string }} v */
export function tile(t, v) {
  const inner = `${v.pic ?? icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span></span>`;
  return v.go ? btn(`tile:${t}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** The lens's head: the open thing, its state and its findings, each finding a button to its repair. @param {any} D @param {{ glyph: string, pic?: string, title: string, sub: string, tone: string, item?: any, found?: any[], choices?: string[] }} h */
function headOf(D, h) {
  const chips = [];
  if (h.choices?.length) {
    const label = D.surface.lens.overview.find;
    chips.push(`<input type="search" data-command-list data-typed-only aria-controls="catalogue-options" class="act" autocomplete="off" aria-label="${esc(label)}" placeholder="${esc(label)}">`);
  }
  if (h.item?._state) chips.push(`<span class="chip st-${h.item._state}">${icon(D.surface.states[h.item._state].glyph)}${esc(D.surface.states[h.item._state].word)}</span>`);
  for (const f of h.found ?? []) {
    const inner = `${icon(D.checks.severity[f.rule.severity].glyph)}<span>${esc(f.rule.short)}</span><span class="pop" role="tooltip"><b>${esc(f.rule.title)}</b><span>${esc(f.rule.about)}${f.what.length ? `\n\n${f.what.join('\n')}` : ''}${f.rule.refuses ? `\n\n${f.rule.refuses}` : ''}</span><em>${esc(fill(D.surface.lens.repairWith, { word: f.rule.repair.word }))}</em></span>`;
    chips.push(f.rule.repair.editor ? btn(`finding:${f.rule.id}`, { edit: f.rule.repair.editor }, inner, `chip sev-${f.rule.severity}`) : `<span class="chip sev-${f.rule.severity}" tabindex="0" data-t="finding:${esc(f.rule.id)}">${inner}</span>`);
  }
  return `<header class="lens-head tone-${h.tone}"><span class="medal">${h.pic ?? icon(h.glyph)}</span><div class="lens-title"><h2>${esc(h.title)}</h2><p>${esc(h.sub)}</p></div><div class="chips">${chips.join('')}</div></header>`;
}

/** An action; the repair of a finding on what is open is the primary one. @param {any} D @param {string} id @param {{ primary?: boolean, off?: boolean, c?: any }} [o] */
const act = (D, id, o = {}) => { const A = D.surface.lens.actions[id]; return btn(`act:${id}`, o.c ?? { act: id }, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };

/** The proof's run and how long it took, or its run alone where its length is not read. @param {any} T @param {any} P */
const proofSub = (T, P) => (P.seconds == null ? P.run.slice(0, 8) : fill(T.proof.sub, { run: P.run.slice(0, 8), seconds: P.seconds }));

/** @param {any} v */
const json = (v) => JSON.stringify(v, null, 1);

// ------------------------------------------------------------------ the lens

/** The lens for the state: the change set, the run, or what is open with its editor. @param {any} S @param {any} D */
export function lensOf(S, D) {
  if (S.panel === 'changes') return changesOf(S, D);
  const T = D.surface.lens.tiles, K = D.kinds, C = D.catalogue;
  const found = findingsOf(S.E, D);
  const { kind, key } = partOf(S.sel);
  /** @type {string[]} */
  const tiles = [];
  /** @type {string[]} */
  const acts = [];
  let head = '', extra = '', names = '';
  const cmdId = cmdKey(S);
  if (cmdId && commandOf(S.E, cmdId)?.listed) {
    const c = commandOf(S.E, cmdId);
    head = headOf(D, { glyph: K.kinds.command.glyph, title: c.id, sub: D.surface.publishing.live.details, tone: 'blue' });
    tiles.push(tile('route', { ...T.route, value: c.route ? routeKey(c.route) : T.route.none,
      sub: fill(c.route ? T.route.sub : T.route.noneSub, { ...K.admission, operation: operationWord(D, c.route) }) }));
    tiles.push(tile('document', { ...T.document, value: short(c.document.digest) || D.surface.catalogue.unread, sub: D.surface.publishing.live.details, pop: c.document.digest }));
    acts.push(act(D, 'open-circuit', { c: { open: cmdId }, off: D.readingActive }));
    acts.push(act(D, 'steps', { off: D.readingActive }));
    if (D.readingActive) extra = `<p class="ed-note" role="status">${esc(D.surface.lens.overview.checking)}</p>`;
  } else if (cmdId && commandOf(S.E, cmdId) && (S.view === 'circuit' ? !S.sel : true)) {
    const c = commandOf(S.E, cmdId), circ = S.E.circuits[cmdId];
    const fs = found.filter((f) => f.key === cmdId);
    const dw = K.domains[c.domain] ?? { word: c.domain, glyph: 'route' }, spec = specOf(S, D, cmdId), tool = spec ? toolOfFeature(spec) : null;
    head = headOf(D, { glyph: dw.glyph, title: c.id, sub: `${dw.word} · ${cut(tool?.description ?? c.meaning ?? '', 600, 10)}`, tone: fs.some((f) => f.rule.severity === 'danger') ? 'red' : 'blue', item: c, found: fs });
    tiles.push(tile('route', { ...T.route, value: c.route ? routeKey(c.route) : T.route.none, sub: fill(c.route ? T.route.sub : T.route.noneSub, { ...K.admission, operation: operationWord(D, c.route) }), tone: fs.some((f) => f.rule.id === 'shadows-bootstrap') ? 'danger' : 'plain', go: { act: 'route' } }));
    tiles.push(tile('callers', { ...T.callers, glyph: K.callers[c.callers[0]]?.glyph ?? T.callers.glyph, value: c.callers.length ? c.callers.map((/** @type {string} */ w) => K.callers[w]?.word ?? w).join(', ') : T.callers.none, tone: c.route && !c.callers.length ? 'warn' : 'plain', go: { act: 'route' } }));
    tiles.push(tile('input', { ...T.input, value: c.input, sub: fill(T.input.sub, { n: (circ?.given?.fields ?? []).length }), pop: (tool ? Object.entries(tool.inputSchema.properties).map(([k, v]) => `${k} · ${/** @type {any} */ (v).type ?? ''}${/** @type {any} */ (v).description ? ` · ${/** @type {any} */ (v).description}` : ''}`) : (circ?.given?.fields ?? []).map((/** @type {any} */ f) => `${f.name}${f.required ? '*' : ''} · ${f.type}`)).join('\n') || c.input }));
    tiles.push(tile('output', { ...T.output, value: c.output, sub: fill(T.output.sub, { variants: (circ?.then?.variants ?? []).map((/** @type {any} */ v) => v.id).join(', ') }) }));
    tiles.push(tile('fixtures', { ...T.fixture, value: c.fixtures.length ? fill(T.fixture.value, { n: c.fixtures.length }) : T.fixture.none, sub: c.fixtures.length ? c.fixtures.map((/** @type {any} */ f) => fill(T.fixture.ends, f)).join(' · ') : T.fixture.noneSub, tone: c.fixtures.length ? 'ok' : 'warn', pop: c.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => `${fill(T.fixture.item, { n: i + 1 })}: ${JSON.stringify(f.input)} → ${f.outcome}`).join('\n') || T.fixture.noneSub, go: { act: 'fixture' } }));
    tiles.push(tile('calls', { ...T.calls, value: c.calls.length ? c.calls.join(', ') : T.calls.none, tone: fs.some((f) => f.rule.id === 'capability-not-declared' || f.rule.id === 'writes-outside-governed-lane') ? 'danger' : 'plain', pop: c.calls.join('\n') || T.calls.none }));
    tiles.push(tile('lane', { ...T.lane, value: c.governed == null ? D.surface.catalogue.unread : c.governed ? T.lane.governed : T.lane.ordinary, tone: c.governed ? 'ok' : 'plain', go: { sel: 'host:governed' } }));
    tiles.push(tile('document', { ...T.document, value: short(c.document.digest), sub: fill(T.document.sub, { file: c.document.file, kb: (c.document.bytes / 1024).toFixed(1) }), pop: `${c.document.file}\n${c.document.digest}` }));
    tiles.push(tile('since', { ...T.since, value: c.since ? fill(T.since.value, { n: c.since }) : c._state === 'added' ? T.since.none : D.surface.catalogue.unread, sub: c.revised.length ? fill(T.since.revised, { list: c.revised.join(', ') }) : undefined }));
    tiles.push(tile('timeout', { ...T.timeout, value: c.timeout ? fill(T.timeout.value, { s: c.timeout / 1000 }) : T.timeout.none }));
    tiles.push(tile('cli', { ...T.cli, value: c.cli ? T.cli.yes : T.cli.no }));
    const repair = fs.find((f) => f.rule.repair.editor)?.rule.repair.editor ?? null;
    if (S.view === 'catalogue') acts.push(act(D, 'open-circuit', { c: { open: cmdId } }));
    else acts.push(act(D, 'back'));
    acts.push(act(D, 'try', { primary: S.view === 'circuit' && !repair }));
    acts.push(act(D, 'fixture', { primary: repair === 'fixture' }));
    acts.push(act(D, 'route', { primary: repair === 'route' }));
    if (c._state !== 'removed' && declaredSteps(D, cmdId)) acts.push(act(D, 'steps'));
    if (c._state !== 'removed') acts.push(act(D, 'retire'));
    if (S.run?.cap === cmdId && S.view === 'circuit') extra = runOf(S, D);
    // A command with its feature spec: the tool it is offered as, linked to its circuit, where the whole spec stands; and where the spec and its SEJ disagree.
    extra += S.view === 'circuit' ? specHtmlOf(D, spec) : specLinkOf(S, D, spec);
    if (sourceOfCommand(S, D, cmdId)?.feature) extra += findingsHtmlOf(D, { id: cmdId }, sourceOfCommand(S, D, cmdId));
  } else if (S.view === 'circuit') {
    const c = S.E.circuits[S.cap];
    const p = partOf(S.sel);
    head = headOf(D, { glyph: D.engine.kinds.kinds[p.kind ?? 'capability']?.glyph ?? D.engine.kinds.kinds.capability.glyph, title: p.key ?? c.id, sub: `${D.engine.kinds.kinds[p.kind ?? 'capability']?.label ?? ''} · ${c.id}`, tone: 'blue' });
    for (const [k, v] of partRows(S, D, p.kind, p.key)) tiles.push(tile(`part:${k}`, { word: k, glyph: 'info', value: v, pop: v }));
    acts.push(act(D, 'back'));
    if (commandOf(S.E, S.cap)) acts.push(act(D, 'try'));
    // A component of the circuit opens its SEJ, in colour, worked out on the command's fixture.
    if (p.kind) extra = componentSejOf(S, D, p.kind, p.key);
    if (S.run?.cap === S.cap) extra += runOf(S, D);
  } else if (kind === 'gen' && genOf(S, key)) {
    const g = genOf(S, key), st = stateOf(S, g), w = K.states[st];
    const v = g.verified ?? g.refused ?? null, rc = receiptOf(S, g.id), active = activeOf(S);
    head = headOf(D, { glyph: w.glyph, title: g.id, sub: `${w.word} · ${g.digest}`, tone: w.tone === 'plain' ? 'blue' : w.tone });
    tiles.push(tile('g-state', { ...T.state, glyph: w.glyph, value: w.word, tone: st === 'active' ? 'ok' : st === 'withdrawn' || st === 'refused' ? 'danger' : st === 'rolled-back' ? 'warn' : 'plain' }));
    const UW = D.surface.catalogue;
    if (g.commands) tiles.push(tile('g-holds', { ...T.holds, value: fill(T.holds.value, { n: g.commands.length }), pop: g.commands.join('\n') }));
    else tiles.push(tile('g-holds', { ...T.holds, value: UW.unread, pop: UW.unreadWhy }));
    if (g.added) tiles.push(tile('g-delta', { ...T.delta, value: g.added.length + g.revised.length + g.retired.length ? fill(T.delta.value, { a: g.added.length, r: g.revised.length, x: g.retired.length }) : T.delta.none, pop: [...g.added.map((/** @type {string} */ x) => `+ ${x}`), ...g.revised.map((/** @type {string} */ x) => `~ ${x}`), ...g.retired.map((/** @type {string} */ x) => `− ${x}`)].join('\n') || T.delta.none }));
    else tiles.push(tile('g-delta', { ...T.delta, value: UW.unread, pop: UW.unreadWhy }));
    const prev = S.gens.find((/** @type {any} */ x) => x.digest === g.follows);
    tiles.push(tile('g-follows', { ...T.follows, value: prev ? prev.id : short(g.follows), pop: g.follows ?? '', go: prev ? { sel: `gen:${prev.id}` } : undefined }));
    tiles.push(tile('g-runs', g.mine ? { ...T.runs, value: T.runs.mine, pop: T.runs.minePop } : { ...T.runs, value:g.activate ? T.runs.value : g.publish ? UW.page.publishedOnly : UW.unread, pop: fill(T.runs.pop, g) }));
    if (g.foundations?.length) { const Wg = D.surface.consumer.generation; tiles.push(tile('g-found', { word: Wg.word, glyph: Wg.glyph, value: words(Wg.value, { n: g.foundations.length }), sub: (g.founded ?? []).length ? `+ ${g.founded.length}` : undefined, tone: 'ok', pop: g.foundations.map((/** @type {string} */ id) => `${(g.founded ?? []).includes(id) ? '+ ' : ''}${foundationOf(D, id)?.word ?? id}`).join('\n') })); }
    if (g.declared?.length) { const Wg = D.surface.consumer.declare.generation; tiles.push(tile('g-declared', { word: Wg.word, glyph: Wg.glyph, value: words(Wg.value, { n: g.declared.length }), sub: (g.declaredNew ?? []).length ? `+ ${g.declaredNew.length}` : undefined, tone: 'ok', pop: g.declared.map((/** @type {string} */ id) => `${(g.declaredNew ?? []).includes(id) ? '+ ' : ''}${id}`).join('\n') })); }
    if (g.rolledBack) tiles.push(tile('g-back', { ...T.rolledBack, value: fill(T.rolledBack.value, g.rolledBack), sub: fill(T.rolledBack.sub, g.rolledBack), tone: 'warn', go: { sel: `gen:${g.rolledBack.to}` } }));
    if (g.note) tiles.push(tile('g-note', { ...T.note, value: g.note }));
    if (st === 'withdrawn' && C.incident?.generation === g.digest) tiles.push(tile('g-incident', { ...T.incident, value: fill(T.incident.value, C.incident), sub: fill(T.incident.sub, C.incident), tone: 'danger', pop: `${C.incident.finding}\n${C.incident.provider}.${C.incident.field} = ${C.incident.value}\nrollback ${C.incident.rollback}` }));
    tiles.push(tile('g-revision', { ...T.revision, value: g.revision == null ? UW.unread : fill(T.revision.value, { n: g.revision }), go: { sel: 'host:host' } }));
    if (g.mine) tiles.push(tile('g-verify', { ...T.verify, value: v ? fill(T.verify.value, { c: v.compiled, f: v.fixtures.filter((/** @type {any} */ x) => x.ok).length, of: v.fixtures.length }) : T.verify.none, tone: v?.ok ? 'ok' : v ? 'danger' : 'plain', pop: (v?.fixtures ?? []).map((/** @type {any} */ x) => `${x.cmd} #${x.i + 1}: ${x.got}${x.ok ? '' : ` ≠ ${x.expect}`}`).join('\n') || T.verify.none }));
    for (const r of g.refused?.refusals ?? []) tiles.push(tile(`g-refused:${r.code}`, { ...T.refusal, value: r.code, sub: r.ids.join(', '), tone: 'danger', pop: (C.refusals?.find((/** @type {any} */ x) => x.code === r.code)?.when ?? r.code) }));
    if (rc) tiles.push(tile('g-receipt', { ...T.receipt, value: fill(T.receipt.value, { kind: rc.kind }), sub: fill(T.receipt.sub, rc), pop: `${D.kinds.receipt}\n${rc.kind} ${rc.gen}\n${rc.before} → ${rc.after}${rc.code ? `\n${rc.code}` : ''}${rc.fixtures.map((/** @type {any} */ x) => `\n${x.cmd} #${x.i + 1}: ${x.got}`).join('')}` }));
    // What it offers that changed, each linked to the spec it comes from.
    extra = [...(g.added ?? []), ...(g.revised ?? []), ...(g.declaredNew ?? [])].map((/** @type {string} */ id) => specLinkOf(S, D, specOf(S, D, id))).join('');
    if (st !== 'active' && st !== 'withdrawn') {
      const action = st === 'candidate' || st === 'refused' ? 'activate' : active && g.generation < active.generation ? 'rollback' : 'forward';
      const reason = D.liveCatalogue ? moveBlock(S, D, g, action) : null;
      acts.push(act(D, action, { primary: true, off: !!reason }));
      if (D.moving) acts.push(act(D, 'read', { c: { checkPointer: true }, off: !!D.checkingPointer }));
      if (reason) extra += `<p class="ed-note" role="status">${esc(reason)}</p>`;
    }
  } else if (kind === 'domain') {
    const list = S.E.commands.filter((/** @type {any} */ c) => c.domain === key);
    const dw = K.domains[key ?? ''] ?? { word: key, glyph: 'route' };
    head = headOf(D, { glyph: dw.glyph, title: dw.word, sub: fill(D.surface.catalogue.domain, { word: dw.word, n: list.length }), tone: 'blue' });
    for (const c of list) tiles.push(tile(`d:${c.id}`, { word: c.route ? c.route.method : K.admission.method, glyph: K.kinds.command.glyph, value: c.id, sub: c.route?.path ?? fill(D.surface.catalogue.runs, K.admission), tone: found.some((f) => f.key === c.id && f.rule.severity === 'danger') ? 'danger' : c.fixtures.length ? 'ok' : 'plain', go: { sel: `command:${c.id}` } }));
  } else if (kind === 'host') {
    const H = C.host, w = D.surface.catalogue.host[key ?? ''], UW = D.surface.catalogue;
    // The part of the host no published read carries: what it is, and that it is not read yet.
    const of = { host: H, store: H?.store, bootstrap: C.bootstrap, governed: C.governed, installed: C.installed, proof: C.proof }[key ?? ''];
    // A member no published read carries is drawn as not read yet; its popup says why.
    const un = (/** @type {any} */ v, /** @type {(x: any) => string} */ f = String) => (v == null ? UW.unread : f(v));
    const why = (/** @type {any} */ v, /** @type {string} */ pop) => (v == null ? UW.unreadWhy : pop);
    head = headOf(D, { glyph: w.glyph, pic: picHtml(D, w.art, w.glyph, 'medal-img'), title: w.word, sub: H?.origin ?? UW.unread, tone: 'blue' });
    if (!of) {
      tiles.push(tile('h-unread', { word: w.word, glyph: w.glyph, value: UW.unread, sub: UW.unreadWhy }));
      if (key === 'proof') acts.push(act(D, 'open-circuit', { c: { open: C.circuits.verify } }));
    } else if (key === 'host') {
      tiles.push(tile('h-origin', { ...T.origin, value: un(H.origin, (o) => o.replace(/^https?:\/\//, '')), sub: `${H.cluster ?? UW.unread} · ${H.namespace ?? UW.unread}`, pop: why(H.origin, `${H.origin}\n${H.cluster ?? UW.unread} · ${H.namespace ?? UW.unread}`) }));
      tiles.push(tile('h-revision', { ...T.revision, value: un(H.revision, (n) => fill(T.revision.value, { n })), pop: why(H.revision, String(H.revision)) }));
      tiles.push(tile('h-image', { ...T.image, value: un(H.image, short), sub: H.built == null ? undefined : fill(T.image.sub, H), pop: [H.image, H.files, H.pin].map((x) => x ?? UW.unread).join('\n') }));
      tiles.push(H.kernels == null ? tile('h-kernels', { ...T.kernels, value: UW.unread, pop: UW.unreadWhy }) : rowTile('h-kernels', { ...T.kernels, items: H.kernels.map((/** @type {string} */ k) => { const L = D.scale.languages[k] ?? { word: k, glyph: 'braces' }; return { id: k, pic: picHtml(D, L.art, L.glyph ?? 'braces'), word: L.word, pop: fill(T.kernels.pop, { lang: L.word, revision: H.revision ?? UW.unread }), go: { area: 'gcp' } }; }) }));
      if (H.acceptance) tiles.push(tile('h-accepted', { ...T.acceptance, value: H.acceptance.slice(0, 8), sub: T.acceptance.sub, tone: 'ok', pop: H.acceptance }));
      else if (C.unread?.['/host/acceptance']) tiles.push(tile('h-accepted', { ...T.acceptance, value: UW.unread, sub: UW.unreadWhy }));
    } else if (key === 'store') {
      const St = H.store, active = activeOf(S);
      tiles.push(tile('s-bucket', { ...T.bucket, pic: picHtml(D, w.art, T.bucket.glyph), value: St.bucket, sub: fill(T.bucket.sub, { what: artWord(D, w.art) }) }));
      tiles.push(tile('s-pointer', { ...T.pointerAt, value: St.pointer, sub: active?.id ?? UW.unread, go: active ? { sel: `gen:${active.id}` } : undefined }));
      tiles.push(tile('s-documents', { ...T.documents, value: un(St.documents), sub: St.documents == null ? UW.unreadWhy : T.documents.sub }));
      tiles.push(tile('s-refresh', { ...T.refresh, value: fill(T.refresh.value, { n: St.refreshSeconds }), sub: fill(T.refresh.sub, { stale: St.staleSeconds }) }));
      tiles.push(tile('s-publisher', { ...T.publisher, value: un(St.publisher), sub: St.publisher == null ? UW.unreadWhy : T.publisher.sub, pop: `${T.publisher.sub}\n${D.checks.lifecycle.operator}` }));
    } else if (key === 'bootstrap') {
      // Each capability the image keeps: by its routes where they were read, by its ID alone where they were not.
      for (const b of C.bootstrap) {
        if (Array.isArray(b.routes) && b.routes.length) tiles.push(tile(`b:${b.id}`, { word: b.routes[0].method, glyph: 'lock', value: b.id, sub: b.routes.map(routeKey).join(' · '), go: { sel: `boot:${b.id}` } }));
        else if (b.routes == null) tiles.push(tile(`b:${b.id}`, { word: T.bootRoutes.word, glyph: 'lock', value: b.id, sub: UW.unread, pop: UW.unreadWhy, go: { sel: `boot:${b.id}` } }));
      }
    } else if (key === 'governed') {
      tiles.push(tile('gv-n', { ...T.governed, value: String(C.governed.capabilities.length), sub: T.governed.sub, pop: C.governed.capabilities.join('\n') }));
      tiles.push(tile('gv-lang', { ...T.languages, value: C.governed.languages.join(', ') }));
      for (const c of S.E.commands.filter((/** @type {any} */ x) => x.governed)) tiles.push(tile(`gv:${c.id}`, { word: D.surface.lens.tiles.lane.governed, glyph: 'shield', value: c.id, tone: 'ok', go: { sel: `command:${c.id}` } }));
    } else if (key === 'installed') {
      const ports = C.installed.filter((/** @type {string} */ x) => x.includes('.v'));
      tiles.push(tile('i-n', { word: w.word, glyph: w.glyph, value: String(C.installed.length), sub: fill(w.sub, { n: C.installed.length }), pop: C.installed.join(', ') }));
      tiles.push(tile('i-ports', { word: w.word, glyph: 'plug', value: String(ports.length), sub: ports.slice(0, 3).join(', '), pop: ports.join('\n') }));
    } else if (key === 'proof') {
      const P = C.proof;
      tiles.push(tile('p-run', { ...T.proof, value: fill(T.proof.value, { held: Object.values(P.properties).filter((x) => x === 'HELD').length, of: Object.keys(P.properties).length }), sub: proofSub(T, P), tone: 'ok', pop: `${P.run}\n${P.contract} · ${P.disposition}\n${P.pod ?? UW.unread}` }));
      for (const [id, v] of Object.entries(P.properties)) tiles.push(tile(`p:${id}`, { word: id, glyph: v === 'HELD' ? 'check-circle' : 'alert', value: String(v), tone: v === 'HELD' ? 'ok' : 'danger' }));
      acts.push(act(D, 'open-circuit', { c: { open: C.circuits.verify } }));
    }
  } else if (kind === 'boot') {
    const UW = D.surface.catalogue;
    const b = C.bootstrap?.find((/** @type {any} */ x) => x.id === key) ?? { id: key, routes: null, callers: null, meaning: null, digest: null };
    head = headOf(D, { glyph: 'lock', title: b.id, sub: D.surface.catalogue.host.bootstrap.word, tone: 'violet' });
    // What the image keeps of it: each member no published read carries is not read yet.
    tiles.push(tile('bt-routes', { ...T.bootRoutes, value: b.routes == null ? UW.unread : b.routes.length ? b.routes.map(routeKey).join(' · ') : T.route.none, pop: b.routes == null ? UW.unreadWhy : undefined }));
    tiles.push(tile('bt-callers', { ...T.callers, value: b.callers == null ? UW.unread : b.callers.length ? b.callers.map((/** @type {string} */ x) => K.callers[x]?.word ?? x).join(', ') : T.callers.none, pop: b.callers == null ? UW.unreadWhy : undefined }));
    tiles.push(tile('bt-meaning', { ...T.meaning, value: b.meaning == null ? UW.unread : cut(b.meaning, 300, 10), pop: b.meaning ?? UW.unreadWhy }));
    tiles.push(tile('bt-digest', { ...T.document, value: b.digest == null ? UW.unread : short(b.digest), pop: b.digest ?? UW.unreadWhy }));
  } else {
    const by = ['danger', 'warn'].map((s) => found.filter((f) => f.rule.severity === s).length);
    const P = C.proof, active = activeOf(S), UW = D.surface.catalogue;
    head = headOf(D, { glyph: 'catalog', choices: D.liveCatalogue ? S.E.commands.filter(live).map((/** @type {any} */ c) => c.id).sort() : [], title: D.surface.lens.overview.title, sub: fill(D.surface.lens.overview.sub, { found: D.index ? UW.unread : found.length, active: active?.id ?? UW.unread, staged: S.changes.length }), tone: 'blue' });
    const live_ = S.E.commands.filter(live), commandsRead = !C.unread?.['/commands'];
    if (D.liveCatalogue && live_.length) {
      const entries = [...live_].sort((a, b) => a.id.localeCompare(b.id)).map(c =>
        btn('browse:' + c.id, { sel: 'command:' + c.id },
          `<b>${esc(c.id)}</b><small>${esc(routeKey(c.route) ?? T.route.none)}</small>`, 'ac-entry'));
      names = `<div id="catalogue-options" class="ac-list" role="group" aria-label="${esc(T.commands.word)}">${entries.join('')}<p role="status" hidden>${esc(D.surface.lens.overview.empty)}</p></div>`;
    }
    tiles.push(tile('ov-active', active ? { ...T.active, value: active.id, sub: active.digest, go: { sel: `gen:${active.id}` } } : { ...T.active, value: UW.unread, sub: D.readingActive ? UW.page.reading : UW.unreadWhy }));
    // Repair across the estate, over the catalogue's commands.
    tiles.push(tile('ov-repairs', { word: D.engine.surface.agent.repair.estate, glyph: 'sparkle', value: D.surface.lens.repairs, go: { repair: { estate: true } } }));
    tiles.push(tile('ov-commands', commandsRead ? { ...T.commands, value: String(live_.length), sub: fill(T.commands.sub, { routes: live_.filter((/** @type {any} */ c) => c.route).length, runs: live_.filter((/** @type {any} */ c) => !c.route).length }) } : { ...T.commands, value: UW.unread, sub: D.readingActive ? D.surface.publishing.live.reading : D.readFailure ?? UW.unreadWhy }));
    const noFix = found.find((f) => f.rule.id === 'fixtures-none');
    if (commandsRead && !D.index) tiles.push(tile('ov-fixtures', { ...T.fixtures, value: fill(T.fixtures.value, { n: live_.filter((/** @type {any} */ c) => c.fixtures.length).length, of: live_.length }), tone: noFix ? 'warn' : 'ok', go: noFix ? { sel: noFix.t } : undefined }));
    if (D.index) {
      tiles.push(tile('ov-fixtures', { ...T.fixtures, value: UW.unread, sub: D.surface.publishing.live.details, go: { declarations: true } }));
      tiles.push(tile('ov-found', { ...T.found, value: UW.unread, sub: D.surface.publishing.live.details, go: { declarations: true } }));
    } else tiles.push(tile('ov-found', { ...T.found, value: String(found.length), sub: fill(T.found.sub, { danger: by[0], warn: by[1] }), tone: by[0] ? 'danger' : by[1] ? 'warn' : 'ok', go: found[0] ? { sel: found[0].t } : undefined, pop: [...new Set(found.map((f) => f.rule.title))].map((x) => `${x} · ${found.filter((f) => f.rule.title === x).length}`).join('\n') }));
    const unreadTile = (/** @type {any} */ w) => ({ ...w, value: UW.unread, sub: UW.unreadWhy, tone: 'plain' });
    tiles.push(tile('ov-refresh', C.host?.store ? { ...T.refresh, value: fill(T.refresh.value, { n: C.host.store.refreshSeconds }), sub: fill(T.refresh.sub, { stale: C.host.store.staleSeconds }), go: { sel: 'host:store' } } : { ...unreadTile(T.refresh), go: { sel: 'host:store' } }));
    tiles.push(tile('ov-bootstrap', C.bootstrap ? { ...T.bootstrap, value: String(C.bootstrap.length), sub: T.bootstrap.sub, go: { sel: 'host:bootstrap' } } : { ...unreadTile(T.bootstrap), go: { sel: 'host:bootstrap' } }));
    tiles.push(tile('ov-governed', C.governed ? { ...T.governed, value: String(C.governed.capabilities.length), sub: T.governed.sub, go: { sel: 'host:governed' } } : { ...unreadTile(T.governed), go: { sel: 'host:governed' } }));
    tiles.push(tile('ov-proof', P ? { ...T.proof, value: fill(T.proof.value, { held: Object.values(P.properties).filter((x) => x === 'HELD').length, of: Object.keys(P.properties).length }), sub: proofSub(T, P), tone: 'ok', go: { sel: 'host:proof' } } : { ...unreadTile(T.proof), go: { sel: 'host:proof' } }));
    tiles.push(tile('ov-staged', { ...T.staged, value: fill(T.staged.value, { n: S.changes.length }), sub: T.staged.sub, go: { panel: 'changes' } }));
    // Refresh by query only.
    acts.push(act(D, 'read', { off: D.readingActive || S.publishing }));
  }
  if (S.view === 'catalogue' && (kind === 'gen' || !S.sel) && !S.editor && D.history) {
    const h = D.history, P = D.surface.catalogue.page;
    const status = h.unavailable ? P.noHistory : h.busy || D.readingLatest ? P.history : fill(P.receipts, { n: h.read, of: h.total });
    extra += `<p class="ed-note" role="status">${esc(status)}${h.missing ? ' ' + esc(fill(P.missing, { n: h.missing })) : ''}</p>`;
    if (h.read < h.total) acts.push(btn('history:more', { moreHistory: true }, esc(P.earlier), 'act ghost', h.busy));
  }
  const ed = S.editor ? editorOf(S, D) : '';
  return `<section class="lens" aria-label="${esc(D.surface.lens.aria)}">${head}<div class="tiles">${tiles.join('')}</div>${extra}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${names}${ed}</section>`;
}

/** What a part of a circuit is, row by row, from the circuit. @param {any} S @param {any} D @param {string | null} kind @param {string | null} key @returns {[string, string][]} */
function partRows(S, D, kind, key) {
  const c = S.E.circuits[S.cap], W = D.engine.surface.popup;
  const op = kind === 'operation' ? c.operations.find((/** @type {any} */ o) => o.name === key) : null;
  if (op) return [[W.slot, op.slot ?? '—'], [W.provider, op.provider ?? '—'], [D.surface.popup.calls, op.calls ?? '—'], [W.binding, op.binding ?? '—']];
  if (kind === 'slot') { const s = c.slots.find((/** @type {any} */ x) => x.id === key); return [[W.platform, s?.platform ?? '—'], [D.surface.catalogue.host.installed.word, !D.catalogue.installed ? D.surface.catalogue.unread : D.catalogue.installed.includes(s?.platform) ? '✓' : '✗']]; }
  if (kind === 'provider') { const p = c.providers.find((/** @type {any} */ x) => x.id === key); return [[W.id, p?.id ?? '—'], [W.role, p?.role ?? '—']]; }
  if (kind === 'field') { const f = c.given.fields.find((/** @type {any} */ x) => x.name === key); return [[W.type, f?.type ?? '—'], [W.required, String(!!f?.required)]]; }
  if (kind === 'variant') { const v = c.then.variants.find((/** @type {any} */ x) => x.id === key); return [[W.cls, v?.classification ?? '—']]; }
  if (kind === 'given') return [[W.contract, c.given.contract]];
  if (kind === 'then') return [[W.contract, c.then.contract]];
  if (kind === 'event') return [[W.id, c.event.id ?? '—']];
  return [[W.intent, c.words?.intent ?? '—']];
}

// ------------------------------------------------------------------ the run

/** The run of a command tried: each step as it went, its end, and the fixture it is held to. @param {any} S @param {any} D */
function runOf(S, D) {
  const W = D.surface.run, r = S.run.result, c = commandOf(S.E, S.run.cap);
  const f = c?.fixtures[0] ?? null;
  const met = f ? r.outcome.id === f.outcome : r.outcome.classification === 'success';
  const strip = `<ol class="strip">${r.steps.map((/** @type {any} */ s, /** @type {number} */ i) => `<li class="rs-${s.result}">${btn(`ran:${s.op}`, { sel: `operation:${s.op}` }, `<i>${i + 1}</i><b>${esc(s.op)}</b><small>${esc(s.result === 'fail' ? s.code ?? '' : s.children.map((/** @type {any} */ x) => x.cap).join(', '))}</small>`, 'rs')}</li>`).join('')}<li class="rs-end ${r.outcome.classification}">${icon(D.engine.kinds.outcomes[r.outcome.classification])}<b>${esc(r.outcome.id)}</b></li></ol>`;
  const say = f ? (met ? W.met : fill(W.unmet, f)) : W.none;
  return `<div class="ac-run"><p class="ac-run-h">${icon('play')}<b>${esc(fill(W.title, { id: S.run.cap }))}</b><span>${esc(f ? `${fill(W.fixture, { n: 1, outcome: f.outcome })} · ${say}` : say)}</span></p>${strip}<p class="ed-note">${icon('info')}${esc(W.simulated)}</p></div>`;
}

// ------------------------------------------------------------------ editors

/** The fixtures a revision puts in place of the ones the command has: each its input and the answer it expects, or null where they stay. @param {any} text */
export function casesIn(text) {
  if (!String(text ?? '').trim()) return null;
  const cases = JSON.parse(String(text)), object = (/** @type {any} */ v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!Array.isArray(cases) || !cases.length || !cases.every((x) => object(x) && object(x.input) && object(x.expected))) throw Error('HOST_CATALOG_FIXTURE_INVALID');
  return cases.map(({ input, expected }) => ({ input, expected }));
}
/** An operator-selected file fills only the current draft's steps and fixtures.
 * The existing editor retains ownership of what is staged. @param {any} S @param {any} D @param {any} file */
export function loadRevision(S, D, file) {
  const key = S.editor?.key, W = D.surface.editors.steps;
  if (S.editor?.id === 'new' && !S.editor.make && !S.publishing) {
    try {
      const { record } = commandFile(file, S, D);
      return { ...S, form: { id: record.id, declaration: file }, toast: D.surface.editors.new.review };
    } catch { return { ...S, toast: D.surface.editors.new.rejected }; }
  }
  if (S.editor?.id !== 'steps' || S.publishing) return S;
  try {
    if (!D.active?.catalogDigest || file?.basis !== D.active.catalogDigest || file.command !== key ||
        !Array.isArray(file.steps) || !file.steps.length || (file.cases !== undefined && !Array.isArray(file.cases))) throw Error('INVALID_REVISION');
    const ports = JSON.stringify(file.steps), cases = file.cases === undefined ? S.form.cases : JSON.stringify(file.cases);
    const query = file.query ?? '';
    if (query) queryInputOf(D.active, key, query);
    casesIn(cases);
    revisedOf(D.active.originals.get(key).document, file.steps, invokedOf(invokesIn(S.form.invokes), publishedFor(D), key));
    return { ...S, form: { ...S.form, ports, cases, query }, toast: fill(W.loaded, { steps: file.steps.length, cases: file.cases?.length ?? 0 }) };
  } catch { return { ...S, toast: W.rejected }; }
}

/** The values an editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} key */
export function formOf(S, D, id, key) {
  const c = key ? commandOf(S.E, key) : null;
  /** @type {Record<string, string>} */
  const who = Object.fromEntries(Object.keys(D.kinds.callers).map((k) => [`who:${k}`, c ? (c.callers.includes(k) ? 'yes' : 'no') : k === 'user' ? 'yes' : 'no']));
  if (id === 'fixture') { const v = S.E.circuits[key ?? '']?.then?.variants ?? []; return { input: '{}', outcome: v.find((/** @type {any} */ x) => x.classification === 'success')?.id ?? v[0]?.id ?? '' }; }
  if (id === 'route') return { method: c?.route?.method ?? D.kinds.methods[0], path: c?.route?.path ?? '', ...who };
  if (id === 'steps') return { ports: JSON.stringify(c?.steps ?? declaredSteps(D, key), null, 1), invokes: JSON.stringify(c?.invokes ?? declaredInvokes(D, key)), cases: c?.cases ? JSON.stringify(c.cases, null, 1) : '' };
  if (id === 'new') return { template: D.kinds.templates[0].id, id: '', target: '', domain: Object.keys(D.kinds.domains)[0], method: D.kinds.methods[0], path: '', ...who };
  return {};
}

/** An object typed as JSON, or null. @param {string} s */
export const objectIn = (s) => { try { const v = JSON.parse(String(s ?? '')); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
/** The callers a form names. @param {any} D @param {any} f */
const callersIn = (D, f) => Object.keys(D.kinds.callers).filter((k) => f[`who:${k}`] === 'yes');
/** Whether a template names the capability its command calls (else its steps are its own). @param {any} t */
export const namesTarget = (t) => String(t?.calls ?? '').includes('{target}');
/**
 * The new command a form stands for, as it would be published. On the live catalogue it is declared by its steps on the step form, and from
 * a template that names no target; else by its request and answer. @param {any} D @param {any} f
 */
function commandInput(D, f) {
  const t = D.kinds.templates.find((/** @type {any} */ x) => x.id === f.template), steps = f.template === 'ports' || (!!t && !namesTarget(t));
  return { template: f.template, id: String(f.id ?? '').trim(), target: String(f.target ?? '').trim(), domain: f.domain,
    method: f.method, path: String(f.path ?? '').trim(), callers: callersIn(D, f), authored: D.liveCatalogue ? authoredOf(f, steps) : null };
}
/** @param {any} D @param {any} f */
export const draftOf = (D, f) => newCommandOf(D, commandInput(D, f));

/** The findings a command would have with an edit's values, before it is staged. @param {any} S @param {any} D @param {any} record @param {any} [circuit] */
function wouldOf(S, D, record, circuit) {
  const E = circuit ? { ...S.E, circuits: { ...S.E.circuits, [record.id]: circuit }, commands: [...S.E.commands.filter((/** @type {any} */ c) => c.id !== record.id), record] } : { ...S.E, commands: S.E.commands.map((/** @type {any} */ c) => (c.id === record.id ? record : c)) };
  return findingsOfCommand(E, record, D).filter((f) => f.rule.refuses || f.rule.id === 'callers-none');
}

/** The refusals an edit would meet, drawn in its editor. @param {any} D @param {any[]} would */
const wouldList = (D, would) => (would.length ? `<ul class="ac-would">${would.map((f) => `<li class="sev-${f.rule.severity}">${icon(D.checks.severity[f.rule.severity].glyph)}<b>${esc(f.rule.refuses ?? f.rule.short)}</b><span>${esc(f.rule.title)}${f.what.length ? ` · ${esc(f.what.join(', '))}` : ''}</span></li>`).join('')}</ul>` : '');

/** The editor's foot. @param {any} D @param {string} word @param {boolean} off @param {boolean} [danger] */
const foot = (D, word, off, danger = false) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn('ok', { commit: true }, `${icon(danger ? 'archive' : 'check')}<span>${esc(word)}</span>`, `act primary${danger ? ' danger' : ''}`, off)}</div>`;

/**
 * The editor open. A New command editor can carry more before its foot (a consumer's make, its fixtures), and more it waits for before OK.
 * @param {any} S @param {any} D @param {{ html: string, off: boolean }} [more]
 */
export function editorOf(S, D, more = { html: '', off: false }) {
  const W = D.surface.editors, ed = S.editor, f = S.form ?? {}, K = D.kinds;
  const h = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const who = (/** @type {string} */ label) => `<div class="fld"><span>${esc(label)}</span><div class="opts">${Object.entries(K.callers).map(([k, v]) => btn(`opt:who:${k}`, { opt: { name: `who:${k}`, value: f[`who:${k}`] === 'yes' ? 'no' : 'yes' } }, `${icon(/** @type {any} */ (v).glyph)}<span>${esc(/** @type {any} */ (v).word)}</span>`, `opt${f[`who:${k}`] === 'yes' ? ' on' : ''}`)).join('')}</div></div>`;
  const method = `<div class="fld"><span>${esc(W.route.method)}</span>${choices(S, 'method', K.methods.map((/** @type {string} */ m) => ({ value: m, word: m })))}</div>`;
  /** @type {string[]} */
  const body = [];
  if (ed.id === 'fixture') {
    const circ = S.E.circuits[ed.key];
    body.push(h(fill(W.fixture.title, { id: ed.key }), 'fixture'), `<p class="ed-note">${esc(fill(W.fixture.note, { fields: (circ?.given?.fields ?? []).map((/** @type {any} */ x) => `${x.name}${x.required ? '*' : ''}`).join(', ') || circ?.given?.contract || '—' }))}</p>`);
    body.push(input(S, 'input', W.fixture.input, { ...jsonIn(D), area: true, hint: W.fixture.inputHint }));
    if (D.liveCatalogue) body.push(input(S, 'expected', W.fixture.expected, { ...jsonIn(D), area: true, hint: W.fixture.expectedHint }));
    else body.push(`<div class="fld"><span>${esc(W.fixture.outcome)}</span>${choices(S, 'outcome', (circ?.then?.variants ?? []).map((/** @type {any} */ v) => ({ value: v.id, word: v.id, glyph: D.engine.kinds.outcomes[v.classification] })))}</div>`);
    const need = (circ?.given?.fields ?? []).filter((/** @type {any} */ x) => x.required).map((/** @type {any} */ x) => x.name);
    const o = objectIn(f.input);
    // Off the live catalogue the circuit's SEJ is worked out on the fixture typed, its call answered as its template's trial says; the live
    // catalogue's fixture is held to the answer the person expects, and nothing is simulated.
    const trial = circ && !D.liveCatalogue ? trialOfCircuit(D, circ) : null;
    if (trial) body.push(sejOf(D, { program: programOfCircuit(circ), input: o ?? {}, answers: trial.answers, handed: templateOf(D, circ).handed }));
    body.push(foot(D, W.fixture.ok, !o || (D.liveCatalogue ? !objectIn(f.expected) : !f.outcome) || need.some((/** @type {string} */ n) => o[n] === undefined || o[n] === '')));
  } else if (ed.id === 'route') {
    const c = commandOf(S.E, ed.key);
    const record = { ...c, route: String(f.path ?? '').trim() ? { method: f.method, path: String(f.path).trim() } : null, callers: callersIn(D, f) };
    body.push(h(fill(W.route.title, { id: ed.key }), 'route'), `<p class="ed-note">${esc(W.route.note)}</p>`, method, input(S, 'path', W.route.path, { mono: true, hint: W.route.pathHint }), who(W.route.callers), wouldList(D, wouldOf(S, D, record)));
    body.push(foot(D, W.route.ok, routeKey(record.route) === routeKey(c.route) && record.callers.join() === c.callers.join()));
  } else if (ed.id === 'steps') {
    // The steps as published or staged, revised as JSON: each step's name, platform and configuration, checked as Publish rebuilds the document.
    const cmd = commandOf(S.E, ed.key), was = cmd.steps ?? declaredSteps(D, ed.key), wasInvokes = cmd.invokes ?? declaredInvokes(D, ed.key);
    let steps = null, invokes = null, cases = null, error = '';
    try {
      steps = JSON.parse(String(f.ports ?? ''));
      invokes = invokesIn(f.invokes);
      cases = casesIn(f.cases);
      if (f.query) queryInputOf(D.active, ed.key, f.query);
      revisedOf(D.active.originals.get(ed.key).document, steps, invokedOf(invokes, publishedFor(D), ed.key));
    } catch (e) {
      steps = null;
      error = fill(W.steps.invalid, { code: e instanceof SyntaxError ? 'JSON_INVALID' : /** @type {Error} */ (e).message });
    }
    // Tokenising a multi-megabyte declaration on every edit can lock up the tab.
    const jsonField = (/** @type {string} */ name) => (f[name]?.length > 64000 ? { mono: true } : jsonIn(D));
    if (D.liveCatalogue) body.push(`<button type="button" class="act" data-export-basis>${esc(W.steps.exportBasis)}</button><label class="fld"><span>${esc(W.steps.load)}</span><input type="file" data-steps-file accept=".json,application/json"></label>`);
    body.push(h(fill(W.steps.title, { id: ed.key }), 'assembly'), `<p class="ed-note">${esc(W.steps.note)}</p>`, input(S, 'ports', W.steps.ports, { ...jsonField('ports'), area: true, hint: W.steps.portsHint }));
    body.push(input(S, 'invokes', W.steps.invokes, { ...jsonIn(D), hint: W.steps.invokesHint }));
    body.push(input(S, 'cases', W.steps.cases, { ...jsonField('cases'), area: true, hint: W.steps.casesHint }));
    if (f.query) body.push(`<p class="ed-note">${esc(W.new.routeInput)} · ${esc(f.query)} ← $query.${esc(f.query)}</p>`);
    if (error) body.push(`<p class="ed-note" role="alert">${esc(error)}</p>`);
    body.push(foot(D, W.steps.ok, !steps || (JSON.stringify(steps) === JSON.stringify(was) && JSON.stringify(invokes) === JSON.stringify(wasInvokes) && JSON.stringify(cases) === JSON.stringify(cmd.cases ?? null))));
  } else if (ed.id === 'retire') {
    body.push(h(fill(W.retire.title, { id: ed.key }), 'archive'), `<p class="ed-note">${esc(W.retire.note)}</p>`, foot(D, W.retire.ok, false, true));
  } else if (ed.id === 'new' && f.declaration) {
    const { document: doc, digest, fixtures, basis } = f.declaration;
    let draft;
    try { draft = commandFile(f.declaration, S, D); }
    catch { body.push(`<p role="alert">${esc(W.new.rejected)}</p>`); }
    const findings = draft ? wouldOf(S, D, draft.record, draft.circuit) : [];
    const inspect = f.inspectCommand === 'yes';
    body.push(h(doc.capabilityId, 'assembly'), `<p class="ed-note">${esc(draft?.record.meaning ?? '')}</p>`,
      `<p class="ed-note">${esc(fill(W.new.summary, { n: doc.graphSource.scenarios.length, f: fixtures.length }))}</p>`,
      `<p class="ed-note">${esc(W.new.digest)} <code>${esc(digest)}</code></p>`,
      `<p class="ed-note">${esc(W.new.basis)} <code>${esc(basis)}</code></p>`,
      btn('inspect-command', { opt: { name: 'inspectCommand', value: inspect ? 'no' : 'yes' } },
        esc(inspect ? W.new.hide : W.new.inspect), 'act ghost'),
      inspect ? codeOf(D.languages, { document: doc, fixtures }) : '',
      wouldList(D, findings), foot(D, W.new.ok, !draft || findings.some(f => f.rule.refuses) || !!S.publishing));
  } else if (ed.id === 'new') {
    const q = String(f.target ?? '').trim();
    const pick = q && !D.estate.includes(q) ? D.estate.filter((/** @type {string} */ x) => x.includes(q)).slice(0, D.look.lens.most) : [];
    const id = String(f.id ?? '').trim();
    const okId = /^[a-z][a-z0-9-]*$/.test(id) && !S.E.commands.some((/** @type {any} */ c) => c.id === id) && !S.E.circuits[id];
    const templates = D.liveCatalogue ? [...K.templates, { id: 'ports', word: W.new.portsTitle, glyph: 'assembly', calls: '', about: W.new.portsAbout }] : K.templates;
    const tpl = templates.find((/** @type {any} */ x) => x.id === f.template) ?? K.templates[0], named = namesTarget(tpl);
    let draft = null, error = '';
    if (okId && (q || !named)) {
      try {
        const next = draftOf(D, f);
        if (D.liveCatalogue) operationOf(next.record, null, next.circuit.authored.routeInput);
        draft = next;
      } catch (e) {
        error = fill(W.new.invalid, { code: e instanceof SyntaxError ? 'JSON_INVALID' : /** @type {Error} */ (e).message });
      }
    }
    body.push(h(W.new.title, 'plus'), `<p class="ed-note">${esc(W.new.note)}</p>`);
    if (D.liveCatalogue && !ed.make) body.push(`<label class="fld"><span>${esc(W.new.load)}</span><input type="file" data-steps-file accept=".json,application/json"></label>`);
    body.push(`<div class="fld"><span>${esc(W.new.template)}</span>${choices(S, 'template', templates.map((/** @type {any} */ x) => ({ value: x.id, word: x.word, glyph: x.glyph })))}</div>`, `<p class="ed-note">${esc(tpl.about)}</p>`);
    body.push(input(S, 'id', W.new.id, { mono: true, hint: W.new.idHint }));
    if (named) body.push(input(S, 'target', W.new.target, { mono: true, hint: W.new.targetHint }));
    if (named && pick.length) body.push(`<div class="opts ac-pick">${pick.map((/** @type {string} */ x) => btn(`opt:target:${x}`, { opt: { name: 'target', value: x } }, `${icon('cube')}<span>${esc(x)}</span>`, 'opt')).join('')}</div>`);
    if (!D.liveCatalogue) body.push(`<div class="fld"><span>${esc(W.new.domain)}</span>${choices(S, 'domain', Object.entries(K.domains).map(([value, v]) => ({ value, word: /** @type {any} */ (v).word, glyph: /** @type {any} */ (v).glyph })))}</div>`);
    body.push(method, input(S, 'path', W.new.path, { mono: true, hint: W.new.pathHint }), who(W.new.callers));
    if (D.liveCatalogue) {
      body.push(input(S, 'meaning', W.new.meaning, { hint: W.new.meaningHint }), input(S, 'output', W.new.output, { mono: true, hint: W.new.outputHint }));
      body.push(input(S, 'routeMeaning', W.new.routeMeaning, { hint: W.new.routeMeaningHint }), input(S, 'telemetry', W.new.telemetry, { mono: true, hint: W.new.telemetryHint }));
      for (const field of named ? ['routeInput', 'request', 'answer'] : ['routeInput', 'ports', 'invokes']) body.push(input(S, field, W.new[field], { ...jsonIn(D), area: true, hint: W.new[field + 'Hint'] }));
    }
    if (draft?.source) {
      // A template kept as SEJ: what the last thing typed or chosen did to the new command's source, by the one engine's strip (its source
      // before it, against now). On the live catalogue no example is worked out: the template's examples are the design's, not the person's.
      const was = (() => { try { const w = JSON.parse(f['#was'] ?? 'null'); return w && K.templates.some((/** @type {any} */ t) => t.id === w.template) ? newCommandOf(D, { template: w.template, id: String(w.id ?? '').trim(), target: String(w.target ?? '').trim(), domain: f.domain, method: f.method, path: '', callers: [] }).source : null; } catch { return null; } })();
      const shown = (/** @type {any} */ x) => (D.liveCatalogue ? { ...x, examples: [] } : x);
      // Its feature spec, written from its template and what is typed, beside the SEJ the template creates.
      body.push(specHtmlOf(D, draft.source.feature), findingsHtmlOf(D, { id: draft.record.id }, draft.source));
      body.push(`<div class="fld sej" data-sej>${stripsOf(D, was ? { [draft.record.id]: shown(was) } : {}, { [draft.record.id]: shown(draft.source) })}</div>`);
    }
    if (error) body.push(`<p class="ed-note" role="alert">${esc(error)}</p>`);
    const would = draft ? wouldOf(S, D, draft.record, draft.circuit) : [];
    if (would.length) body.push(`<p class="ed-note">${icon('alert')}${esc(W.new.found)}</p>`, wouldList(D, would));
    if (D.readingActive) body.push(`<p class="ed-note" role="status">${esc(D.surface.catalogue.page.commands)}</p>`);
    body.push(more.html, foot(D, W.new.ok, !draft || more.off || !!D.readingActive));
  }
  return `<div class="editor" data-editor="${esc(ed.id)}">${body.join('')}${ed.key ? specLinkOf(S, D, specOf(S, D, ed.key)) : ''}</div>`;
}

/** The edits a commit makes, and what is open after it. @param {any} S @param {any} D @returns {{ edits: any[], add: any, sel: string | null }} */
export function commitOf(S, D) {
  const ed = S.editor, f = S.form ?? {};
  if (ed.id === 'fixture') {
    const c = commandOf(S.E, ed.key);
    return { edits: [{ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'fixtures', value: [...c.fixtures, { input: objectIn(f.input), expected: objectIn(f.expected), outcome: D.liveCatalogue ? JSON.stringify(objectIn(f.expected)) : f.outcome }] }], add: null, sel: S.sel };
  }
  if (ed.id === 'route') {
    const c = commandOf(S.E, ed.key);
    const route = String(f.path ?? '').trim() ? { method: f.method, path: String(f.path).trim() } : null, callers = callersIn(D, f);
    const edits = [];
    if (routeKey(route) !== routeKey(c.route)) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'route', value: route });
    if ([...callers].sort().join() !== [...c.callers].sort().join()) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'callers', value: callers });
    return { edits, add: null, sel: S.sel };
  }
  if (ed.id === 'steps') {
    // Each of the steps, what the command invokes and the fixtures that replace its own, staged when it changes.
    const cmd = commandOf(S.E, ed.key), steps = JSON.parse(String(f.ports)), invokes = invokesIn(f.invokes);
    const edits = [];
    if (JSON.stringify(steps) !== JSON.stringify(cmd.steps ?? declaredSteps(D, ed.key))) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'steps', value: steps });
    if (f.query && f.query !== cmd.query) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'query', value: f.query });
    if (JSON.stringify(invokes) !== JSON.stringify(cmd.invokes ?? declaredInvokes(D, ed.key))) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'invokes', value: invokes });
    const cases = casesIn(f.cases);
    if (JSON.stringify(cases) !== JSON.stringify(cmd.cases ?? null)) edits.push({ verb: 'set', cap: ed.key, kind: 'command', key: ed.key, field: 'cases', value: cases });
    return { edits, add: null, sel: S.sel };
  }
  if (ed.id === 'retire') return { edits: [{ verb: 'remove', cap: ed.key, kind: 'command', key: ed.key }], add: null, sel: S.sel };
  if (ed.id === 'new' && f.declaration) {
    const draft = commandFile(f.declaration, S, D);
    return { edits: [], add: { draft }, sel: 'command:' + draft.record.id };
  }
  if (ed.id === 'new') { const id = String(f.id).trim(); return { edits: [], add: commandInput(D, f), sel: `command:${id}` }; }
  return { edits: [], add: null, sel: S.sel };
}

// ------------------------------------------------------------------ the change set

/** Every staged change, by command, what would refuse its activation, and Publish; then the engineering changes, each applied on its own. @param {any} S @param {any} D */
export function changesOf(S, D) {
  const W = D.surface.changes, V = D.surface.verbs;
  const caps = [...new Set(S.changes.map((/** @type {any} */ ch) => ch.cap))];
  const found = findingsOf(S.E, D);
  const refusing = found.filter((f) => f.rule.refuses && caps.includes(f.key));
  /** @param {any} v @returns {string} */
  const brief = (v) => (v == null ? '—' : Array.isArray(v) ? (v.length ? v.map((x) => (x && typeof x === 'object' ? x.outcome ?? x.id ?? x.name ?? '…' : String(x))).join(', ') : '—') : typeof v === 'object' ? (v.method ? routeKey(v) : v.route !== undefined ? `${routeKey(v.route) ?? fill(D.surface.catalogue.runs, D.kinds.admission)} · ${v.calls?.join(', ') ?? ''}` : v.id ?? '…') : String(v));
  const groups = caps.map((cap) => {
    const rows = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap).map((/** @type {any} */ ch) => `<li class="cs-row v-${ch.verb}">${btn(`change:${ch.id}`, { sel: `command:${cap}` }, `${icon(V[ch.verb].glyph)}<b>${esc(V[ch.verb].word)}${ch.field ? ` · ${esc(D.surface.fields[ch.field] ?? ch.field)}` : ''}</b>`, 'cs-at')}<span class="cs-diff"><s>${esc(cut(brief(ch.field === 'steps' && ch.before == null ? declaredSteps(D, cap) : ch.before), 160, 11))}</s>${icon('arrow-right')}<ins>${esc(cut(brief(ch.after), 160, 11))}</ins></span></li>`).join('');
    return `<li class="cs-cap"><h4>${icon(D.kinds.kinds.command.glyph)}${esc(cap)}</h4><ul>${rows}</ul>${specLinkOf(S, D, specOf(S, D, cap))}${findingsHtmlOf(D, { id: cap }, S.sources?.[cap])}</li>`;
  });
  // The foundations staged, each an addition to a contract a consumer's need asked for, each a link to that need.
  const Wc = D.surface.consumer.changes;
  const fz = S.found.map((/** @type {string} */ id) => { const C = /** @type {any} */ (Object.values(D.consumers).find((/** @type {any} */ c) => c.makes.some((/** @type {any} */ m) => m.id === id))); const m = C.makes.find((/** @type {any} */ x) => x.id === id); return `<li class="cs-row v-add">${btn(`change:found:${id}`, { consumer: C.id, sel: `need:${m.meets[0]}` }, `${icon(V.add.glyph)}<b>${esc(V.add.word)} · ${esc(m.word)}</b>`, 'cs-at')}<span class="cs-diff"><ins>${esc(fill(Wc.row, { contract: C.contracts[m.contract].word }))}</ins></span></li>`; });
  if (fz.length) groups.push(`<li class="cs-cap"><h4>${icon(Wc.glyph)}${esc(Wc.word)}</h4><ul>${fz.join('')}</ul></li>`);
  // The capabilities staged to be declared, each a link to the command it serves.
  const Wd = D.surface.consumer.declare;
  const dz = S.decl.map((/** @type {string} */ id) => { const dec = declOf(D, id); return `<li class="cs-row v-add">${btn(`change:declared:${id}`, { sel: `command:${dec.command}` }, `${icon(V.add.glyph)}<b>${esc(V.add.word)} · ${esc(id)}</b>`, 'cs-at')}<span class="cs-diff"><ins>${esc(fill(Wd.row, { digest: short(digestOf(dec)), command: dec.command }))}</ins></span>${specLinkOf(S, D, dec.source.feature)}${findingsHtmlOf(D, dec)}</li>`; });
  if (dz.length) groups.push(`<li class="cs-cap"><h4>${icon(Wd.glyph)}${esc(Wd.word)}</h4><ul>${dz.join('')}</ul></li>`);
  const staged = S.changes.length + S.found.length + S.decl.length;
  const live_ = S.E.commands.filter(live);
  const checks = [
    ...(D.active && S.basis && S.basis !== D.active.catalogDigest ? [{ ok: false, word: D.surface.catalogue.page.stale }] : []),
    ...(D.readingActive || D.readingLatest ? [{ ok: false, word: D.surface.catalogue.page.reading }]
      : D.liveCatalogue && !D.active ? [{ ok: false, word: fill(D.surface.catalogue.page.publishUnavailable, { code: D.readFailure }) }] : []),
    ...(refusing.length ? refusing.map((f) => ({ ok: false, word: fill(W.refusing, { code: f.rule.refuses, id: f.key, title: f.rule.title }) })) : [{ ok: true, word: W.none }]),
    { ok: live_.every((/** @type {any} */ c) => c.fixtures.length), word: fill(W.fixtures, { n: live_.filter((/** @type {any} */ c) => c.fixtures.length).length, of: live_.length }) },
  ];
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('proposal')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(staged ? fill(W.sub, { n: staged, m: caps.length }) : S.X.staged.length ? W.engOnly : W.empty)}</p></div><div class="chips">${D.liveCatalogue && staged ? btn('changes:discard', { discard: true }, esc(D.surface.catalogue.page.discard), 'act ghost', !!S.publishing) : ''}${btn('changes:publish', { act: 'publish' }, `${icon('publish')}<span>${esc(W.publish)}</span>`, 'act primary', !publishableOf(S, D) || refusing.length > 0 || !!S.publishing || (D.liveCatalogue && (!D.active || (S.basis && S.basis !== D.active.catalogDigest))))}</div></header>${staged || !S.X.staged.length ? `<div class="cs"><ul class="cs-list">${groups.join('')}</ul><ul class="cs-checks">${checks.map((k) => `<li class="${k.ok ? 'ok' : 'no'}">${icon(k.ok ? 'check-circle' : 'alert')}<span>${esc(k.word)}</span></li>`).join('')}<li class="note">${icon('info')}<span>${esc(W.how)}</span></li></ul></div>` : ''}${engChangesOf(S, D)}</section>`;
}

// ------------------------------------------------------------------ popups

/** The popup a part of the catalogue opens on hover or focus. @param {any} S @param {any} D @param {string} t */
export function catalogPopupOf(S, D, t) {
  const W = D.surface.popup, K = D.kinds, C = D.catalogue;
  const { kind, key } = partOf(t);
  /** @type {[string, string][]} */
  const rows = [];
  let title = key ?? '', g = 'catalog', open = W.open, pic = '';
  const found = kind === 'command' ? findingsOf(S.E, D).filter((f) => f.key === key) : [];
  if (kind === 'op') { const c = S.E.circuits[key ?? '']; g = D.engine.kinds.kinds.capability.glyph; rows.push([W.intent, cut(c?.words?.intent ?? '', 300, 10)], [W.steps, String((c?.operations ?? []).length)]); open = W.openCircuit; }
  else if (kind === 'gen') { const x = genOf(S, key); const st = K.states[stateOf(S, x)]; g = st.glyph; rows.push([W.state, st.word], [W.commands, x.commands ? String(x.commands.length) : D.surface.catalogue.unread], [W.changed, [...(x.added ?? []).map((/** @type {string} */ a) => `+ ${a}`), ...(x.revised ?? []).map((/** @type {string} */ a) => `~ ${a}`), ...(x.retired ?? []).map((/** @type {string} */ a) => `− ${a}`)].join('\n') || '—'], [W.digest, x.digest]); }
  else if (kind === 'command') { const c = commandOf(S.E, key), sp = specOf(S, D, key); g = K.kinds.command.glyph; if (sp) rows.push([W.meaning, cut(toolOfFeature(sp).description, 300, 10)]); rows.push([W.route, c.route ? routeKey(c.route) : fill(D.surface.catalogue.runs, K.admission)], [W.operation, operationWord(D, c.route)], [W.callers, c.callers.map((/** @type {string} */ w) => K.callers[w]?.word ?? w).join(', ') || '—'], [W.fixtures, c.listed ? D.surface.catalogue.unread : String(c.fixtures.length)], [W.calls, c.listed ? D.surface.catalogue.unread : c.calls.join(', ') || '—'], [W.document, short(c.document.digest)]); }
  else if (kind === 'domain') { const dw = K.domains[key ?? '']; title = dw?.word ?? key; g = dw?.glyph ?? 'route'; rows.push([W.commands, String(S.E.commands.filter((/** @type {any} */ c) => c.domain === key).length)]); }
  else if (kind === 'host') { const w = D.surface.catalogue.host[key ?? '']; title = w.word; g = w.glyph; pic = picHtml(D, w.art, w.glyph); rows.push([W.meaning, C.host?.origin ?? D.surface.catalogue.unread]); if (w.art) rows.push([W.pictured, artWord(D, w.art)]); }
  else if (kind === 'area') { const A = areaOf(D, key ?? ''); title = A.word; g = A.glyph; pic = picHtml(D, A.art, A.glyph); rows.push([W.meaning, cut(A.about, 1200, 10)], [W.holds, areaFactsOf(S, D, A.id).line]); if (A.art) rows.push([W.pictured, artWord(D, A.art)]); }
  else if (kind === 'consumer') { const X = D.consumers[key ?? '']; title = X?.word ?? key; g = X?.glyph ?? 'chat'; rows.push([W.meaning, cut(X?.about ?? '', 900, 10)]); }
  else if (kind === 'boot') { const b = C.bootstrap?.find((/** @type {any} */ x) => x.id === key); g = 'lock'; if (b) rows.push([W.routes, b.routes == null ? D.surface.catalogue.unread : b.routes.map(routeKey).join('\n') || '—'], [W.meaning, b.meaning == null ? D.surface.catalogue.unread : cut(b.meaning, 300, 10)]); }
  return `<b>${pic || icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${found.map((f) => `<p class="sev-${f.rule.severity}">${icon(D.checks.severity[f.rule.severity].glyph)}${esc(f.rule.title)}${f.what.length ? ` · ${esc(f.what.join(', '))}` : ''}</p>`).join('')}<em>${esc(open)}</em>`;
}
