// @ts-check
/**
 * Verification wherever a circuit is drawn. Verify, beside a circuit's Fixtures, opens this strip over the circuit's own pane. It reads the
 * circuit as Fixtures reads it (inspection.js inspectionOf), as one capability of the one verifier (verify.js, world `circuit`):
 *   - the obligations the rules derive from its SEJ (data/verify.json derive), each tied on the parts it concerns;
 *   - the decisions that need no run, worked out on opening;
 *   - each method that runs an example, waiting on the person's Run, then checked as Fixtures checks it;
 *   - Explorer's Verify and Ledger, the whole views.
 * Every disposition is what a method gave under the claim rules (data/dispositions.json). Opening admits no run, and nothing is stored.
 */
import rules from '../data/verify.json' with { type: 'json' };
import dispositions from '../data/dispositions.json' with { type: 'json' };
import navigation from '../../shell/data/navigation.json' with { type: 'json' };
import { contextOf, inspectionInputs, obligationsOf, resultOf } from './verify.js';
import inspectionWords from '../data/inspect.json' with { type: 'json' };
import { inspectionOf } from './inspection.js';
import { esc } from './draw.js';
import { fill } from './model.js';
import { canonical, sha256 } from './declaration.js';
import { beginAttempt } from '../../verification/js/attempts.js';

const W = rules.words, STATE = 'drawn';
/** @param {string} id */
const dispo = (id) => dispositions.dispositions.find((x) => x.id === id) ?? null;
/** @param {string} id */
const address = (id) => navigation.places.flatMap((/** @type {any} */ p) => p.views?.items ?? []).find((/** @type {any} */ v) => v.id === id)?.address ?? null;

/**
 * The verifier's reading of one circuit, as a page hands it to Fixtures: one capability whose world is the circuit's own SEJ, the
 * scenarios on the screen beside it, and the examples it carries. Null when the circuit's SEJ wasn't read here.
 * @param {any} view inspectionOf's view of the circuit
 */
export function verificationOf(view) {
  const src = view?.source;
  if (!src?.id || !Array.isArray(src.steps) || !Array.isArray(src.outcomes) || !Array.isArray(src.given)) return null;
  const kernel = view.kernel ?? view.kernels?.kernels?.[0]?.id ?? null;
  const cap = { id: src.id, reads: { kind: 'circuit', from: src.id }, states: [{ id: STATE }], kernel, example: 'example', binds: {} };
  const D = {
    capabilities: [cap], docs: { [src.id]: { source: src, world: view.world ?? {}, examples: view.examples ?? [], view } },
    obligations: { derive: rules.derive, predicates: rules.predicates, declared: [], domains: {}, assumptions: {} }, dispositions,
    // Only a contract the circuit declares is known: a provider without one is unread, and its face claims nothing.
    providers: { providers: (src.providers ?? []).filter((/** @type {any} */ p) => p.request), store: { state: {} } },
    receipts: { receipts: [] }, cm: { kernels: view.kernels },
  };
  const V = contextOf(D), s = { st: { [cap.id]: STATE } };
  return { V, cap, s, obligations: obligationsOf(V, cap, s), view };
}

/** Bind a link to this reading, including its examples and callees. No source, input or answer in the address.
 * @param {any} view */
export function inspectionDigest(view) {
  return sha256(canonical([view.source, view.world, view.examples, inspectionInputs(view)]));
}

/** @param {any} view @param {any} context */
export function inspectionQuery(view, context) {
  const identity = context.pin?.identity, version = context.pin?.version;
  const file = context.doc?.source?.file;
  const q = new URLSearchParams({ capability: identity?.capabilityId ?? view.source.id, digest: inspectionDigest(view) });
  if (identity?.namespaceId) q.set('namespace', identity.namespaceId);
  if (version?.id) q.set('scenario', version.id);
  if (context.wire) q.set('source', 'catalogue');
  if (typeof file === 'string' && file.endsWith('.sej.json')) q.set('doc', file.replace(/^\/?circuit\//, '').slice(0, -9));
  return q;
}

/**
 * Each obligation as it stands: a decision worked out, a method that runs examples waiting on Run until it has run.
 * @param {any} v verificationOf's @param {Set<string>} ran the obligations whose methods the person has run
 */
export function obligationStandingOf(v, ran) {
  return v.obligations.map((/** @type {any} */ ob) => {
    const method = ob.methods[0], waits = method !== 'decision' && !ran.has(ob.id);
    const r = waits ? null : resultOf(v.V, v.cap, ob, method, v.s);
    return { ob, method, waits, result: r, disposition: r?.disposition ?? null };
  });
}

/** The parts of the circuit an obligation is tied on. @param {any} ob */
const tiedOn = (ob) => [...(ob.ends ?? []), ...(ob.provider ? [`provider:${ob.provider}`] : [])];

/** A reason's words (data/dispositions.json reasons). @param {string | null | undefined} id */
const reasonAbout = (id) => dispositions.reasons.find((x) => x.id === id)?.about ?? '';
/** A value, short enough for a line. @param {any} value */
const brief = (value) => { const t = JSON.stringify(value) ?? 'null'; return t.length > 160 ? `${t.slice(0, 157)}…` : t; };
/** What a PROVED claim covers and rests on, beside it. @param {string} method */
function scopeOf(method) {
  const C = /** @type {any} */ (dispositions.claims)[method];
  if (!C?.scope) return '';
  return fill(W.scope, { scope: C.scope, assumes: (C.assumes ?? []).map((/** @type {string} */ id) => dispositions.assumptions.find((a) => a.id === id)?.about ?? id).join(' ') });
}
/** A face's witness, in words: the edit made to an input the circuit admits, or the example it starts from, and what the request refused. @param {any} w */
function witnessOf(w) {
  if (w.example) return fill(W.witnessExample, { label: w.example, error: w.error });
  const input = w.edit ? (w.edit.absent ? fill(W.absent, { path: w.edit.path }) : `${w.edit.path} = ${brief(w.edit.value)}`) : brief(w.given);
  return fill(W.witness, { input, error: w.error });
}

/** What a result says, in words. @param {any} x a standing obligation @param {any} v */
function detailOf(x, v) {
  const { ob, result: r } = x;
  if (x.waits) return fill(W.waits, { n: v.V.D.docs[v.cap.id].examples.length, kernel: v.cap.kernel ?? '' });
  const C = /** @type {any} */ (dispositions.claims)[x.method], lines = [];
  if (ob.kind === 'face') {
    if (r.unknown) lines.push(fill(W.unknown, ob));
    if (r.missing.length) lines.push(fill(W.missing, { ...ob, fields: r.missing.join(', ') }));
    if (r.extra?.length) lines.push(fill(W.extra, { ...ob, fields: r.extra.join(', ') }));
    for (const w of r.wrong) lines.push(fill(W.wrong, { ...ob, ...w }));
    if (r.witness) lines.push(witnessOf(r.witness));
    if (r.disposition === C.holds) lines.push(W.decided);
  }
  if (ob.kind === 'exclusive') {
    if (r.disposition === C.holds) lines.push(fill(W.selects, { on: r.on ?? '' }));
    else if (r.witness) lines.push(fill(r.guards.includes(r.witness.value) ? W.overlap : W.uncovered, { on: r.on ?? '', value: brief(r.witness.value), input: brief(r.witness.given) }));
    if (!r.disposition && r.bound) lines.push(fill(W.bound, r.bound));
  }
  if (ob.kind === 'examples') {
    lines.push(fill(W.held, r));
    for (const c of r.checks) {
      if (c.state === 'notRun' || c.state === 'incompleteFixture') lines.push(fill(W.notRun, { label: c.label, reason: c.reason ?? '' }));
      else if (c.state === 'failure') lines.push(fill(W.declaredFailure, { label: c.label, outcome: c.run?.outcome ?? '' }));
      else if (c.state === 'scenarioMatch') lines.push(c.label + ' · ' + inspectionWords.scenarioMatch);
      else if (c.claim === 'fails') lines.push(fill(W.counterexample, { label: c.label, observed: c.run?.caught ? c.run.caught.step : c.run?.outcome ?? '', expected: c.expected ?? '' }));
      else if (c.state === 'failed') lines.push(fill(W.because, { label: c.label, about: reasonAbout(c.because) }));
    }
    if (!r.disposition && r.of) lines.push(W.partial);
  }
  // Nothing claimed says why, once: not again where an example already said it. A PROVED says what it covers and what it rests on.
  const told = ob.kind === 'examples' && (r.checks ?? []).some((/** @type {any} */ c) => c.because === r.reason);
  if (!r.disposition && r.reason && !told && !(ob.kind === 'face' && r.unknown)) lines.push(fill(W.reason, { about: reasonAbout(r.reason) }));
  if (r.disposition && r.disposition === C?.holds && C.holds === 'PROVED') lines.push(scopeOf(x.method));
  return lines.join(' ');
}

/** The strip's body for a circuit. @param {any} v @param {Set<string>} ran @param {string} name */
export function verifyStripHtml(v, ran, name) {
  if (!v) return `<p class="sv-note">${esc(W.unread)}</p>`;
  const verify = address('verify'), ledger = address('ledger');
  const selection = v.query ?? new URLSearchParams({ capability: v.cap.id });
  const links = [verify && `<a class="sv-link" href="${esc(verify)}?${esc(selection.toString())}">${esc(W.open)}</a>`,
    ledger && `<a class="sv-link" href="${esc(ledger)}?${esc(selection.toString())}">${esc(W.ledger)}</a>`].filter(Boolean).join('');
  const head = `<header class="sv-head"><strong>${esc(W.control)}</strong><span>${esc(v.obligations.length ? fill(W.count, { n: v.obligations.length }) : name)}</span>${links}</header>`;
  if (!v.obligations.length) return `${head}<p class="sv-note">${esc(W.none)}</p>`;
  const rows = obligationStandingOf(v, ran).map((x) => {
    const T = /** @type {any} */ (rules.obligations)[x.ob.kind], d = x.disposition, X = d ? dispo(d) : null;
    return `<li class="sv-ob" tabindex="0" data-tone="${esc(X?.tone ?? 'plain')}" data-sv-ob="${esc(x.ob.id)}" data-sv-tie="${esc(tiedOn(x.ob).join(' '))}">`
      + `<span class="sv-disp" title="${esc(X?.about ?? reasonAbout(x.result?.reason))}"${!d && x.result?.reason ? ` data-sv-reason="${esc(x.result.reason)}"` : ''}>${esc(d ?? (x.waits ? W.waiting : W.unclaimed))}</span>`
      + `<span class="sv-text"><b>${esc(fill(T.title, x.ob))}</b><span class="sv-says">${esc(T.says)} ${esc(detailOf(x, v))}</span></span>`
      + (x.waits ? `<button type="button" data-sv-run="${esc(x.ob.id)}">${esc(W.run)}</button>` : '') + '</li>';
  }).join('');
  return `${head}<ol class="sv-obs">${rows}</ol>`;
}

/**
 * Verify on one circuit, mounted in the strip over its pane. The circuit is resolved as Fixtures resolves it; Run runs a method's examples
 * in the page, through the circuit's kernel, as Fixtures runs them.
 * @param {HTMLElement} host @param {{ id: string, name?: string, resolve: () => any }} target @param {Element} board @param {AbortSignal} signal
 */
export async function mountVerify(host, target, board, signal) {
  host.classList.add('sv-strip');
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', fill(W.label, { name: target.name ?? target.id }));
  host.textContent = W.reading;
  const current = () => !signal.aborted && host.isConnected;
  /** @type {any} */ let v = null, failed = '';
  try {
    // The circuit as its Fixtures reads it; a published estate circuit's SEJ is its declaration's, read now through its lookup.
    const { contextFor } = await import('./inspect.js');
    let context = await contextFor(target, signal, current);
    if (!current() || !context) return;
    let view = inspectionOf(context);
    if (!view.source && context.declare) {
      host.textContent = W.declaring;
      const { declaredContext } = await import('./fixture-controls.js');
      const declared = await declaredContext(context, signal);
      if (!current()) return;
      if (declared) { context = declared; view = inspectionOf(declared); }
    }
    v = verificationOf(view);
    if (v) v.query = inspectionQuery(view, context);
  } catch (error) {
    // Said, never hidden: a reading that failed is not a circuit with nothing to verify.
    v = null;
    failed = String(/** @type {any} */ (error)?.message ?? error);
  }
  if (!current()) return;
  /** @type {Set<string>} */ const ran = new Set();
  const draw = () => {
    try {
      host.innerHTML = failed ? `<p class="sv-note">${esc(fill(W.failed, { reason: failed }))}</p>` : verifyStripHtml(v, ran, target.name ?? target.id);
    } catch (error) {
      host.innerHTML = `<p class="sv-note">${esc(fill(W.failed, { reason: String(/** @type {any} */ (error)?.message ?? error) }))}</p>`;
    }
  };
  draw();
  /** @param {string} keys @param {boolean} on */
  const tie = (keys, on) => {
    for (const k of keys.split(' ').filter(Boolean)) for (const p of board.querySelectorAll(`[data-sej-part="${CSS.escape(k)}"]`)) p.classList.toggle('sv-tied', on);
  };
  /** @param {Event} e */
  const over = (e) => {
    const li = e.target instanceof Element ? e.target.closest('[data-sv-tie]') : null;
    for (const x of board.querySelectorAll('.sv-tied')) x.classList.remove('sv-tied');
    if (li) tie(li.getAttribute('data-sv-tie') ?? '', true);
  };
  host.addEventListener('pointerover', over, { signal });
  host.addEventListener('focusin', over, { signal });
  host.addEventListener('pointerleave', () => { for (const x of board.querySelectorAll('.sv-tied')) x.classList.remove('sv-tied'); }, { signal });
  signal.addEventListener('abort', () => { for (const x of board.querySelectorAll('.sv-tied')) x.classList.remove('sv-tied'); });
  host.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-sv-run]') : null;
    if (!b || !v) return;
    const id = b.getAttribute('data-sv-run') ?? '';
    const record = beginAttempt('verification', v.cap.id, {revision:inspectionDigest(v.view)});
    b.textContent = fill(W.running, { n: v.V.D.docs[v.cap.id].examples.length });
    b.setAttribute('disabled', '');
    // Let the press show before the examples run in the page.
    requestAnimationFrame(() => setTimeout(() => {
      if (!current()) { record('cancelled'); return; }
      ran.add(id);
      draw();
      try {
        const result = obligationStandingOf(v, ran).find(x => x.ob.id === id)?.result;
        const checked = result?.checks?.filter((/** @type {any} */ c) => c.run?.kernel && !c.run.caught &&
          !['incompleteFixture','notRun'].includes(c.state)).length ?? 0;
        // Only a counterexample with its witness is a different result; an example the fixture or the tool can't run is unconfirmed.
        const different = !!result?.witness && result.disposition === dispositions.claims.fixtures.fails;
        record(different ? 'different' : checked ? 'checked' : 'unconfirmed', {checked, digest:result?.digest});
      } catch { record('failed'); }
      host.querySelector(`[data-sv-ob="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    }));
  }, { signal });
}
