// @ts-check
/**
 * The source the kernels compile, as an editor: its scenarios drawn as a graph with the transitions between them, every member of the bundle,
 * and a raw editor for every part, the whole member or the one part, checked as it is typed against the kernel's own schema (data/kernel/) and
 * the 44 contract keywords, so anything the kernels admit can be written before a guided control exists for it. The guided editors and these
 * write the same document: a part of the lane is the circuit's own, a member beyond it is held on the circuit as authored. Returns markup and
 * the edits a save makes. Every word is data (surface.json `source`).
 */
import { checkMember, checkOperation, kernelFindingsOf, kernelSchemaHeld, MEMBERS, sourceOf } from './source.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { itemOf } from './model.js';
import { btn, foot, icon, input, needsLineOf } from './lens.js';
import { configurationOf } from '../../sej/js/declaration.js';
import { keywordsOutside, validate } from '../../sej/js/schema.js';
import { capabilityNeedsOf } from './needs.js';
/** The parts of the lane a raw editor opens on, and what each holds. */
export const RAW_KINDS = ['field', 'operation', 'event', 'variant', 'then'];

/** A part's raw JSON as the kernels read it. @param {any} S @param {any} D @param {string} kind @param {string | null} key */
export function rawValueOf(S, D, kind, key) {
  const c = S.E.circuits[S.cap];
  if (kind === 'field') { const f = itemOf(S.E, S.cap, 'field', key, D); return { type: D.kinds.types[f.type]?.json ?? undefined, ...(f.schema ?? {}) }; }
  if (kind === 'operation') {
    const o = itemOf(S.E, S.cap, 'operation', key, D);
    const slot = (c.slots ?? []).find((/** @type {any} */ s) => s.id === o.slot);
    return { operation: { operationId: `${S.cap}.${o.name}`, kind: o.kernel?.kind ?? 'invoke-port', ...(o.kernel?.kind && o.kernel.kind !== 'invoke-port' ? {} : { portId: o.slot }), ...Object.fromEntries(Object.entries(o.kernel ?? {}).filter(([n]) => n !== 'kind')) }, binding: { portId: o.slot, platformCapabilityId: slot?.platform ?? null, configuration: configurationOf(S.E, D, S.cap, o) } };
  }
  if (kind === 'event') return { contract: c.event?.contract ?? `${c.event?.id ?? S.cap}.v1`, schema: c.event?.schema ?? { type: 'object' } };
  if (kind === 'variant') { const v = itemOf(S.E, S.cap, 'variant', key, D); return { id: v.id, classification: v.classification, when: v.when ?? null, schema: v.schema ?? null }; }
  if (kind === 'then') return { contract: c.then?.contract, schema: c.then?.schema ?? {}, members: (c.then?.members ?? []).filter(live).map((/** @type {any} */ m) => ({ name: m.name, from: m.from, ...(m.path ? { path: m.path } : {}) })) };
  return null;
}

/** What is wrong with a part's raw JSON, the way the kernels judge it. @param {any} D @param {string} kind @param {any} v @returns {{at: string, message: string}[]} */
export function rawErrorsOf(D, kind, v) {
  const K = D.kernel, files = D.kernelSchemas ?? {};
  const kw = (/** @type {any} */ s, /** @type {string} */ at) => (s && typeof s === 'object' ? keywordsOutside(s, D.needs.jsonSchema).map((x) => ({ at: `${at}${x.at === '/' ? '' : x.at}`, message: fill(D.surface.source.raw.keyword, { keyword: x.keyword }) })) : []);
  if (kind === 'field') return v && typeof v === 'object' && !Array.isArray(v) ? kw(v, '') : [{ at: '', message: D.surface.source.raw.notObject }];
  if (kind === 'operation') {
    return [
      ...checkOperation(D, 'scenario', v?.operation ?? {}, 0, '/operation'),
      ...(v?.binding && kernelSchemaHeld(D, 'consumer-interface-authority.schema.json') ? validate({ $ref: 'consumer-interface-authority.schema.json#/properties/portBindings/items' }, v.binding, files).map((e) => ({ at: `/binding${e.at}`, message: e.message })) : []),
    ];
  }
  if (kind === 'event') return [...(typeof v?.contract === 'string' && v.contract ? [] : [{ at: '/contract', message: D.surface.source.raw.noContract }]), ...kw(v?.schema, '/schema')];
  if (kind === 'variant') return [...(/^[A-Z][A-Z0-9_]*$/.test(v?.id ?? '') ? [] : [{ at: '/id', message: D.surface.source.raw.badId }]), ...(['success', 'failure'].includes(v?.classification) ? [] : [{ at: '/classification', message: D.surface.source.raw.badClass }]), ...kw(v?.schema, '/schema')];
  if (kind === 'then') return [...kw(v?.schema, '/schema'), ...(Array.isArray(v?.members) ? [] : [{ at: '/members', message: D.surface.source.raw.notList }])];
  return [];
}

/** The text in the editor, read. @param {string} t */
const parsed = (t) => { try { return { ok: true, v: JSON.parse(t) }; } catch (e) { return { ok: false, v: null, why: /** @type {Error} */ (e).message }; } };

/** The values a raw editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key */
export function rawFormOf(S, D, id, kind, key) {
  if (id === 'raw-member') return { json: JSON.stringify(S.E.circuits[S.cap].bundle?.[key ?? ''] ?? (MEMBERS[key ?? '']?.many ? [] : {}), null, 2) };
  return { json: JSON.stringify(rawValueOf(S, D, kind ?? '', key), null, 2) };
}

/** The raw editors. @param {any} S @param {any} D @returns {string | null} */
export function rawEditorOf(S, D) {
  const ed = S.editor, W = D.surface.source, K0 = D.kernel;
  if (ed?.id !== 'raw' && ed?.id !== 'raw-member') return null;
  const p = parsed(S.form.json ?? '');
  const errors = !p.ok ? [{ at: '', message: fill(W.raw.unreadable, { why: p.why ?? '' }) }] : ed.id === 'raw-member' ? checkMember(D, ed.key, p.v) : rawErrorsOf(D, ed.kind, p.v);
  const title = ed.id === 'raw-member' ? fill(W.raw.member, { member: W.members[ed.key]?.word ?? ed.key }) : fill(W.raw.part, { part: `${D.kinds.kinds[ed.kind]?.label ?? ed.kind}${ed.key ? ` · ${ed.key}` : ''}` });
  const note = ed.id === 'raw-member' ? W.members[ed.key]?.about ?? '' : W.raw.notes[ed.kind] ?? '';
  // What the backend must add for what is typed here: the keywords the kernels don't admit yet.
  const beyond = p.ok ? [...new Set(JSON.stringify(p.v ?? null).match(/"[$A-Za-z]+":/g)?.map((x) => x.slice(1, -2)) ?? [])].filter((k) => D.needs.jsonSchema.includes(k) && !K0.keywords.includes(k)) : [];
  // Where the kernel's own contracts aren't held, each part is judged by its contract keywords alone, and the editor says so.
  const unchecked = Object.keys(D.kernelSchemas ?? {}).length ? '' : `<p class="ed-note">${icon('info')}${esc(W.raw.unchecked)}</p>`;
  const needs = beyond.length ? `<ul class="raw-errors needs">${beyond.map((k) => `<li class="sev-need">${icon('catalog')}<span>${esc(fill(W.raw.need, { keyword: k }))}</span></li>`).join('')}</ul>` : '';
  return `<div class="editor" data-editor="${esc(ed.id)}"><h3>${icon('braces')}${esc(title)}</h3><p class="ed-note">${esc(note)}</p>${input(S, 'json', W.raw.json, { area: true, lang: 'json', L: D.languages, rows: 14 })}${unchecked}${needs}${errors.length ? `<ul class="raw-errors">${errors.slice(0, 12).map((e) => `<li>${icon('alert')}<code>${esc(e.at || '/')}</code><span>${esc(e.message)}</span></li>`).join('')}${errors.length > 12 ? `<li>${esc(fill(W.raw.more, { n: errors.length - 12 }))}</li>` : ''}</ul>` : `<p class="ed-note ok">${icon('check-circle')}${esc(W.raw.holds)}</p>`}${foot(D, W.raw.ok, errors.length > 0)}</div>`;
}

/** The edits a raw editor's save makes: the member as authored, or the part's own fields. @param {any} S @param {any} D @returns {{ edits: any[], sel: string | null }} */
export function rawCommit(S, D) {
  const ed = S.editor, cap = S.cap, v = JSON.parse(S.form.json);
  if (ed.id === 'raw-member') return { edits: [{ verb: 'set', cap, kind: 'capability', field: `bundle.${ed.key}`, value: v }], sel: null };
  const sel = ed.key ? `${ed.kind}:${ed.key}` : ed.kind;
  if (ed.kind === 'field') {
    const type = Object.entries(D.kinds.types).find(([n, t]) => (v.enum ? n === 'enum' : 'const' in v ? n === 'const' : /** @type {any} */ (t).json && /** @type {any} */ (t).json === v.type))?.[0] ?? 'any';
    const { type: _t, ...schema } = v;
    return { edits: [{ verb: 'set', cap, kind: 'field', key: ed.key, field: 'type', value: type }, { verb: 'set', cap, kind: 'field', key: ed.key, field: 'schema', value: schema }], sel };
  }
  if (ed.kind === 'operation') {
    const { operationId: _i, portId: _p, ...kernel } = v.operation ?? {};
    const edits = [{ verb: 'set', cap, kind: 'operation', key: ed.key, field: 'kernel', value: kernel }];
    // A binding read from the estate is held as its opening; it is written back only when it was changed here.
    const shown = rawValueOf(S, D, 'operation', ed.key)?.binding?.configuration;
    if (v.binding?.configuration && JSON.stringify(v.binding.configuration) !== JSON.stringify(shown)) edits.push({ verb: 'set', cap, kind: 'operation', key: ed.key, field: 'configuration', value: v.binding.configuration }, { verb: 'set', cap, kind: 'operation', key: ed.key, field: 'binding', value: JSON.stringify(v.binding.configuration) });
    return { edits, sel };
  }
  if (ed.kind === 'event') return { edits: [{ verb: 'set', cap, kind: 'event', field: 'contract', value: v.contract }, { verb: 'set', cap, kind: 'event', field: 'schema', value: v.schema }], sel };
  if (ed.kind === 'variant') return { edits: ['classification', 'when', 'schema'].map((f) => ({ verb: 'set', cap, kind: 'variant', key: ed.key, field: f, value: v[f] ?? null })), sel };
  if (ed.kind === 'then') return { edits: [{ verb: 'set', cap, kind: 'then', field: 'schema', value: v.schema }, { verb: 'set', cap, kind: 'then', field: 'members', value: v.members }], sel };
  return { edits: [], sel };
}

/**
 * The capability's scenarios as a graph: each scenario a box in the column of its distance from the root, each transition an arrow named by
 * its topology kind and the variant it selects. The root's own lane is the blueprint above.
 * @param {any} s the source @param {any} D
 */
function graphOf(s, D, S) {
  const W = D.surface.source.graph, L = D.look.source;
  const ids = s.scenarios.map((/** @type {any} */ x) => x.scenarioId);
  /** @type {Record<string, number>} */
  const depth = { [s.capability.rootScenarioId]: 0 };
  for (let pass = 0; pass < ids.length; pass += 1) for (const t of s.transitions) { const a = t.from?.scenarioId, b = t.to?.scenarioId; if (a in depth && !(b in depth) && ids.includes(b)) depth[b] = depth[a] + 1; }
  let far = Math.max(0, ...Object.values(depth));
  for (const id of ids) if (!(id in depth)) depth[id] = ++far;
  /** @type {Record<number, string[]>} */
  const cols = {};
  for (const id of ids) (cols[depth[id]] ??= []).push(id);
  /** @type {Record<string, {x: number, y: number}>} */
  const at = {};
  for (const [d, list] of Object.entries(cols)) list.forEach((id, i) => { at[id] = { x: L.pad + Number(d) * (L.w + L.gap), y: L.pad + i * (L.h + L.vgap) }; });
  const width = L.pad * 2 + (far + 1) * (L.w + L.gap), height = L.pad * 2 + Math.max(...Object.values(cols).map((x) => x.length)) * (L.h + L.vgap);
  const terminal = new Set(s.scenarios.filter((/** @type {any} */ x) => x.outcome?.terminal).map((/** @type {any} */ x) => x.scenarioId));
  const arrows = s.transitions.filter((/** @type {any} */ t) => at[t.from?.scenarioId] && at[t.to?.scenarioId]).map((/** @type {any} */ t) => {
    const a = at[t.from.scenarioId], b = at[t.to.scenarioId];
    const x1 = a.x + L.w, y1 = a.y + L.h / 2, x2 = b.x, y2 = b.y + L.h / 2;
    const back = x2 <= x1;
    const d = back ? `M${a.x + L.w / 2},${a.y + L.h} C${a.x + L.w / 2},${a.y + L.h + 40} ${b.x + L.w / 2},${b.y + L.h + 40} ${b.x + L.w / 2},${b.y + L.h}` : `M${x1},${y1} C${x1 + L.gap / 2},${y1} ${x2 - L.gap / 2},${y2} ${x2},${y2}`;
    const mx = back ? (a.x + b.x + L.w) / 2 : (x1 + x2) / 2, my = back ? Math.max(a.y, b.y) + L.h + 34 : (y1 + y2) / 2 - 6;
    return `<g class="tr tr-${esc(t.topologyKind ?? 'sequence')}"><path d="${d}" marker-end="url(#src-arrow)"/><text x="${mx}" y="${my}" text-anchor="middle">${esc(`${W.kinds[t.topologyKind ?? 'sequence'] ?? t.topologyKind}${t.selectsVariant ? ` · ${t.selectsVariant}` : ''}`)}</text></g>`;
  }).join('');
  const boxes = ids.map((/** @type {string} */ id) => { const p = at[id]; const root = id === s.capability.rootScenarioId; return `<g class="sc${root ? ' root' : ''}${terminal.has(id) ? ' terminal' : ''}" data-t="scenario:${esc(id)}"${!root && S.E.circuits[id] ? ` data-cmd="${esc(JSON.stringify({ open: id }))}" tabindex="0" role="button"` : ''}><rect x="${p.x}" y="${p.y}" width="${L.w}" height="${L.h}" rx="12"/><text x="${p.x + 14}" y="${p.y + 24}" class="sc-id">${esc(id)}</text><text x="${p.x + 14}" y="${p.y + 44}" class="sc-sub">${esc([root ? W.root : '', terminal.has(id) ? W.terminal : '', fill(W.ops, { n: (s.executionAuthorities.find((/** @type {any} */ e) => e.owningScenarioId === id)?.operations ?? []).length })].filter(Boolean).join(' · '))}</text></g>`; }).join('');
  return `<svg class="src-graph" viewBox="0 0 ${width} ${height + 40}" width="${width}" height="${height + 40}" role="img" aria-label="${esc(W.aria)}"><defs><marker id="src-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>${arrows}${boxes}</svg>`;
}

/** Its source, as the kernels compile it: the scenario graph, every member with its count and its findings, each opening its raw editor. @param {any} S @param {any} D */
export function sourcePanelOf(S, D) {
  const W = D.surface.source, s = sourceOf(S.E, D, S.cap), found = kernelFindingsOf(S.E, D, S.cap);
  const count = (/** @type {string} */ m) => { const v = m === 'portBindings' ? s.interfaceAuthority.portBindings : /** @type {any} */ (s)[m]; return v === undefined ? 0 : Array.isArray(v) ? v.length : Object.keys(v).length; };
  const rows = Object.keys(MEMBERS).map((m) => {
    const mine = found.filter((f) => f.member === m);
    return `<li class="src-m${mine.length ? ' no' : ''}">${btn(`src-edit:${m}`, { raw: m }, `${icon(W.members[m]?.glyph ?? 'braces')}<b>${esc(W.members[m]?.word ?? m)}</b><small>${esc(fill(W.count, { n: count(m) }))}</small>${mine.length ? `<em>${icon('alert')}${esc(fill(W.found, { n: mine.length }))}</em>` : ''}<span class="pop" role="tooltip"><b>${esc(W.members[m]?.word ?? m)}</b><span>${esc(mine.length ? mine.slice(0, 6).map((f) => `${f.at} ${f.message}`).join('\n') : W.members[m]?.about ?? '')}</span></span>`, 'src-at')}</li>`;
  }).join('');
  const txs = (S.E.circuits[S.cap].bundle?.semanticTransformations ?? []).map((/** @type {any} */ t, /** @type {number} */ i) => btn(`src-tx:${i}`, { sejOpen: `tx:${i}` }, `${icon('derive')}<span>${esc(t.id)}</span>`, 'act ghost')).join('');
  const named = `<p class="src-tx">${icon('derive')}<b>${esc(W.named)}</b>${txs}${btn('src-tx-new', { sejOpen: 'tx-new' }, `${icon('plus')}<span>${esc(W.newNamed)}</span>`, 'act')}</p>`;
  const limits = [...D.kernel.unread.map((/** @type {any} */ u) => u.word), fill(W.ceilings, D.kernel.ceilings)];
  return `<section class="lens panel" data-t="source-panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('layers')}</span><div class="lens-title"><h2>${esc(fill(W.title2, { id: S.cap }))}</h2><p>${esc(fill(W.sub, { n: s.scenarios.length, t: s.transitions.length, commit: D.kernel.read.commit }))}</p></div></header><div class="src">${graphOf(s, D, S)}${named}<ul class="src-members">${rows}</ul>${needsLineOf(S, D, capabilityNeedsOf(S, D, S.cap)) || `<p class="cs-needs">${icon('catalog')}${esc(D.surface.needs.none)}</p>`}<ul class="cs-checks"><li class="${found.length ? 'no' : 'ok'}">${icon(found.length ? 'alert' : 'check-circle')}<span>${esc(found.length ? fill(W.findings, { n: found.length }) : W.holds)}</span></li><li class="note">${icon('info')}<span>${esc(fill(W.shown, { list: limits.join('; ') }))}</span></li></ul></div></section>`;
}
