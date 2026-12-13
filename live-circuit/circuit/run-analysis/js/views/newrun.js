// @ts-check
/**
 * New run: start blank, choose a capability from the whole catalogue, or fork a kept run; the declaration and its input contract beside the
 * form, the guided fields and the JSON one document; every setting shown inherited or overridden against its source, a value the source
 * run did not record said to be unknown; the exact request previewed with its digest; then submitted through POST /runs on the person's
 * word, and followed by its own identity: admitted with its run, refused with its code, or with no response, found again by the
 * correlation the page minted. A fork's binding is an SEJ edit: the shared engine's strip draws it, and the fork runs on its synthetic
 * fixture through a kernel, every provider mocked, before anything is admitted. Controls on the live run and a replay keep the request
 * apart from what answered it.
 *
 * Adopted from the run analysis design's js/views/newrun.js and js/control.js as the platform's own. Its departures: nothing is simulated
 * in the page. The capabilities are the circuit catalogue's (`/workspace/circuits`), the declaration and its input contract the circuit
 * read's, the source run the Run document's reads of it; the models a binding can name are the models grain's rows (read-run-grain); a
 * submission is admitted by the API host and answered as it answers; recovery reads find-run-request (N-01); a replay and a control are
 * runs of replay-retained-run and control-run. A source run's input and its operations' model bindings are not served (the run read's
 * probeInput is null on a real run, and N-09 records the bindings), so the form starts from the declaration and says what the source did
 * not record. The design's experiment and saved recipes are not adopted yet.
 *
 *   newrunReadsOf(S, D, t)   the catalogue, the source run's reads, the chosen capability's circuit, the models, a recovery's request
 *   submitOf(S, D, t)        what the form would submit, resolved, with the request exactly as the page sends it and its digest
 *   newrunStep(S, D, t, c)   { mode | set | cap | bind | lose | newIdentity | submit | recover | replay | control | openRun }
 *   admittedStep(S, D, a)    what POST /runs answered for a submission: { key, run?, code?, fields?, request?, lost? }
 *   newrunView(S, D, t)      → { html, rows, complete }
 */
import { icon, btn, field, word, when, pill, toneOf, idOf, jsonHtml } from '../ui.js';
import { readOf, queryOf, pageOf } from '../runs.js';
import { esc } from '../../../sej/js/draw.js';
import { applySejEdits, fixtureRunOf } from '../../../sej/js/from-sej.js';
import { stripOfSources, stripHtmlOf, fixtureHtmlOf } from '../../../sej/js/sej-strip.js';
import { J } from '../../../sej/js/data.js';
import { paintOf } from '../../../agent/js/syntax.js';
import { sha256 } from '../../../api-catalogue/js/sha256.js';
import { layoutCircuit } from '../../../workbench/js/layout.js';
import { drawCircuit } from '../../../workbench/js/draw.js';
import { hostAdmissionOf } from '../../../workbench/js/runs.js';
import { answerOf, runReadsOf, openTab } from '../app.js';
import { inspected, engineOf } from './run.js';
import { worldOf } from '../dock.js';
import { absence } from './absence.js';

/** The five actions, in the order the form offers them. */
export const MODES = ['play', 'replay', 'pinned', 'fork', 'current'];
/** The controls a live run takes, in the order they are offered. */
const CONTROLS = ['cancel', 'stop', 'pause', 'resume', 'retry', 'checkpoint'];
/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.id === id ? f(x) : x)) });

/** The circuit catalogue's read: every capability the estate declares. */
const catalogueRead = () => ({ key: '/workspace/circuits', id: '/workspace/circuits', path: '/workspace/circuits' });
/** A capability's circuit, read as a Run document reads one (app.js runReadsOf). @param {string} cap @param {string | null} namespace */
const circuitRead = (cap, namespace) => { const p = `/workspace/circuits/${encodeURIComponent(cap)}`; return { key: `circuit:${cap}`, id: p, path: p, via: 'circuit', cap, namespace }; };
/** The models a binding can name: every page of the models grain. @param {any} D */
const modelsQuery = (D) => ({ ...queryOf(D, 'all'), grain: 'models' });
/** A recovery's read: the request kept under the correlation the page minted (find-run-request, N-01). @param {any} D @param {string} correlation */
function requestRead(D, correlation) {
  const r = D.commands.catalogue.reads.find((/** @type {any} */ x) => x.as === 'request');
  const path = `${r.route}?${new URLSearchParams({ correlation })}`;
  return { key: path, id: r.id, path };
}
/** A circuit the page has read, or null. @param {any} S @param {string} cap */
const circuitOf = (S, cap) => { const a = answerOf(S, `circuit:${cap}`); return a.state === 'ok' ? a.value : null; };

/** Every page of a grain query until its continuation ends: { reads, rows, whole, stopped }. @param {any} S @param {any} D @param {any} q */
function wholeOf(S, D, q) {
  const reads = [], rows = [];
  let after = null;
  for (;;) {
    const r = readOf(D, { ...q, page: { size: Math.max(...D.look.explorer.pageSizes), pages: 1, after } }, { zone: 'utc' });
    reads.push(r);
    const a = answerOf(S, r.key);
    if (a.state !== 'ok') return { reads, rows, whole: false, stopped: a.state === 'reading' ? null : { ...a, id: r.id, key: r.key } };
    const p = pageOf(D, a.value);
    rows.push(...p.rows);
    if (!p.continuation || !p.rows.length) return { reads, rows, whole: true, stopped: null };
    after = p.continuation;
  }
}

/** @param {any} S @param {any} D @param {any} t */
export function newrunReadsOf(S, D, t) {
  const out = [catalogueRead()];
  if (t.source) { const R = runReadsOf(S, D, { run: t.source }); out.push(R.run, R.row, R.request, R.attempts, ...R.circuits); }
  if (t.cap) out.push(circuitRead(t.cap, null));
  out.push(...wholeOf(S, D, modelsQuery(D)).reads);
  for (const s of t.submitted) if (s.recovering) out.push(requestRead(D, s.correlation));
  return out;
}

/** A text's SHA-256 as hex. @param {string} s */
const hexOf = (s) => sha256(s).replace(/^sha256:/, '');
/** Hex as a version-4 UUID's form. @param {string} h */
const uuidOf = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;

/**
 * What the form would submit, resolved: the capability and its revision, input, pins and correlation, each beside the source's, with the
 * request exactly as the page sends it and its digest. @param {any} S @param {any} D @param {any} t
 */
export function submitOf(S, D, t) {
  const src = t.source ? inspected(S, D, { run: t.source }) : null;
  const cap = t.cap ?? src?.cap ?? null;
  const c = cap ? circuitOf(S, cap) : null;
  // A real run's input is not served (its run read's probeInput is null), so the form starts from nothing the source did not record.
  const srcInput = src?.run?.capability?.probeInput ?? null;
  const text = S.form[`nr:${t.id}`] ?? JSON.stringify(srcInput ?? {}, null, 2);
  /** @type {any} */
  let input = null, parseError = null;
  try { input = JSON.parse(text || '{}'); } catch (e) { parseError = String(/** @type {any} */ (e).message); }
  const current = c?.source?.authority?.version ?? null;
  const srcVersion = src?.r?.version ?? null;
  const version = t.mode === 'current' || !src ? current : srcVersion;
  const pins = { model: S.form[`nr:model:${t.id}`] || src?.row?.model || null, kernel: S.form[`nr:kernel:${t.id}`] || null, harness: S.form[`nr:harness:${t.id}`] || null };
  // The model each operation calls is the kernel's to record (N-09): none is inherited from the source, and the form's choices override it.
  /** @type {Record<string, string>} */
  const overrides = {};
  for (const [op, m] of Object.entries(t.bindings ?? {})) if (m) overrides[op] = /** @type {string} */ (m);
  const ops = (c?.operations ?? []).map((/** @type {any} */ o) => o.name);
  const n = t.submitted.length;
  const correlation = S.form[`nr:corr:${t.id}`] || `corr-${hexOf(`correlation:${t.seed}:${t.id}:${n}`).slice(0, 16)}`;
  const idempotency = t.idem ?? uuidOf(hexOf(`idempotency:${t.seed}:${t.id}:${n}:${t.fresh ?? 0}`));
  const namespace = c?.namespace ?? src?.r?.ns ?? D.commands.catalogue.namespace;
  const body = cap ? {
    ...hostAdmissionOf(cap, namespace, input), ...(version != null ? { version } : {}),
    ...(pins.model || Object.keys(overrides).length ? { pins: { ...(pins.model ? { model: pins.model } : {}), ...(Object.keys(overrides).length ? { bindings: overrides } : {}) } } : {}),
    correlationId: correlation,
  } : null;
  const request = { method: 'POST', path: '/workspace/runs', headers: { 'idempotency-key': idempotency }, body };
  const missing = (c?.given?.fields ?? []).filter((/** @type {any} */ f) => f.required && (input == null || input[f.name] == null || input[f.name] === ''));
  const diff = src ? [
    { k: 'version', from: srcVersion, to: version, unknown: srcVersion == null },
    ...Object.keys({ ...(srcInput ?? {}), ...(input ?? {}) }).map((k) => ({ k: `input.${k}`, from: srcInput?.[k] ?? null, to: input?.[k] ?? null, unknown: srcInput == null })),
    { k: 'model', from: src.row?.model ?? null, to: pins.model, unknown: src.row == null },
    ...Object.keys(overrides).map((op) => ({ k: `binding.${op}`, from: null, to: overrides[op], unknown: true })),
    { k: 'kernel', from: null, to: pins.kernel, unknown: true },
    { k: 'harness', from: null, to: pins.harness, unknown: true },
  ].map((x) => ({ ...x, changed: JSON.stringify(x.from) !== JSON.stringify(x.to) && !(x.unknown && x.to == null) })) : [];
  return { src, cap, c, srcInput, input, parseError, version, current, pins, overrides, ops, correlation, idempotency, body, request, digest: sha256(JSON.stringify(body)), missing, diff };
}

/**
 * The guided fields and the JSON are one document: a value typed into a field (nrf:<tab>:<name>) is written into the request's JSON, typed as
 * the input contract declares it. @param {any} S @param {any} D @param {Record<string, string>} form @param {Record<string, string>} c
 */
export function guidedOf(S, D, form, c) {
  for (const k of Object.keys(c)) {
    const m = /^nrf:([^:]+):(.+)$/.exec(k);
    if (!m) continue;
    const t = S.tabs.find((/** @type {any} */ x) => x.id === m[1]);
    if (!t) continue;
    const sub = submitOf({ ...S, form }, D, t);
    /** @type {any} */
    let input = {};
    try { input = JSON.parse(form[`nr:${t.id}`] ?? JSON.stringify(sub.srcInput ?? {})) ?? {}; } catch { continue; }
    const f = (sub.c?.given?.fields ?? []).find((/** @type {any} */ x) => x.name === m[2]);
    const v = c[k];
    if (v === '') delete input[m[2]];
    else input[m[2]] = f?.type === 'number' || f?.type === 'integer' ? Number(v) : f?.type === 'boolean' ? v === 'true' : f?.type === 'object' || f?.type === 'array' ? (() => { try { return JSON.parse(v); } catch { return v; } })() : v;
    form = { ...form, [`nr:${t.id}`]: JSON.stringify(input, null, 2) };
  }
  return form;
}

/** @param {any} S @param {any} D @param {any} t @param {any} c */
export function newrunStep(S, D, t, c) {
  if (c.mode) return withTab(S, t.id, (x) => ({ ...x, mode: c.mode }));
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  if (c.cap !== undefined) return withTab(S, t.id, (x) => ({ ...x, cap: c.cap, bindings: {} }));
  if (c.bind) return withTab(S, t.id, (x) => ({ ...x, bindings: { ...(x.bindings ?? {}), [c.bind.op]: c.bind.model } }));
  if (c.lose !== undefined) return withTab(S, t.id, (x) => ({ ...x, lose: !!c.lose }));
  if (c.newIdentity) return withTab(S, t.id, (x) => ({ ...x, idem: null, fresh: (x.fresh ?? 0) + 1 }));
  if (c.submit) return submit(S, D, t);
  if (c.openRun) return openTab(S, { kind: 'run', run: c.openRun }, D);
  if (c.recover) return withTab(S, t.id, (x) => ({ ...x, submitted: x.submitted.map((/** @type {any} */ s) => (s.response === 'uncertain' ? { ...s, recovering: true } : s)) }));
  if (c.replay) return ran(S, D, t, 'replay', { runId: t.source }, (x) => ({ ...x, replay: { key: `replay:${t.id}:${t.source}`, asked: S.now } }));
  if (c.control) {
    const live = [...t.submitted].reverse().find((/** @type {any} */ s) => s.run);
    if (!live) return S;
    const n = (t.controls ?? []).length + 1;
    return ran(S, D, t, 'control', { runId: live.run, control: c.control.cmd }, (x) => ({ ...x, controls: [...(x.controls ?? []), { key: `control:${t.id}:${n}`, cmd: c.control.cmd, run: live.run, requested: S.now }] }), `control:${t.id}:${n}`);
  }
  return S;
}

/**
 * A run of one of the page's commands (data/commands.json catalogue runs, by its role), named for the page to admit, and the tab's record of
 * it. @param {any} S @param {any} D @param {any} t @param {string} as @param {any} request @param {(x: any) => any} f @param {string} [key]
 */
function ran(S, D, t, as, request, f, key) {
  const id = D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === as).id;
  const N = withTab(S, t.id, f);
  const k = key ?? `${as}:${t.id}:${request.runId}`;
  return { ...N, send: [...N.send, { key: k, as, id, request }] };
}

/** Submit the form: the request named for the page to send, and the submission kept, waiting for what admission answers. @param {any} S @param {any} D @param {any} t */
function submit(S, D, t) {
  const sub = submitOf(S, D, t);
  if (sub.parseError || !sub.cap) return withTab(S, t.id, (x) => ({ ...x, error: sub.parseError ?? 'choose' }));
  const n = t.submitted.length + 1;
  const key = `submit:${t.id}:${n}`;
  const entry = {
    n, key, correlation: sub.correlation, idempotency: sub.idempotency, requested: S.now, digest: sub.digest, mode: t.mode, response: 'waiting', run: null, request: null,
    lineage: sub.src ? { [t.mode === 'fork' ? 'forkOf' : t.mode === 'pinned' ? 'pinnedFrom' : 'currentFrom']: sub.src.id } : null,
  };
  const N = withTab(S, t.id, (x) => ({ ...x, idem: t.lose ? sub.idempotency : null, lose: false, error: null, submitted: [...x.submitted, entry] }));
  return { ...N, send: [...N.send, { key, as: 'run', tab: t.id, n, request: sub.request, lose: !!t.lose }] };
}

/** What POST /runs answered for a submission: admitted with its run, refused with its code, or no response. @param {any} S @param {any} D @param {any} a */
export function admittedStep(S, D, a) {
  const t = S.tabs.find((/** @type {any} */ x) => x.kind === 'newrun' && x.submitted.some((/** @type {any} */ s) => s.key === a.key));
  if (!t) return S;
  const response = a.lost ? 'uncertain' : a.run ? 'admitted' : a.code ? 'refused' : 'uncertain';
  return withTab(S, t.id, (x) => ({ ...x, submitted: x.submitted.map((/** @type {any} */ s) => (s.key === a.key ? {
    ...s, response, responded: response === 'uncertain' ? null : S.now, run: response === 'admitted' ? a.run : null, request: a.request ?? null,
    refusal: response === 'refused' ? { code: a.code, fields: a.fields ?? [] } : null, deduplicated: !!a.deduplicated,
  } : s)) }));
}

/** What a run of the page's commands answered, kept by the key it was named with. @param {any} S @param {{ key: string, ran: any }} a */
export function ranStep(S, a) { return { ...S, ran: { ...(S.ran ?? {}), [a.key]: { ...a.ran, at: S.now } } }; }

/** A kernel of sej/data/kernels.json the form pins, by its id or its word, case aside. @param {any} S @param {any} t */
function pinnedKernel(S, t) {
  const pin = String(S.form[`nr:kernel:${t.id}`] ?? '').trim().toLowerCase();
  return pin ? J.kernels.kernels.find((/** @type {any} */ k) => k.id === pin || k.word.toLowerCase() === pin)?.id ?? null : null;
}
/**
 * The kernel a fork runs on, as a real run is resolved: the one the form pins, else the one its providers' profiles select, else none, so the
 * first the host keeps. Its circuit stands its providers under it and its fixture run is resolved through it (decision 17).
 * @param {any} S @param {any} t @param {string[]} providers
 */
const forkKernel = (S, t, providers) => pinnedKernel(S, t) ?? providers.map((p) => J.kernels.profiles?.[p]?.kernel).find(Boolean) ?? null;

/** @param {any} S @param {any} D @param {any} t */
export function newrunView(S, D, t) {
  const N = D.surface.newrun;
  const sub = submitOf(S, D, t);
  const out = [`<section class="nr">`];
  // The action, said plainly.
  out.push(`<div class="nr-modes" role="radiogroup" aria-label="${esc(N.modesAria)}">${MODES.map((m) => btn(`mode:${m}`, { mode: m }, `${icon(N.modeGlyphs[m])}<b>${esc(N.modes[m].word)}</b><span>${esc(N.modes[m].does)}</span><em>${esc(N.modes[m].contact)}</em>`, `nr-mode${t.mode === m ? ' on' : ''}`, { role: 'radio', pressed: t.mode === m, off: (m === 'play' || m === 'replay' || m === 'pinned') && !t.source })).join('')}</div>`);
  out.push(`<div class="nr-body"><div class="nr-form">`);
  // Source and capability: the capability found in the circuit catalogue.
  const ca = answerOf(S, catalogueRead().key);
  const caps = ca.state === 'ok' ? (ca.value?.capabilities ?? []).filter((/** @type {any} */ x) => typeof x?.capabilityId === 'string') : [];
  const q = String(S.form[`nr:find:${t.id}`] ?? '').toLowerCase();
  const found = q ? caps.filter((/** @type {any} */ x) => x.capabilityId.toLowerCase().includes(q)).slice(0, 12) : [];
  const version = sub.c?.source?.authority?.version;
  out.push(`<div class="nr-src">${t.source ? `<span>${esc(N.forkOf)}</span>${idOf(D, t.source, { open: { open: { kind: 'run', run: t.source } }, t: 'nr:source' })}${btn('nr:unsource', { set: { source: null, mode: 'current' } }, icon('x'), 'tb icon-only sm', { title: N.clearSource })}` : `<span class="muted">${esc(N.blank)}</span>`}
    <label class="fld"><span>${esc(N.capability)}</span><span class="nr-cap">${sub.cap ? `${icon('cube')}<b>${esc(sub.cap)}</b><em>${esc(word(D, 'newrun.versionIs', { v: sub.version ?? '?', current: version ?? '?' }))}</em>` : `<span class="muted">${esc(N.noCap)}</span>`}</span></label>
    <div class="nr-find">${icon('search')}${field(S, `nr:find:${t.id}`, { hint: ca.state === 'ok' ? word(D, 'newrun.findHint', { n: caps.length }) : '' })}</div>
    ${ca.state === 'ok' ? '' : absence(D, { ...ca, id: catalogueRead().id, key: catalogueRead().key })}
    ${found.length ? `<div class="nr-found">${found.map((/** @type {any} */ x) => btn(`nr:cap:${x.capabilityId}`, { cap: x.capabilityId }, `${icon('cube')}<span>${esc(x.capabilityId)}</span>${x.version != null ? `<em>v${esc(x.version)}</em>` : ''}`, 'tb sm')).join('')}</div>` : ''}</div>`);
  // Guided fields and the JSON: one document.
  const given = sub.c?.given?.fields ?? [];
  const valueOf = (/** @type {string} */ k) => { const v = sub.input?.[k]; return typeof v === 'object' && v != null ? JSON.stringify(v) : v ?? ''; };
  out.push(`<div class="nr-input"><h4>${icon('input-mark')}${esc(N.input)} <em>${esc(sub.c?.given?.contract ?? '')}</em></h4><div class="nr-guided">${given.map((/** @type {any} */ f) => `<label class="fld"><span>${esc(f.name)}${f.required ? ' *' : ''}</span><code>${esc(f.type)}</code><input data-t="field:${esc(f.name)}" data-form="nrf:${esc(t.id)}:${esc(f.name)}" value="${esc(valueOf(f.name))}" class="mono" autocomplete="off" spellcheck="false"></label>`).join('') || `<p class="muted">${esc(N.noFields)}</p>`}</div>
    ${field(S, `nr:${t.id}`, { area: 5, lang: 'json', L: D.languages, hint: '{ }' })}${sub.parseError ? `<p class="note tone-red">${icon('alert')}${esc(sub.parseError)}</p>` : ''}${sub.missing.length ? `<p class="note tone-amber">${icon('alert')}${esc(word(D, 'newrun.missing', { fields: sub.missing.map((/** @type {any} */ f) => f.name).join(', ') }))}</p>` : ''}</div>`);
  // Settings: inherited or overridden, against the source.
  const M = wholeOf(S, D, modelsQuery(D));
  out.push(`<div class="nr-set"><h4>${icon('sliders')}${esc(N.settings)}</h4><div class="nr-grid">
    <label class="fld"><span>${esc(N.model)}</span>${field(S, `nr:model:${t.id}`, { hint: sub.src?.row?.model ?? N.inherited })}</label>
    <label class="fld"><span>${esc(N.kernel)}</span>${field(S, `nr:kernel:${t.id}`, { hint: N.inherited })}</label>
    <label class="fld"><span>${esc(N.harness)}</span>${field(S, `nr:harness:${t.id}`, { hint: N.none })}</label>
    <label class="fld"><span>${esc(N.timeout)}</span>${field(S, `nr:timeout:${t.id}`, { hint: N.noTimeout })}</label>
    <label class="fld"><span>${esc(N.correlation)}</span>${field(S, `nr:corr:${t.id}`, { hint: sub.correlation, mono: true })}</label></div>
    ${sub.ops.length ? `<div class="nr-bind"><h5>${icon('plug')}${esc(N.bindings)} <em>${esc(N.bindingsHint)}</em></h5>${M.whole ? '' : M.stopped ? absence(D, M.stopped) : absence(D, { state: 'reading' })}${sub.ops.map((/** @type {string} */ op) => `<label class="sel-l"><code>${esc(op)}</code> <select data-t="nr:bind:${esc(op)}" data-cmd-select="bind:${esc(op)}"><option value=""${sub.overrides[op] ? '' : ' selected'}>${esc(N.inherited)}</option>${M.rows.map((/** @type {any} */ x) => `<option value="${esc(x.model)}"${x.model === sub.overrides[op] ? ' selected' : ''}>${esc(x.model)}${x.provider ? ` · ${esc(x.provider)}` : ''}</option>`).join('')}</select>${sub.overrides[op] ? pill(N.overridden, 'amber') : pill(N.inheritedW, 'plain')}</label>`).join('')}</div>` : ''}
    ${sub.diff.length ? `<table class="grid mini"><thead><tr><th>${esc(N.setting)}</th><th>${esc(N.source)}</th><th>${esc(N.thisRun)}</th><th></th></tr></thead><tbody>${sub.diff.map((/** @type {any} */ d) => `<tr class="${d.changed ? 'chg' : ''}"><td><code>${esc(d.k)}</code></td><td>${d.unknown && d.from == null ? `<span class="muted">${esc(N.unknownHistorical)}</span>` : `<code>${esc(JSON.stringify(d.from))}</code>`}</td><td><code>${esc(JSON.stringify(d.to))}</code></td><td>${d.changed ? pill(N.overridden, 'amber') : pill(N.inheritedW, 'plain')}</td></tr>`).join('')}</tbody></table>` : ''}</div>`);
  out.push(`</div><div class="nr-side">`);
  // Preview: the request exactly, the circuit, the obligations, the evidence to capture.
  out.push(`<h4>${icon('envelope')}${esc(N.request)} <code title="${esc(sub.digest)}">${esc(sub.digest.slice(0, 19))}</code></h4><pre class="jv mono">${jsonHtml(D.languages, sub.request)}</pre>`);
  if (sub.c) {
    const lay = layoutCircuit(sub.c, [], D.cm.look.layout, { edit: false, kernels: J.kernels, kernel: forkKernel(S, t, (sub.c.providers ?? []).map((/** @type {any} */ p) => p.id)) });
    out.push(`<div class="nr-circuit">${drawCircuit(lay, { D: D.cm, c: sub.c, cap: sub.cap, inspect: () => inspectFork(S, D, t, sub), mini: true })}</div><p class="muted">${esc(word(D, 'newrun.obligations', { ops: (sub.c.operations ?? []).length, providers: (sub.c.providers ?? []).length }))}</p><p class="muted">${icon('rows')}${esc(N.captures)}</p>`);
  }
  out.push(forkOf(S, D, t, sub));
  const off = !sub.cap || !!sub.parseError;
  out.push(`<div class="nr-go">${t.mode === 'play' ? btn('nr:play', { open: { kind: 'run', run: t.source, cursor: 1 } }, `${icon('play')}<span>${esc(N.modes.play.word)}</span>`, 'tb primary', { off: !t.source }) : t.mode === 'replay' ? btn('nr:replay', { replay: true }, `${icon('replay')}<span>${esc(N.modes.replay.word)}</span>`, 'tb primary', { off: !t.source }) : btn('nr:submit', { submit: true }, `${icon('play')}<span>${esc(N.modes[t.mode].word)}</span>`, 'tb primary', { off, key: 'Ctrl+Enter' })}
    <label class="chk" data-t="nr:lose-l">${btn('nr:lose', { lose: !t.lose }, icon(t.lose ? 'check' : 'minus'), `ck-b${t.lose ? ' on' : ''}`, { pressed: !!t.lose, title: N.loseTitle })}<span>${esc(N.lose)}</span></label>
    ${btn('nr:new-id', { newIdentity: true }, `${icon('plus')}<span>${esc(N.newIdentity)}</span>`, 'tb sm', { title: N.newIdentityTitle })}</div>`);
  out.push(`</div></div>`);
  if (t.replay) out.push(replayOf(S, D, t));
  if (t.submitted.length) out.push(submissionsOf(S, D, t));
  out.push('</section>');
  return { html: out.join(''), rows: t.submitted.length ? word(D, 'newrun.statusRows', { n: t.submitted.length }) : null, complete: null };
}

/**
 * A fork's binding as the shared engine draws it, then the fork run on its fixture, through a kernel, before anything is admitted: in the
 * dock's world (js/dock.js worldOf, every repair the person approved applied), the form's bindings over its providers, each call answered
 * from data/forks.json. @param {any} S @param {any} D @param {any} t @param {any} sub
 */
function forkContext(S, D, t, sub) {
  const RW = worldOf(S, D);
  if (!sub.c || !sub.src || !RW[sub.cap]) return { world: RW, kernels: J.kernels };
  const edits = Object.entries(sub.overrides).map(([step, provider]) => ({ source: sub.cap, bind: { step, provider } }));
  const source = edits.length ? applySejEdits({ [sub.cap]: RW[sub.cap] }, edits)[sub.cap] : RW[sub.cap];
  const F = D.forks?.forks?.[sub.cap] ?? { answered: {}, fixture: { given: sub.srcInput ?? {}, answers: {} } };
  // Resolved through a kernel, as a real run is: the one the form pins, else the one its providers' profiles select, else the first the host keeps.
  const kernel = forkKernel(S, t, source.steps.map((/** @type {any} */ s) => s.provider)) ?? undefined;
  // It holds only at a declared outcome: the one the source run's evidence testifies it returned, else the fixture's own.
  const ended = sub.src.execs[0]?.outcome?.variant;
  const expect = ended && (source.outcomes ?? []).some((/** @type {any} */ o) => o.id === ended) ? { outcome: ended } : F.fixture.expect;
  const fixture = { label: word(D, 'newrun.fixtureOf', { run: sub.src.id.slice(0, 8) }), given: F.fixture.given, answers: F.fixture.answers ?? {}, expect };
  return { source, world: RW, kernels: J.kernels, kernel, fixture, F, edits };
}

/** @param {any} S @param {any} D @param {any} t @param {any} sub */
function inspectFork(S, D, t, sub) {
  const ctx = forkContext(S, D, t, sub);
  const captured = ctx.fixture && D.forks?.forks?.[sub.cap]?.fixture;
  return captured ? { ...ctx, examples: [ctx.fixture, ...(ctx.source.examples ?? [])] } : ctx;
}

/** @param {any} S @param {any} D @param {any} t @param {any} sub */
function forkOf(S, D, t, sub) {
  const ctx = forkContext(S, D, t, sub);
  const { source, edits, F, world: RW, fixture } = ctx;
  if (!source || !fixture || !edits || !F) return '';
  const N = D.surface.newrun, E = engineOf(D), paint = (/** @type {string} */ l, /** @type {string} */ x) => paintOf(D.languages, l, x);
  const W = D.cm.surface.panels.strip;
  const strip = edits.length ? `<section class="sej-strip" data-t="nr-strip" aria-label="${esc(W.title)}"><h4>${icon('derive')}${esc(W.title)}</h4>${stripHtmlOf(stripOfSources(RW[sub.cap], source, { D: E }), { D: E, W, paint })}</section>` : '';
  const ops = sub.src.execs[0]?.ops ?? [];
  const testified = Object.fromEntries(ops.filter((/** @type {any} */ o) => o.event).map((/** @type {any} */ o) => [o.name, o.state]));
  const run = fixtureRunOf(source, fixture, ctx);
  const beside = source.steps.map((/** @type {any} */ s) => `<li><code>${esc(s.name)}</code>${testified[s.name] ? pill(D.surface.words[testified[s.name]] ?? testified[s.name], toneOf(testified[s.name])) : pill(N.notCalled, 'plain')}${F.answered?.[s.name] ? pill(N.answered[F.answered[s.name]], F.answered[s.name] === 'recorded' ? 'cyan' : 'amber') : ''}</li>`).join('');
  const FW = { ...N.fixtureKernel, ...D.cm.surface.panels.fixture };
  return `${strip}<div class="nr-fixtures" data-t="nr:fixtures"><h4>${icon('fixture')}${esc(FW.title)}</h4><p class="note tone-cyan" data-t="nr:synthetic">${icon('flask')}${esc(N.fixtureSynthetic)}</p><h5>${icon('rows')}${esc(N.testimony)}</h5><ul class="nr-testimony" data-t="nr:testimony">${beside}</ul>${fixtureHtmlOf(run, { D: E, W: FW, paint, icon, kernels: J.kernels.kernels })}</div>`;
}

/** What replay-retained-run answered for the source: each step, whether it had its material, and a missing dependency by name. @param {any} S @param {any} D @param {any} t */
function replayOf(S, D, t) {
  const N = D.surface.newrun, a = S.ran?.[t.replay.key];
  const head = `<h4>${icon('replay')}${esc(N.replayH)} <code>${esc(t.source.slice(0, 8))}</code> ${pill(N.noContact, 'cyan')}</h4>`;
  if (!a) return `<div class="nr-replay">${head}${absence(D, { state: 'reading' })}</div>`;
  const steps = Array.isArray(a.output?.steps) ? a.output.steps : null;
  if (!steps) return `<div class="nr-replay">${head}${absence(D, { state: D.commands.catalogue.absent.includes(a.code) ? 'absent' : 'refused', id: D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === 'replay').id, code: a.code ?? '' })}</div>`;
  const missing = steps.filter((/** @type {any} */ s) => !s.held);
  return `<div class="nr-replay">${head}${pill(missing.length ? N.replayIncomplete : N.replayWhole, missing.length ? 'amber' : 'green')}<table class="grid mini"><thead><tr><th>${esc(N.step)}</th><th>${esc(N.needs)}</th><th>${esc(N.retained)}</th></tr></thead><tbody>${steps.map((/** @type {any} */ s) => `<tr><td><code>${esc(s.step ?? '')}</code></td><td>${esc(s.needs ?? '')}</td><td>${s.held ? pill(N.held, 'green') : pill(word(D, 'newrun.missingDep', { cursor: s.cursor ?? '' }), 'red')}</td></tr>`).join('')}</tbody></table></div>`;
}

/** Each submission followed by its own identity: request, response, run, and recovery; controls on the live one. @param {any} S @param {any} D @param {any} t */
function submissionsOf(S, D, t) {
  const N = D.surface.newrun;
  const stateOf = (/** @type {string | null} */ id) => { const a = id ? answerOf(S, `run:${id}`) : null; return a?.state === 'ok' ? a.value?.run?.state ?? null : null; };
  const rows = t.submitted.map((/** @type {any} */ s) => {
    const rec = s.recovering ? recoveredOf(S, D, s) : null;
    const run = s.run ?? rec?.run ?? null;
    const st = stateOf(run);
    const response = rec?.response ?? s.response;
    const tone = response === 'admitted' ? 'green' : response === 'refused' ? 'red' : 'amber';
    return `<tr><td>${s.n}</td><td>${s.request ? `<code title="${esc(s.request)}">${esc(String(s.request).slice(0, 8))}</code>` : `<span class="muted">${esc(word(D, 'common.none'))}</span>`}</td><td><code>${esc(s.correlation)}</code></td><td><code title="${esc(s.idempotency)}">${esc(s.idempotency.slice(0, 8))}</code></td><td>${when(D, S, s.requested, { short: true })}</td>
      <td>${response === 'waiting' ? absence(D, { state: 'reading' }) : pill(N.responses[response], tone)}${s.deduplicated ? pill(N.deduplicated, 'cyan') : ''}${s.refusal ? `<code>${esc(s.refusal.code)}</code> <em>${esc(s.refusal.fields.join(', '))}</em>` : ''}</td>
      <td>${run ? `${idOf(D, run, { open: { openRun: run }, t: `nr:run:${s.n}` })}${st ? ` ${pill(D.surface.words[st] ?? st, toneOf(st))}` : ''}` : response === 'uncertain' ? `<span class="muted">${esc(N.unknownRun)}</span> ${s.recovering ? rec?.absent ?? '' : btn('nr:recover', { recover: true }, `${icon('search')}<span>${esc(N.recover)}</span>`, 'tb sm primary')}` : response === 'refused' ? `<span class="muted">${esc(N.noRun)}</span>` : ''}${rec?.run ? `<em class="rec">${esc(word(D, 'newrun.recovered', { by: N.correlation, proc: rec.id }))}</em>` : ''}</td>
      <td>${s.lineage ? esc(Object.entries(s.lineage).map(([k, v]) => `${k} ${String(v).slice(0, 8)}`).join(' ')) : ''}</td></tr>`;
  }).join('');
  const live = [...t.submitted].reverse().find((/** @type {any} */ s) => s.run);
  const lst = live ? stateOf(live.run) : null;
  const controls = CONTROLS.map((k) => btn(`ctl:${k}`, { control: { cmd: k } }, `${icon(N.controlGlyphs[k])}<span>${esc(N.controls[k])}</span>`, 'tb sm', { off: !live || (lst != null && lst !== 'running' && k !== 'retry' && k !== 'checkpoint') })).join('');
  const recs = (t.controls ?? []).map((/** @type {any} */ c) => {
    const a = S.ran?.[c.key];
    const said = !a ? `<span class="muted">${esc(N.notYet)}</span>` : a.output != null ? `<code>${esc(JSON.stringify(a.output).slice(0, 120))}</code>` : absence(D, { state: D.commands.catalogue.absent.includes(a.code) ? 'absent' : 'refused', id: D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === 'control').id, code: a.code ?? '' });
    return `<tr><td>${esc(N.controls[c.cmd])}</td><td>${when(D, S, c.requested, { short: true })}</td><td>${a ? when(D, S, a.at, { short: true }) : `<span class="muted">${esc(N.notYet)}</span>`}</td><td>${said}</td></tr>`;
  }).join('');
  const back = live ? (t.within
    ? btn('nr:compare', { open: { kind: 'compare', runs: [...t.within.runs.filter((/** @type {string} */ x) => x !== live.run), live.run], baseline: t.within.baseline } }, `${icon('comparison')}<span>${esc(word(D, 'newrun.backToCompare', { n: t.within.runs.length + 1 }))}</span>`, 'tb sm primary')
    : btn('nr:compare', { open: { kind: 'compare', runs: [t.source, live.run].filter(Boolean), baseline: t.source } }, `${icon('comparison')}<span>${esc(N.compareSource)}</span>`, 'tb sm', { off: !t.source })) : '';
  return `<div class="nr-subs"><h4>${icon('admission')}${esc(N.submissions)}</h4><table class="grid mini"><thead><tr><th>#</th><th>${esc(N.requestId)}</th><th>${esc(N.correlation)}</th><th>${esc(N.idempotency)}</th><th>${esc(N.requested)}</th><th>${esc(N.response)}</th><th>${esc(N.run)}</th><th>${esc(N.lineage)}</th></tr></thead><tbody>${rows}</tbody></table>
    ${live ? `<div class="nr-ctl"><span>${esc(word(D, 'newrun.controlling', { run: live.run.slice(0, 8) }))}</span>${controls}${back}</div>` : ''}
    ${recs ? `<table class="grid mini"><thead><tr><th>${esc(N.command)}</th><th>${esc(N.requestedW)}</th><th>${esc(N.acknowledged)}</th><th>${esc(N.effect)}</th></tr></thead><tbody>${recs}</tbody></table>` : ''}</div>`;
}

/**
 * A submission with no response, found by its correlation: the request row find-run-request answers (N-01), its response and its run, or
 * the read's absence. @param {any} S @param {any} D @param {any} s
 */
function recoveredOf(S, D, s) {
  const r = requestRead(D, s.correlation), a = answerOf(S, r.key);
  if (a.state !== 'ok') return { id: r.id, run: null, response: null, absent: absence(D, { ...a, id: r.id, key: r.key }) };
  const row = a.value?.request ?? a.value;
  const response = row?.response === 'ADMITTED' ? 'admitted' : row?.response === 'REFUSED' ? 'refused' : null;
  return { id: r.id, run: response === 'admitted' ? row.run_id ?? null : null, response, absent: '' };
}
