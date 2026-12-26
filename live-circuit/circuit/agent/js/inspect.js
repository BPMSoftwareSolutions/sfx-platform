// @ts-check
/**
 * The inspection of a conversion (Coding agent › Frontend kernel › Console files › a file): the original, its circuit and its saved SEJ as
 * one selection, and the original and its SEJ run on the same input, observed side by side. Pure: a state in, the screen's HTML out, every
 * word from data/inspect.json and every fact from the inspection the bundle put together (scripts/inspection.mjs): the original found in
 * its own syntax tree, each relation at its node, each visit run through the frontend kernel. Three questions stand apart for whatever is
 * selected: is there a saved conversion, where did the selected logic go (and how precisely), and did it agree, in this case and on this
 * visit only. Opening, selecting and reloading only read: nothing here starts a reader job, a comparison or a conversion.
 *
 *   inspectInitial(D, scene) → the inspection's state, or null for a scene that inspects nothing
 *   inspectApply(D, s, k, id, t) → true when the press was the inspection's (s changed in place)
 *   inspectTargets(D, S, out) · inspectVia(D, S, t) · inspectScreen(D, S) · inspectBar(D, S) · addressOf(D, S)
 */
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { drawCircuit, opFits } from '../../workbench/js/draw.js';
import { paintOf, lineOf, inlineOf } from './syntax.js';
import { esc, btn, guide, circuitOf, paint } from './frontend.js';
import { stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { namedLayout, interpretationOf } from './meaning.js';
import { relationsOf, readersOf } from './relations.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { knownOf } from './meaning.js';
import { decOf, decomposeHtml, scenarioStrip, decomposeTargets, crumbsHtml, srcHtml } from './decompose.js';
import { runLights } from './board.js';

// ------------------------------------------------------------------ reading the inspection

export { writingOf as inspectionOf };

/** @type {Map<string, any>} */
const memo = new Map();

/** Read a pinned revision. No parsing, writing, comparison or inference happens here.
 * @param {any} D @param {string} id @param {any} [X] */
function writingOf(D, id, X = null) {
  const B = D.inspections[id];
  // A newer pair is the original with its edits, or the same original written at the module's next boundary revision (boundary): each
  // its own kept writing. A boundary moves no code, so a helper followed from it is the helper as the checked pair keeps it.
  const P = B.pairs?.find((/** @type {any} */ p) => p.id === X?.pair && (p.edits || p.boundary));
  const pair = P && (P.edits || !X?.file) ? P.id : undefined;
  const slot = [pair, X?.variant, X?.file].join('|');
  const record = B.records[slot];
  if (!record) throw Error('INSPECTION_REVISION_UNAVAILABLE');
  const base = (pair || X?.variant) && !record.helper ? B.records['||'] : null;
  const toBase = P?.edits && pair && base ? (/** @type {number} */ o) => { const r = shiftOf(B, pair, o, -1); return r.inside ? null : r.at; } : null;
  return { ...B, ...record, base, toBase, key: B.key + '|' + slot, pair: pair ?? null, variant: X?.variant ?? null,
    ...(record.helper ? { file: record.helper.path, cases: [] } : {}) };
}
/** The id a helper file's circuits are named under: the inspection's own, its app part swapped for the helper's. @param {any} B @param {any} h */
const helperId = (B, h) => `${B.id.replace(/-app$/, '')}-${h.id}`;
/** The inspection the state shows, with the state (X) beside it so every word drawn reads the same review. @param {any} D @param {any} S */
const insOf = (D, S) => ({ ...writingOf(D, S.insp.id, S.insp), X: S.insp, form: S.form });
/** The circuit the comparison runs, and the one its visits are calls in. @param {any} I */
const mainOf = (I) => circuitIn(I, I.inspect.circuit);
const visitsOf = (/** @type {any} */ I) => circuitIn(I, I.inspect.visits);
/** @param {any} I @param {string} id */
const circuitIn = (I, id) => I.circuits.find((/** @type {any} */ c) => c.id === id);
/** A circuit's steps by name, in its order. @param {any} c */
const namesOf = (c) => c.source.steps.map((/** @type {any} */ s) => s.name);
/** Every relation between the original and the SEJ, worked out once from the writer's credits, each with its line. @param {any} D @param {any} I */
function relsOf(D, I) {
  const key = `rels|${I.key}`;
  if (!memo.has(key)) { const st = linesOf(D, I).starts; memo.set(key, relationsOf(D.reader, I.circuits).map((r) => ({ ...r, line: lineAtOf(st, r.start) }))); }
  return memo.get(key);
}
/** @param {number[]} st @param {number} at */
const lineAtOf = (st, at) => { let lo = 0, hi = st.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (st[m] <= at) lo = m; else hi = m - 1; } return lo + 1; };
/** Who reads each step of a circuit, and where. @param {any} I @param {string} id */
function readersIn(I, id) { const key = `readers|${I.key}|${id}`; if (!memo.has(key)) memo.set(key, readersOf(circuitIn(I, id).source)); return memo.get(key); }
/** The saved step a pointer names, where it is this circuit's. @param {any} I @param {string} circuit @param {string} step */
const savedOf = (I, circuit, step) => { const x = I.written.saved[step]; return x && x.pointer.split('/')[2] === circuit ? x : null; };
/** The circuit the board draws: the one the open destination is in, else the one drawn last, else the compared one. @param {any} D @param {any} I @param {any} X */
const drawnOf = (D, I, X) => (X.precision === 'line' ? null : destinationsOf(D, I, X.sel)[X.dest]?.circuit) ?? X.circuit ?? I.inspect.circuit;
/** The original's lines: their first offsets, their text, and each in colour, the whole file painted once. @param {any} D @param {any} I */
function linesOf(D, I) {
  const key = `lines|${I.key}`;
  if (memo.has(key)) return memo.get(key);
  const text = I.code.endsWith('\n') ? I.code.slice(0, -1) : I.code, raw = text.split('\n');
  const starts = raw.reduce((/** @type {number[]} */ a, /** @type {string} */ l, /** @type {number} */ i) => (a.push(i ? a[i - 1] + raw[i - 1].length + 1 : 0), a), []);
  const html = paintOf(D.languages, D.inspect.source.language, text), open = /** @type {string} */ (/^<code[^>]*>/.exec(html)?.[0]);
  const out = { raw, starts, open, painted: html.slice(open.length).replace(/<\/code>$/, '').split('\n') };
  memo.set(key, out);
  return out;
}
/** Evaluation order: a circuit before the circuits made inside it (the writer keeps them in the file's order, the outer first), each in its own step order. @param {any} I */
function rankOf(I) {
  const key = `rank|${I.key}`;
  if (!memo.has(key)) memo.set(key, new Map(I.circuits.flatMap((/** @type {any} */ c, /** @type {number} */ ci) => namesOf(c).map((/** @type {string} */ n, /** @type {number} */ i) => [`${c.id}|${n}`, ci * 100000 + i]))));
  return memo.get(key);
}
const ordered = (/** @type {any} */ I, /** @type {any[]} */ rs) => [...rs].sort((a, b) => rankOf(I).get(`${a.circuit}|${a.step}`) - rankOf(I).get(`${b.circuit}|${b.step}`) || a.i - b.i);
/** The step as the circuit holds it, and where. @param {any} I @param {string} circuit @param {string} step */
function stepOf(I, circuit, step) {
  const c = circuitIn(I, circuit), i = namesOf(c).indexOf(step);
  return { c, i, step: c.source.steps[i], trace: c.trace.find((/** @type {any} */ t) => t.at === step) };
}

/** What a step is called for a reviewer: its interpretation's name, else what it does. @param {any} D @param {any} I @param {string} circuit @param {string} step */
const labelOf = (D, I, circuit, step) => meaningOf(D, I, circuit).steps[step]?.[0] ?? step;
/**
 * What a reviewer reads for a circuit, with the review on it: the interpretation (a design case's inference in its place, where the scene
 * names one), each saved decision (an accepted or edited wording kept with the writing it was reviewed on, so a later writing marks it
 * Needs review; a rejected one back to what the step does), and the edit not yet saved (Unsaved). Each step's status says which.
 * @param {any} D @param {any} I @param {string} circuit
 */
function meaningOf(D, I, circuit) {
  const base = interpretationOf(D, I, circuit), X = I.X ?? {}, K = D.inspect.known;
  const over = X.inferred?.[circuit], store = (X.store ?? []).filter((/** @type {any} */ r) => r.circuit === circuit), draft = X.draft?.circuit === circuit ? X.draft : null;
  const key = `mean|${I.key}|${circuit}|${JSON.stringify([over,store,draft])}`;
  if (memo.get(key)?.base === base) return memo.get(key).out;
  const c = circuitIn(I, circuit), x = D.meaning.inspections[I.id]?.circuits[circuit];
  /** @type {Record<string, string>} */ const status = {};
  for (const s of c.source.steps) status[s.name] = base.unknown.has(s.name) ? 'unknown' : !base.bound ? 'stale' : x?.origin === 'declared' ? 'declared' : 'inferred';
  const steps = { ...base.steps }, forms = { ...base.forms }, unknown = new Set(base.unknown), digest = sha256(canonical(c.source));
  for (const [k, v] of Object.entries(over ?? {})) { steps[k] = /** @type {any} */ (v); delete forms[k]; unknown.delete(k); status[k] = 'inferred'; }
  for (const r of store) {
    if (!(r.step in steps)) continue;
    if (r.decision === 'reject') { const f = knownOf(D, I, c, c.source.steps.find((/** @type {any} */ s) => s.name === r.step)); steps[r.step] = [f[0], K.says]; forms[r.step] = f; unknown.add(r.step); status[r.step] = 'rejected'; continue; }
    steps[r.step] = [r.label, r.why]; delete forms[r.step]; unknown.delete(r.step); status[r.step] = r.basis === digest ? 'reviewed' : 'stale';
  }
  if (draft && draft.step in steps) { steps[draft.step] = [draft.label, draft.why]; delete forms[draft.step]; unknown.delete(draft.step); status[draft.step] = 'unsaved'; }
  const out = { ...base, steps, forms, unknown, status, digest };
  memo.set(key, { base, out });
  return out;
}

/** Saved model turns replayed from data. The code, each edge and its target come from the actual reading.
 * @param {any} D @param {any} I @param {any} X @param {any} d */
function reasoningHtml(D, I, X, d) {
  const m = D.meaning.inspections[I.id], rev = m?.revision, W = D.meaning.words, K = D.inspect.known;
  const head = `<header>${icon(W.glyph)}<b>${esc(W.basis)}</b><small>${esc(fill(W.revision, { n: I.writing.reader.rules }))}</small></header>`;
  const stepNames = rev ? [...Object.keys(rev.draft), ...Object.values(rev.consumers)] : [];
  if (X.precision === 'line') return `<p class="ed-note">${icon('rows')}${esc(D.inspect.selection.lineAgree)}</p>`;
  if (d && (!rev || d.circuit !== rev.circuit || !stepNames.includes(d.step))) {
    const c = meaningOf(D, I, d.circuit), [label, why] = c.steps[d.step];
    const uses = new Set((readersIn(I, d.circuit)[d.step] ?? []).map((/** @type {any} */ r) => r.step));
    const refs = refsOf(I, d.circuit, d.step);
    const links = (/** @type {string} */ title, /** @type {any[]} */ keys) => keys.length ? `<div class="fk-sem-pair"><b>${esc(title)}</b>${keys.map(key => btn('meaning:' + key, esc(c.steps[key][0]), 'fk-sem-link', c.steps[key][1])).join('')}</div>` : '';
    const mark = c.unknown.has(d.step) ? `<p class="fk-unknown">${icon('uncertain')}<b>${esc(K.mark)}</b> ${esc(K.says)}</p>` : c.stale ? `<p class="fk-unknown is-stale">${icon('stale')}<b>${esc(K.stale)}</b> ${esc(K.staleSays)}</p>` : '';
    return `<section class="fk-inference">${head}<p><b>${esc(label)}</b> ${c.unknown.has(d.step) ? '' : esc(why)}</p>${mark}`
      + `<p><b>${esc(fill(D.inspect.selection.lineAt, { line: d.line }))}</b> <code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, I.code.slice(d.start, d.end))}</code></p>`
      + `${links(W.reads, refs)}${links(W.feeds, [...uses])}${reviewHtml(D, I, X, d)}<small>${esc(W.kept)}</small></section>`;
  }
  if (!rev) return `<section class="fk-inference">${head}<p>${esc(interpretationOf(D, I, mainOf(I).id).purpose)}</p><small>${esc(W.kept)}</small></section>`;
  const labels = interpretationOf(D, I, rev.circuit).steps;
  const pair = Object.keys(rev.draft).map((key) => {
    const reader = rev.consumers[key], part = selectStep(D, I, rev.circuit, key);
    const step = (/** @type {string} */ name) => btn('meaning:' + name, esc(labels[name][0]), 'fk-sem-link' + (X.step === name ? ' on' : ''), labels[name][1]);
    return `<div class="fk-sem-pair"><code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, I.code.slice(part.s, part.e))}</code>${step(key)}${icon('arrow-right')}${step(reader)}</div>`;
  }).join('');
  return `<section class="fk-inference">${head}`
    + `<p><b>${esc(W.first)}</b> <s>${esc(Object.values(rev.draft).join(' · '))}</s></p>`
    + `<p><b>${esc(W.finding)}</b> ${esc(rev.finding)}</p><h4>${esc(W.revised)} ${icon('arrow-right')} ${esc(W.feeds)}</h4>${pair}<small>${esc(W.kept)}</small></section>`;
}

// ------------------------------------------------------------------ selecting

/** The construct a caret at a column of a line selects: the smallest that holds it, lifted to the node a name only points into. @param {any} D @param {any} I @param {number} L @param {number} C */
function selectAt(D, I, L, C) {
  const R = I.reading, off = linesOf(D, I).starts[L - 1] + C - 1;
  const tok = R.tokens.find((/** @type {any} */ t) => t.s <= off && off < t.e);
  if (!tok || tok.k === 'comment') return { s: off, e: off + 1, line: L, none: true };
  let best = -1;
  R.nodes.forEach((/** @type {any} */ n, /** @type {number} */ i) => { if (n.s <= tok.s && tok.e <= n.e && (best < 0 || n.e - n.s < R.nodes[best].e - R.nodes[best].s)) best = i; });
  if (best >= 0 && R.nodes[best].lift >= 0) best = R.nodes[best].lift;
  return best < 0 ? { s: tok.s, e: tok.e, line: L, none: true } : { s: R.nodes[best].s, e: R.nodes[best].e, line: L, node: best };
}
/** A line, whole. @param {any} D @param {any} I @param {number} L */
const selectLine = (D, I, L) => { const X = linesOf(D, I); return { s: X.starts[L - 1], e: X.starts[L - 1] + X.raw[L - 1].length, line: L, whole: true }; };
/** The code a step was read from: its first relation. @param {any} D @param {any} I @param {string} circuit @param {string} step */
function selectStep(D, I, circuit, step) {
  const r = relsOf(D, I).find((/** @type {any} */ x) => x.circuit === circuit && x.step === step);
  const node = I.reading.nodes.findIndex((/** @type {any} */ n) => n.s === r.start && n.e === r.end);
  return { s: r.start, e: r.end, line: r.line, ...(node >= 0 ? { node } : {}) };
}
/**
 * Where the selection went: every relation inside it, in evaluation order; then, for executable code inside it that no such relation
 * holds, the smallest relations that hold that code, each marked within (the code is part of a step that holds more than the selection).
 * @param {any} D @param {any} I @param {any} sel
 */
export function destinationsOf(D, I, sel) {
  if (!sel || sel.none) return [];
  const key = `dests|${I.key}|${sel.s}-${sel.e}`;
  if (memo.has(key)) return memo.get(key);
  const rels = relsOf(D, I), inside = ordered(I, rels.filter((/** @type {any} */ r) => r.start >= sel.s && r.end <= sel.e));
  const inert = D.inspect.constructs.inert, within = new Set(), imports = importsOf(I);
  for (const t of I.reading.tokens) {
    if (t.s < sel.s || t.e > sel.e || inert.includes(t.k) || inside.some((/** @type {any} */ r) => r.start <= t.s && t.e <= r.end && r.circuit === homeOf(I, t.s) && r.step !== D.reader.stems.answer) || imports.some((/** @type {any} */ n) => n.s <= t.s && t.e <= n.e) || I.reading.heads.some((/** @type {any} */ n) => n.s <= t.s && t.e <= n.e)) continue;
    // Only a step of the circuit the code is in can hold it, never the answer that spans its whole function: code nobody wrote stays untied.
    const home = homeOf(I, t.s);
    let best = null;
    for (const r of rels) if (r.circuit === home && !r.step.startsWith(D.reader.stems.answer) && r.start <= t.s && t.e <= r.end && (r.start < sel.s || r.end > sel.e) && (!best || r.end - r.start < best.end - best.start)) best = r;
    if (best) for (const r of rels) if (r.start === best.start && r.end === best.end) within.add(r);
  }
  // An import runs nothing where it stands: the code it names is tied to every call made through it, each a step of its own (use).
  const names = new Set(imports.filter((/** @type {any} */ n) => n.s < sel.e && sel.s < n.e)
    .flatMap((/** @type {any} */ n) => I.reading.tokens.filter((/** @type {any} */ t) => t.k === 'name' && t.s >= Math.max(n.s, sel.s) && t.e <= Math.min(n.e, sel.e)).map((/** @type {any} */ t) => I.code.slice(t.s, t.e))));
  const uses = names.size ? rels.filter((/** @type {any} */ r) => r.field === '/expression/fields/name' && r.step.startsWith(`${D.reader.host.import}-`) && names.has(stepOf(I, r.circuit, r.step).step.expression.fields.name)) : [];
  const out = [...inside, ...ordered(I, [...within]).map((r) => ({ ...r, within: true })), ...ordered(I, uses).map((r) => ({ ...r, role: 'use', use: true }))];
  memo.set(key, out);
  return out;
}
/** The tokens of a line, the reading's tokens indexed by line once. @param {any} I @param {number} L */
function tokensOn(I, L) {
  const key = `toks|${I.key}`;
  if (!memo.has(key)) { /** @type {any[][]} */ const by = []; for (const t of I.reading.tokens) (by[t.l] ??= []).push(t); memo.set(key, by); }
  return memo.get(key)[L] ?? [];
}
/** The circuit code at an offset is written into: the innermost whose span holds it. @param {any} I @param {number} at */
function homeOf(I, at) {
  const key = `home|${I.key}|${at}`;
  if (memo.has(key)) return memo.get(key);
  let best = null;
  for (const c of I.circuits) if (c.span[0] <= at && at < c.span[1] && (!best || c.span[1] - c.span[0] < best.span[1] - best.span[0])) best = c;
  memo.set(key, best?.id ?? null);
  return best?.id ?? null;
}
/** The file's import declarations, as the reading holds them. @param {any} I */
function importsOf(I) { const key = `imports|${I.key}`; if (!memo.has(key)) memo.set(key, I.reading.nodes.filter((/** @type {any} */ n) => n.t === 'ImportDeclaration' || (n.t === 'ExportNamedDeclaration' && /^export\s*\{/.test(I.code.slice(n.s, n.e))))); return memo.get(key); }
/** The steps the saved trace credits to a line, by circuit. @param {any} I @param {number} L */
const creditedOf = (I, L) => I.circuits.map((/** @type {any} */ c) => ({ c, steps: c.trace.filter((/** @type {any} */ t) => t.line === L).map((/** @type {any} */ t) => t.at) })).filter((/** @type {any} */ x) => x.steps.length);

/** The three answers for what is selected. @param {any} D @param {any} S */
function answersOf(D, S) {
  const I = insOf(D, S), X = S.insp, sel = X.sel, Q = D.inspect.questions;
  const saved = { q: Q.saved, id: I.writing.state, says: fill(Q.saved.states[I.writing.state].says, { rules: I.writing.reader.rules, run: I.writing.reader.run.slice(0, 8) }) };
  const dests = X.precision === 'line' ? [] : destinationsOf(D, I, sel);
  let where = null;
  if (sel) {
    if (sel.none) where = 'none';
    else if (X.precision === 'line') where = creditedOf(I, sel.line).length ? 'line' : 'unmapped';
    else {
      const ex = I.reading.tokens.filter((/** @type {any} */ t) => t.s >= sel.s && t.e <= sel.e && !D.inspect.constructs.inert.includes(t.k));
      // Code is tied by a step of the circuit it is written into, never by the answer that spans a whole function or a closure made around it.
      const ans = D.reader.stems.answer, holds = (/** @type {any} */ r, /** @type {any} */ t) => r.start <= t.s && t.e <= r.end && r.circuit === homeOf(I, t.s) && r.step !== ans;
      const by = (/** @type {boolean} */ w) => ex.filter((/** @type {any} */ t) => dests.some((/** @type {any} */ r) => !!r.within === w && holds(r, t)));
      // What only names (an import, a function's name and parameters) runs nothing; the rest is judged by what holds it.
      const names = [...importsOf(I), ...I.reading.heads], free = ex.filter((/** @type {any} */ t) => !names.some((/** @type {any} */ n) => n.s <= t.s && t.e <= n.e));
      const own = by(false).filter((/** @type {any} */ t) => free.includes(t)), part = by(true).filter((/** @type {any} */ t) => free.includes(t) && !own.includes(t)), held = own.length + part.length;
      where = !ex.length ? 'none' : !free.length ? 'bound' : own.length === free.length ? 'exact' : held === free.length ? 'within' : held ? 'partly' : 'unmapped';
    }
  }
  return { saved: { ...saved, key: 'saved' }, where: where && { q: Q.where, id: where, key: 'where', says: Q.where.states[where].says }, agree: sel && !sel.none ? { ...agreeOf(D, S, dests), key: 'agree' } : null, dests };
}
/** Did the selected behavior agree: only this case's observations, on this visit, of the steps the selection went to. @param {any} D @param {any} S @param {any[]} dests */
function agreeOf(D, S, dests) {
  const I = insOf(D, S), X = S.insp, Q = D.inspect.questions.agree, k = caseOf(D, S), main = mainOf(I);
  const words = (/** @type {string} */ id, /** @type {string} */ says) => ({ q: Q, id, says });
  if (!I.cases.length && !I.helper) return words('unobserved', D.inspect.absent.comparison);
  if (X.precision === 'line') return words('unobserved', D.inspect.selection.lineAgree);
  if (lostPair(I, X)) return words('unavailable', D.inspect.pairs.noOriginalSays);
  if (X.unmatched) return words('unavailable', D.inspect.unmatched.says);
  const base = basePair(D.inspections[I.id]);
  if (base && X.pair !== base) { const P = I.pairs.find((/** @type {any} */ p) => p.id === base); return k ? words('stale', fill(D.inspect.pairs.staleSays, { pair: P.word })) : words('unavailable', I.pairs.find((/** @type {any} */ p) => p.id === X.pair).comparison.says); }
  if (!k) return words('unobserved', D.inspect.selection.noCaseYet);
  const v = { case: k.word, visit: D.inspect.compare.visitWords[X.visit] };
  const steps = new Set(dests.filter((r) => r.circuit === main.id).map((r) => r.step));
  const seen = k.observations.filter((/** @type {any} */ o) => o.step && steps.has(o.step) && o.visit === X.visit);
  if (seen.some((/** @type {any} */ o) => !o.same)) return words('differs', fill(Q.states.differs.says, v));
  if (seen.length) return words('matched', fill(Q.states.matched.says, v));
  const run = k.runs[X.visit], calls = run.steps.filter((/** @type {any} */ s) => steps.has(s.name) && s.kind === 'call');
  if (calls.length && calls.every((/** @type {any} */ s) => s.skipped)) return words('skipped', fill(Q.states.skipped.says, v));
  return words('unobserved', fill(Q.states.unobserved.says, v));
}
/** The case applied, if one is. @param {any} D @param {any} S */
const caseOf = (D, S) => (S.insp.applied ? insOf(D, S).cases.find((/** @type {any} */ c) => c.id === S.insp.applied) ?? null : null);

// ------------------------------------------------------------------ the address

/** The address of what is open: the file, the pair, the selection, the step, the case and the visit, by reference. @param {any} D @param {any} S */
function inspectionAddressOf(D, S) {
  const I = insOf(D, S), X = S.insp, A = D.inspect.address, sel = X.sel, line = sel ? linesOf(D, I).starts[sel.line - 1] : 0;
  const q = [['frontend','inspect'], [A.frontend, encodeURIComponent(I.listing)], ['pair', pairKey(D, X, X.pair)]];
  if (sel) q.push(['at', sel.whole ? `${sel.line}` : `${sel.line}:${sel.s - line + 1}-${sel.e - line}`]);
  if (X.step) q.push(['step', X.step]);
  if (X.step && X.circuit && X.circuit !== I.inspect.circuit) q.push(['in', X.circuit]);
  if (X.applied) q.push(['case', X.applied], ['visit', X.visit]);
  if (X.precision !== 'exact') q.push(['positions', X.precision]);
  return `${A.base}?${q.map(([k, v]) => `${k}=${v}`).join('&')}`;
}
/** A pair as the address names it: its original's and its writing's digests, short. @param {any} D @param {any} X @param {string} p */
function pairKey(D, X, p) {
  const B = D.inspections[X.id], P = (B.pairs ?? []).find((/** @type {any} */ x) => x.id === p);
  if (!B.pairs.length) return B.key;
  if (P?.original === 'unavailable') return `none.${P.writing === 'was' ? B.writing.was.run.slice(0, 12) : ''}`;
  const I = writingOf(D, X.id, { ...X, pair: p, file: null });
  return `${I.original.full.slice(7, 19)}.${I.writing.digest.slice(7, 19)}`;
}
/** The state an address names, on the inspection it names. @param {any} D @param {any} X @param {string} addr */
function fromAddress(D, X, addr) {
  const q = new URLSearchParams(addr.split('?')[1] ?? ''), at = q.get('at');
  const named = (X.pairs ?? []).find((/** @type {string} */ p) => pairKey(D, X, p) === q.get('pair')) ?? X.pair;
  const I = writingOf(D, X.id, { ...X, pair: named }), newest = (X.pairs ?? []).at(-1);
  const out = { ...X, mode: 'code', pair: named, link: named !== newest && (X.pairs ?? []).length > 1 ? 'stale' : null, sel: null, step: null, circuit: null, dest: 0, why: false, meaning: false, raw: false, applied: null, obs: null, changed: false, precision: !I.exact || q.get('positions') === 'line' ? 'line' : 'exact', hist: [], fwd: [] };
  if (q.has('pair') && !X.pairs.length && q.get('pair') !== pairKey(D,X,named)) throw Error('STALE_INSPECTION');
  if (!at && !q.has('step') && !q.has('case') && decOf(D, I)) out.mode = 'file';
  if (at && /^[1-9][0-9]*(?::[1-9][0-9]*-[1-9][0-9]*)?$/.test(at) && Number(at.split(':')[0]) <= I.reading.lines[1]) {
    const [L, cols] = at.split(':'), line = Number(L);
    if (!cols || !I.exact) out.sel = selectLine(D, I, line);
    else { const [a, b] = cols.split('-').map(Number), base = linesOf(D, I).starts[line - 1], s = base + a - 1, e = base + b, node = I.reading.nodes.findIndex((/** @type {any} */ n) => n.s === s && n.e === e); out.sel = { s, e, line, ...(node >= 0 ? { node } : {}) }; }
  }
  if (out.sel && (out.sel.e > I.code.length || out.sel.e < out.sel.s)) out.sel = null;
  if (out.sel && circuitIn(I,q.get('in') ?? I.inspect.circuit)?.source.steps.some((/** @type {any} */ st) => st.name === q.get('step'))) { out.step = q.get('step'); out.circuit = q.get('in') ?? I.inspect.circuit; out.dest = Math.max(0, destinationsOf(D, I, out.sel).findIndex((/** @type {any} */ r) => r.step === out.step && r.circuit === out.circuit)); }
  const k = I.cases.find((/** @type {any} */ c) => c.id === q.get('case'));
  if (k) { out.applied = k.id; out.pick = k.id; out.visit = k.visits.find((/** @type {any} */ v) => v.id === q.get('visit'))?.id ?? k.visits[0]?.id; out.from = k.from; out.to = k.to; }
  return out;
}

// ------------------------------------------------------------------ state and presses

/** @param {any} D @param {any} sc */
export function inspectInitial(D, sc) {
  if (!sc.inspects) return null;
  const B = D.inspections[sc.inspects], checked = basePair(B);
  const X = { id: sc.inspects, sel: null, step: null, circuit: null, dest: 0, why: false, meaning: false, raw: false, hist: [], fwd: [], pick: null, from: '', to: '', applied: null, visit: 'from', obs: null, changed: false, precision: 'exact', link: null, acked: [], wide: null, focus: null,
    pairs: sc.pairs ?? (checked ? [checked] : []), pair: sc.pair ?? checked, mode: sc.mode ?? (!sc.opens && D.decompositions?.[sc.inspects] ? 'file' : 'code'), uc: null, scenario: null, uvisit: null, prop: null, decisions: {}, src: null, shared: null, variant: sc.variant ?? null, inferred: sc.inferred ?? null, store: [], draft: null, editing: false, mwhy: false, file: null, caller: null, found: null, index: false, ix: null, group: null, unmatched: null, orphan: null };
  return sc.opens ? { ...fromAddress(D, X, sc.opens), link: X.link ?? 'reopened' } : X;
}
/**
 * Where an offset of one pair's original stands in another's: through the base, by the edits each pair makes to it (each a find on its
 * line replaced by its put), the code after an edit moved by what the edit added. @param {any} B @param {string | null} pair @param {number} at @param {number} dir 1 from the base to the pair, -1 back
 */
function shiftOf(B, pair, at, dir) {
  const P = (B.pairs ?? []).find((/** @type {any} */ p) => p.id === pair);
  if (!P?.edits) return { at, inside: null };
  const lines = B.code.split('\n'), starts = lines.reduce((/** @type {number[]} */ a, /** @type {string} */ l, /** @type {number} */ i) => (a.push(i ? a[i - 1] + lines[i - 1].length + 1 : 0), a), []);
  const es = P.edits.filter((/** @type {any} */ e) => e.file === 'original').map((/** @type {any} */ e) => ({ a: starts[e.line - 1] + lines[e.line - 1].indexOf(e.find), was: e.find.length, now: e.put.length })).sort((x, y) => x.a - y.a);
  let delta = 0;
  for (const e of es) {
    const a = e.a + (dir > 0 ? 0 : delta), len = dir > 0 ? e.was : e.now, other = dir > 0 ? e.now : e.was;
    if (at < a) break;
    if (at < a + len) return { at, inside: { a: a + (dir > 0 ? delta : -delta), len: other } };
    delta += e.now - e.was;
  }
  return { at: at + (dir > 0 ? delta : -delta), inside: null };
}
/** A selection carried from one pair's original to another's: the same code where it stands there, or what an edit put in its place. @param {any} D @param {any} from @param {any} to @param {any} sel */
function carrySel(D, from, to, sel) {
  const B = D.inspections[from.id], map = (/** @type {number} */ o) => { const b = shiftOf(B, from.pair, o, -1); if (b.inside) return b; return shiftOf(B, to.pair, b.at, 1); };
  const a = map(sel.s), b = map(Math.max(sel.s, sel.e - 1));
  const region = a.inside ?? b.inside;
  let s = a.inside ? a.inside.a : a.at, e = b.inside ? b.inside.a + b.inside.len : b.at + 1;
  if (region) { const inner = to.reading.nodes.filter((/** @type {any} */ n) => n.s >= region.a && n.e <= region.a + region.len).sort((x, y) => (y.e - y.s) - (x.e - x.s))[0]; if (inner && a.inside && b.inside) { s = inner.s; e = inner.e; } }
  const node = to.reading.nodes.findIndex((/** @type {any} */ n) => n.s === s && n.e === e);
  return { s, e, line: lineAtOf(linesOf(D, to).starts, s), ...(sel.whole ? { whole: true } : {}), ...(node >= 0 ? { node } : {}) };
}
/** The pair that is the inspection itself: the one with no edits whose original was retained. @param {any} B */
const basePair = (B) => (B.pairs ?? []).find((/** @type {any} */ p) => !p.edits && !p.boundary && !p.original)?.id ?? null;
/** The pair shown, if its original wasn't retained. @param {any} I @param {any} X */
const lostPair = (I, X) => (I.pairs ?? []).find((/** @type {any} */ p) => p.id === X.pair && p.original === 'unavailable') ?? null;
/** The selection moves, the one before kept for Back. @param {any} D @param {any} I @param {any} X @param {any} sel @param {string | null} [step] @param {string | null} [circuit] the circuit the step is in */
function moveTo(D, I, X, sel, step = null, circuit = null) {
  if (X.sel && X.sel.s === sel.s && X.sel.e === sel.e && !!X.sel.whole === !!sel.whole && X.step === step && (!step || X.circuit === circuit)) { X.focus = null; return; }
  if (X.sel) X.hist = [...X.hist, { sel: X.sel, step: X.step, circuit: X.circuit, dest: X.dest }];
  X.fwd = [];
  X.sel = sel; X.step = step; X.focus = null; X.obs = null;
  if (step) X.circuit = circuit;
  X.dest = step ? Math.max(0, destinationsOf(D, I, sel).findIndex((/** @type {any} */ r) => r.step === step && r.circuit === circuit)) : 0;
  if (!step) X.circuit = destinationsOf(D, I, sel)[0]?.circuit ?? X.circuit;
}
/** The circuit a step press means: the open destination's, the explanation's, else the one drawn. @param {any} D @param {any} I @param {any} X @param {string} step */
function circuitFor(D, I, X, step) {
  const rev = D.meaning.inspections[I.id]?.revision;
  const open = X.precision === 'line' ? null : destinationsOf(D, I, X.sel)[X.dest]?.circuit;
  return [open, X.meaning ? rev?.circuit : null, drawnOf(D, I, X), rev?.circuit].find((c) => c && namesOf(circuitIn(I, c)).includes(step)) ?? null;
}
/** Go to a step of a circuit: its code selected, the step open. @param {any} D @param {any} I @param {any} X @param {string} step @param {string | null} circuit */
const goStep = (D, I, X, step, circuit) => {
  if (X.precision === 'line' && circuit) {
    const tr = stepOf(I, circuit, step).trace;
    if (tr) moveTo(D, I, X, selectLine(D, I, tr.line), step, circuit);
    else { X.orphan = { circuit, step }; X.circuit = circuit; X.sel = null; }
    return;
  }
  if (circuit && relsOf(D, I).some((/** @type {any} */ r) => r.circuit === circuit && r.step === step)) moveTo(D, I, X, selectStep(D, I, circuit, step), step, circuit); };
/** @param {any} D @param {any} s @param {string} k @param {string} id @param {string} t */
export function inspectApply(D, s, k, id, t) {
  if (k === 'insp') { s.screen = 'inspect'; s.insp = { ...s.insp, id }; return true; }
  if (!s.insp || s.screen !== 'inspect') return false;
  const X = (s.insp = { ...s.insp, link: s.insp.link === 'copied' && t !== 'link:open' ? null : s.insp.link }), I = insOf(D, s);
  if (t !== 'link:open' && t !== 'link:copy' && X.link === 'reopened') X.link = null;
  if (['at', 'line', 'part', 'crumb', 'ref', 'first', 'precision', 'found', 'group'].includes(k)) X.meaning = false;
  if (['at', 'line', 'part', 'crumb', 'ref', 'dest', 'found'].includes(k)) { X.group = null; X.orphan = null; }
  if (k !== 'mean' && t !== 'link:open' && X.editing && !t.startsWith('input:')) X.editing = false;
  if (k === 'at') { const [L, C] = id.split(':').map(Number), sel = selectAt(D, I, L, C); moveTo(D, I, X, X.precision === 'line' && !sel.none ? selectLine(D, I, L) : sel); }
  else if (k === 'line') {
    moveTo(D, I, X, selectLine(D, I, Number(id)));
    if (X.precision === 'line') X.circuit = creditedOf(I, Number(id))[0]?.c.id ?? I.inspect.circuit;
  }
  else if (k === 'spot' || k === 'browse') {
    const cid = drawnOf(D, I, X), c = circuitIn(I, cid);
    const drawing = inspectionDrawing(D, s);
    const { src, focus } = drawing ? { src: drawing.src, focus: drawing.step } : reviewSteps(D, I, X, c);
    const names = src.steps.map((/** @type {any} */ st) => st.name);
    const step = k === 'spot' ? id : names[names.indexOf(focus) + (id === 'prev' ? -1 : 1)];
    if (step && names.includes(step)) {
      X.group = null; X.orphan = null; X.found = null; X.meaning = false;
      goStep(D, I, X, step, cid);
    }
  }
  else if (k === 'credit') { const [circuit, step] = id.split('/'); goStep(D, I, X, step, circuit); }
  else if (t === 'goto') { const L = Number(s.form['insp-goto']); if (L >= 1 && L <= linesOf(D, I).raw.length) X.focus = L; }
  else if (t === D.inspect.source.returnAction) X.focus = null;
  else if (k === 'crumb') { const i = nodeOfCrumb(D, I, id), n = I.reading.nodes[i]; if (n) moveTo(D, I, X, { s: n.s, e: n.e, line: lineAtOf(linesOf(D, I).starts, n.s), node: i }); }
  else if (k === 'part' && id.startsWith('operation:')) {
    const cid = drawnOf(D, I, X), name = id.slice(10), suffix = D.X.D.sej.derives.requestSuffix;
    const request = name.endsWith(suffix) && !namesOf(circuitIn(I, cid)).includes(name);
    goStep(D, I, X, request ? name.slice(0, -suffix.length) : name, cid);
  }
  else if (k === 'ref') goStep(D, I, X, id, circuitFor(D, I, X, id));
  else if (k === 'dest') { const ds = destinationsOf(D, I, X.sel), n = ds.length; X.dest = id === 'prev' ? (X.dest + n - 1) % n : id === 'next' ? (X.dest + 1) % n : Number(id) - 1; X.step = ds[X.dest]?.step ?? null; X.circuit = ds[X.dest]?.circuit ?? X.circuit; }
  else if (t === 'why') X.why = !X.why;
  else if (t === 'names') X.raw = !X.raw;
  else if (t === 'meaning') X.meaning = !X.meaning;
  else if (k === 'meaning') goStep(D, I, X, id, circuitFor(D, I, X, id));
  else if (t === 'back' && X.hist.length) { X.fwd = [{ sel: X.sel, step: X.step, circuit: X.circuit, dest: X.dest }, ...X.fwd]; Object.assign(X, X.hist.at(-1)); X.hist = X.hist.slice(0, -1); X.focus = null; }
  else if (t === 'forward' && X.fwd.length) { X.hist = [...X.hist, { sel: X.sel, step: X.step, circuit: X.circuit, dest: X.dest }]; Object.assign(X, X.fwd[0]); X.fwd = X.fwd.slice(1); X.focus = null; }
  else if (k === 'case') { const c = I.cases.find((/** @type {any} */ x) => x.id === id); X.pick = id; X.from = c.from; X.to = c.to; s.form = { ...s.form, 'insp-from': c.from, 'insp-to': c.to }; }
  else if (t === 'apply') {
    const from = s.form['insp-from'] ?? X.from, to = s.form['insp-to'] ?? X.to, c = I.cases.find((/** @type {any} */ x) => x.from === from && x.to === to);
    X.from = from; X.to = to; X.applied = c?.id ?? null; X.pick = c?.id ?? X.pick; X.visit = 'from'; X.obs = null; X.changed = false;
    X.unmatched = c || (!from && !to) ? null : { from, to };
  }
  else if (k === 'visit') { X.visit = id; X.obs = null; }
  else if (k === 'obs') { X.obs = X.obs === id ? null : id; const o = caseOf(D, s)?.observations.find((/** @type {any} */ x) => x.id === id); if (o?.visit) X.visit = o.visit; }
  else if (t === 'first') {
    const c = caseOf(D, s), o = c?.observations[c.first];
    if (o) { X.obs = o.id; if (o.visit) X.visit = o.visit; if (o.step) goStep(D, I, X, o.step, I.inspect.circuit); X.obs = o.id; }
  }
  else if (t === 'changed') X.changed = !X.changed;
  else if (t === 'ack') { const c = caseOf(D, s); if (c) X.acked = [...new Set([...X.acked, `${c.id}:${c.observations[c.first]?.id}`])]; }
  else if (t === 'link:copy') X.link = 'copied';
  else if (t === 'link:open') { const kept = { hist: X.hist, fwd: X.fwd, acked: X.acked, store: X.store, decisions: X.decisions, mode: X.mode, uc: X.uc, scenario: X.scenario, uvisit: X.uvisit, prop: X.prop }; const R = fromAddress(D, X, inspectionAddressOf(D, s)); Object.assign(X, R, kept, { link: R.link ?? 'reopened', draft: null, editing: false }); }
  else if (k === 'precision') { X.precision = id; if (X.sel && !X.sel.none && id === 'line') { X.hist = [...X.hist, { sel: X.sel, step: X.step, circuit: X.circuit, dest: X.dest }]; X.sel = selectLine(D, I, X.sel.line); X.step = null; X.dest = 0; } }
  else if (k === 'wide') X.wide = X.wide === id ? null : id;
  else if (k === 'pair') {
    // The selection follows its code into the other pair, through the edits between them; a lost original keeps it for later.
    const to = writingOf(D, X.id, { ...X, pair: id }), was = lostPair(I, X) ? null : I;
    if (X.sel && was && !lostPair(to, { pair: id })) { X.sel = carrySel(D, was, to, X.sel); const ds = destinationsOf(D, to, X.sel); X.dest = Math.max(0, ds.findIndex((/** @type {any} */ r) => r.step === X.step && r.circuit === X.circuit)); }
    X.pair = id; X.obs = null; X.draft = null; X.editing = false; X.hist = []; X.fwd = []; if (X.link === 'stale') X.link = null;
  }
  else if (k === 'follow') {
    // Into the file a call's function is imported from: its function selected, the caller kept whole for the way back.
    const [hid, name] = id.split('/'), B = D.inspections[X.id], h = B.helpers.find((/** @type {any} */ x) => x.id === hid);
    const next = { ...X, file: hid, caller: X, sel: null, step: null, circuit: `${helperId(B, h)}-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`, dest: 0, hist: [], fwd: [], focus: null, obs: null, found: null, group: null, index: false, meaning: false };
    const H = writingOf(D, X.id, next), c = circuitIn(H, next.circuit);
    if (c) { next.sel = { s: c.span[0], e: c.span[1], line: c.line }; next.focus = c.line; }
    s.insp = next;
  }
  else if (t === 'callsite' && X.caller) s.insp = { ...X.caller, store: X.store, draft: X.draft };
  else if (k === 'group') {
    const d = drawnOf(D, I, X), g = meaningOf(D, I, d).groups.find((/** @type {any} */ x) => x.id === id), rs = g ? relsOf(D, I).filter((/** @type {any} */ r) => r.circuit === d && g.steps.includes(r.step)) : [];
    if (id === 'all') { X.group = 'all'; X.sel = null; X.step = null; X.circuit = d; X.dest = 0; }
    else if (rs.length) { const a = Math.min(...rs.map((/** @type {any} */ r) => r.start)), b = Math.max(...rs.map((/** @type {any} */ r) => r.end)); moveTo(D, I, X, { s: a, e: b, line: lineAtOf(linesOf(D, I).starts, a) }); X.circuit = d; X.group = id; }
    else if (g) X.group = id;
  }
  else if (t === 'find') X.found = String(s.form['insp-find'] ?? '').trim() || null;
  else if (t === 'find:clear') { X.found = null; s.form = { ...s.form, 'insp-find': '' }; }
  else if (k === 'found') { const [c, step] = id.split('/'); X.found = null; if (step) goStep(D, I, X, step, c); else { const x = circuitIn(I, c); moveTo(D, I, X, x.span ? { s: x.span[0], e: x.span[1], line: x.line } : selectLine(D, I, x.line)); X.circuit = c; } }
  else if (k === 'mean') reviewPress(D, s, I, X, id);
  else if (k === 'mode') { X.mode = id; X.src = null; if (id === 'file') { X.uc = null; X.scenario = null; } }
  else if (k === 'uc') { X.mode = 'usecase'; X.uc = id; X.scenario = null; X.src = null; }
  else if (k === 'uv') X.uvisit = id;
  else if (k === 'sc') { const sc = decOf(D, I).scenarios.find((/** @type {any} */ x) => x.id === id), r = codeOfAt(D, I, sc.at); X.mode = 'code'; X.scenario = id; X.uc = sc.responsibility; X.src = null; X.shared = null;
    // A scenario cut from part of a function selects its code; a whole function's is framed on its circuit, nothing selected.
    if (sc.at.from) moveTo(D, I, X, { s: r.s, e: r.e, line: r.line }); else { if (X.sel) X.hist = [...X.hist, { sel: X.sel, step: X.step, circuit: X.circuit, dest: X.dest }]; X.sel = null; X.step = null; X.dest = 0; }
    X.circuit = `${I.id}-${sc.at.circuit}`; X.focus = r.line; }
  else if (k === 'sh') { if (!helpersOf(D, I, X).viewOf({ circuit: id })) return true; const c = circuitIn(I, `${I.id}-${id}`); X.mode = 'code'; X.scenario = null; X.shared = id; moveTo(D, I, X, { s: c.span[0], e: c.span[1], line: c.line }); X.circuit = c.id; X.focus = c.line; }
  else if (k === 'occ') { const [c, step] = id.split('/'); X.mode = 'code'; goStep(D, I, X, step, c); }
  else if (k === 'prop') { X.mode = 'proposal'; X.prop = id; X.ptie = null; X.row = null; }
  else if (k === 'site') { const p = decOf(D, I).proposals.find((/** @type {any} */ x) => x.id === X.prop), at = p.sites[Number(id)].at, r = codeOfAt(D, I, at); X.mode = 'code'; X.scenario = null; moveTo(D, I, X, { s: r.s, e: r.e, line: r.line }); X.circuit = `${I.id}-${at.circuit}`; X.focus = r.line; }
  // An accepted merge written: the same file at the module's next boundary revision, the pair that realizes it opened on the proposal.
  else if (k === 'write') { const p = (I.pairs ?? []).find((/** @type {any} */ y) => y.boundary?.extract.some((/** @type {any} */ e) => e.proposal === id)); if (p && X.decisions?.[id]?.decision === 'accept') { X.pairs = [...new Set([...(X.pairs ?? []), p.id])]; X.pair = p.id; X.mode = 'proposal'; X.prop = id; X.ptie = null; X.row = null; X.sejw = false; } }
  else if (t === 'written-sej') X.sejw = !X.sejw;
  else if (k === 'decide') { const [p, d] = id.split(':'), W = D.inspect.review; X.decisions = { ...X.decisions, [p]: { decision: d, by: W.by, at: W.at || new Date().toISOString(), basis: I.writing.digest } }; }
  else if (k === 'src') X.src = X.src === id ? null : id;
  else if (k === 'ext' || k === 'pending') X.src = null;
  else if (k === 'row') { X.row = id; X.ptie = null; X.bh = null; }
  else if (k === 'ptie') { X.row = null; X.ptie = X.ptie === Number(id) ? null : Number(id); }
  else if (k === 'bh') { X.row = null; X.bh = X.bh === id ? null : id; }
  else if (k === 'caret') caretPress(D, I, X, id);
  else if (k === 'jump') jumpPress(D, s, I, X, id);
  else if (k === 'side') X.side = id;
  else if (k === 'layout') X.narrow = id === 'narrow';
  else if (k === 'src') X.focus = null;
  else if (t === 'index') X.index = !X.index;
  else if (k === 'ix') X.ix = id === 'back' ? null : id;
  else if (k === 'ixi') { const [key, n] = id.split(':'), it = indexOf(D, I, X)[key]?.items[Number(n)]; X.index = false; if (it?.step && !it.range) { X.orphan = { circuit: it.circuit, step: it.step }; } else if (it?.step) { X.orphan = null; goStep(D, I, X, it.step, it.circuit); } else if (it?.range) { X.orphan = null; moveTo(D, I, X, { s: it.range[0], e: it.range[1], line: lineAtOf(linesOf(D, I).starts, it.range[0]) }); } }
  else return false;
  return true;
}
/** Every press the inspection draws now. @param {any} D @param {any} S @param {Set<string>} out */
export function inspectTargets(D, S, out) {
  if (!S.insp) return;
  const I = insOf(D, S);
  if (S.screen === 'files' && S.folder === folderOf(D, I)) out.add(`insp:${I.id}`);
  if (S.screen !== 'inspect') return;
  const X = S.insp, R = I.reading, [a, b] = R.lines;
  decomposeTargets(D, S, I, helpersOf(D, I, X), out);
  if (X.mode !== 'code' && decOf(D, I)) { for (const x of ['back', 'forward', 'link:copy', 'link:open', 'precision:exact', 'precision:line', 'layout:narrow', 'layout:desktop', 'fv:saved', 'fv:incomplete', ...(I.evidence.differs.length ? ['fv:differs'] : []), ...(I.variant ? ['fv:variant'] : [])]) out.add(x); for (const p of X.pairs ?? []) out.add(`pair:${p}`); if (X.src) out.add(`src:${X.src}`); return; }
  if (X.shared) for (const o of occurrencesOf(I, `${I.id}-${X.shared}`)) out.add(`occ:${o.circuit}/${o.step}`);
  if (X.precision === 'line' && X.sel) for (const { c, steps } of creditedOf(I, X.sel.line)) for (const step of steps) out.add('credit:' + c.id + '/' + step);
  for (const t of R.tokens) out.add(`at:${t.l}:${t.c}`);
  for (let L = a; L <= b; L++) out.add(`line:${L}`);
  for (const x of ['input:insp-goto', 'goto', 'back', 'forward', 'link:copy', 'link:open', 'precision:exact', 'precision:line', 'apply', 'input:insp-from', 'input:insp-to', 'zoom:in', 'zoom:out', 'zoom:fit', 'wide:src', 'wide:board', 'wide:sel', 'wide:cmp']) out.add(x);
  if (X.focus && X.sel) out.add(D.inspect.source.returnAction);
  for (const v of ['saved', 'incomplete', ...(I.evidence.differs.length ? ['differs'] : [])]) out.add(`fv:${v}`);
  for (const v of (caseOf(D, S) ?? I.cases[0])?.visits ?? []) out.add(`visit:${v.id}`);
  for (const c of I.cases) out.add(`case:${c.id}`);
  for (const p of X.pairs ?? []) out.add(`pair:${p}`);
  if (I.variant) out.add('fv:variant');
  if (I.helper && X.caller?.applied) for (const v of writingOf(D, X.caller.id, X.caller).cases.find((/** @type {any} */ c) => c.id === X.caller.applied)?.visits ?? []) out.add(`visit:${v.id}`);
  for (const x of ['input:insp-find', 'find', 'index', 'mean:why']) out.add(x);
  if (X.found) { out.add('find:clear'); for (const f of foundOf(D, I, X.found)) out.add(`found:${f.circuit}${f.step ? `/${f.step}` : ''}`); }
  if (X.caller) out.add('callsite');
  for (const x of ['src:caret', 'layout:narrow', 'layout:desktop', 'side:code', 'side:circuit', ...Object.values(D.inspect.keys.map.src)]) out.add(x);
  out.add('group:all');
  for (const g of meaningOf(D, I, drawnOf(D, I, X)).groups) out.add(`group:${g.id}`);
  if (X.index) { const ix = indexOf(D, I, X); for (const key of Object.keys(ix)) out.add(`ix:${key}`); out.add('ix:back'); if (X.ix) ix[X.ix].items.forEach((/** @type {any} */ _, /** @type {number} */ n) => out.add(`ixi:${X.ix}:${n}`)); }
  if (!I.exact) out.delete('precision:exact');
  const open = openStep(D, I, X);
  if (open) { for (const m of ['accept', 'edit', 'reject']) out.add(`mean:${m}`); if (X.editing) { out.add('mean:save'); out.add('mean:cancel'); out.add('input:insp-label'); out.add('input:insp-why'); } const f = followOf(D, I, open); if (f) out.add(`follow:${f.helper}/${f.name}`); }
  const A = answersOf(D, S);
  out.add('qa:saved');
  out.add('names');
  out.add('meaning');
  const drawn = circuitIn(I, drawnOf(D, I, X)), rev = D.meaning.inspections[I.id]?.revision;
  if (X.meaning) for (const step of [...namesOf(drawn), ...(rev ? namesOf(circuitIn(I, rev.circuit)) : [])]) out.add('meaning:' + step);
  if (X.sel) out.add('qa:where');
  if (X.sel && !X.sel.none) { out.add('qa:agree'); out.add('why'); A.dests.forEach((_, i) => out.add(`dest:${i + 1}`)); if (A.dests.length > 1) { out.add('dest:prev'); out.add('dest:next'); } }
  for (const c of crumbsOf(D, S)) if (c.i >= 0) out.add(`crumb:${c.at}`);
  for (const t of ['zoom:focus', 'browse:prev', 'browse:next']) out.add(t);
  for (const step of drawn.source.steps) {
    out.add('part:operation:' + step.name);
    if (step.provider) out.add('part:operation:' + step.name + D.X.D.sej.derives.requestSuffix);
    out.add('spot:' + step.name);
  }
  const d = A.dests[X.dest];
  if (d) for (const r of refsOf(I, d.circuit, d.step)) out.add(`ref:${r}`);
  if (d) for (const x of readersIn(I, d.circuit)[d.step] ?? []) out.add(`ref:${x.step}`);
  const k = caseOf(D, S);
  if (k) { for (const v of k.visits) out.add(`visit:${v.id}`); for (const o of k.observations) out.add(`obs:${o.id}`); if (k.first >= 0) { out.add('first'); out.add('changed'); out.add('ack'); } }
}
/** A press that needs the inspection open first: the file's row on Files opens it. @param {any} D @param {any} S @param {string} t */
export function inspectVia(D, S, t) {
  if (S.insp && S.screen === 'inspect') {
    if (S.insp.mode === 'code' || /^(mode|uc|uv|sc|sh|pending|prop|row|ptie|bh|site|decide|src|ext|pair|link|back|forward|precision|layout|fv|qa|occ)(:|$)/.test(t)) return null;
    const T = new Set(); inspectTargets(D, S, T);
    return T.has(t) ? null : 'mode:code';
  }
  if (!S.insp || S.screen === 'inspect') return null;
  const k = t.split(':')[0], I = insOf(D, S);
  if (k === 'insp') return S.screen !== 'files' ? 'view:files' : S.folder !== folderOf(D, I) ? `folder:${folderOf(D, I)}` : null;
  if (/^(at|line|goto|crumb|ref|dest|why|case|apply|visit|obs|first|changed|ack|back|forward|link|precision|return|pair|follow|callsite|group|find|found|mean|index|ix|ixi)$/.test(k) || t.startsWith('input:insp-')) return S.screen === 'files' ? `insp:${S.insp.id}` : 'view:files';
  return null;
}
/** Where a call can be followed: an import call whose function a helper file gives. @param {any} D @param {any} I @param {any} d */
function followOf(D, I, d) {
  if (!d || I.helper || !d.step.startsWith(`${D.reader.host.import}-`)) return null;
  const name = stepOf(I, d.circuit, d.step).step?.expression?.fields?.name;
  const imp = I.reading.nodes.find((/** @type {any} */ n) => n.t === 'ImportDeclaration' && new RegExp(`\\b${name}\\b`).test(I.code.slice(n.s, n.e)));
  const h = imp && (I.helpers ?? []).find((/** @type {any} */ x) => I.code.slice(imp.s, imp.e).includes(`'${x.from}'`));
  return h ? { helper: h.id, name, file: h.path.split('/').at(-1) } : null;
}
/** The folder of the listing the inspected file is in. @param {any} D @param {any} I */
const folderOf = (D, I) => D.inventory.files.find((/** @type {any} */ f) => f.id === I.listing)?.folder;
/** The steps a step reads, in its circuit, by name. @param {any} I @param {string} circuit @param {string} step */
const refsOf = (I, circuit, step) => [...new Set(Object.entries(readersIn(I, circuit)).filter(([, xs]) => /** @type {any[]} */ (xs).some((x) => x.step === step)).map(([p]) => p))];

// ------------------------------------------------------------------ review, search and the index

/**
 * The review of a step's name, with the code in view: its status (Inferred, Reviewed, Unsaved, Needs review, Purpose unknown, Rejected),
 * Accept, Edit and Reject, the edit shown before it is saved, the evidence behind the name (Why this name?) and its history. Nothing here
 * changes a step, a link or a verdict. @param {any} D @param {any} I @param {any} X @param {any} d
 */
function reviewHtml(D, I, X, d) {
  const W = D.inspect.review, M = meaningOf(D, I, d.circuit), [label] = M.steps[d.step], typed = String(I.form?.['insp-label'] ?? label).trim();
  const st = W.states[X.editing && typed !== label ? 'unsaved' : M.status[d.step]];
  const status = `<span class="chips fk-g"><span class="chip tone-${st.tone}" tabindex="0" aria-label="${esc(st.word)}">${icon(st.glyph)}<span class="chip-w">${esc(st.word)}</span><span class="pop" role="tooltip"><b>${esc(st.word)}</b><span>${esc(st.says)}</span></span></span></span>`;
  const acts = X.editing
    ? `<label class="fk-tf fk-label"><small>${esc(W.label)}</small><input data-t="input:insp-label" data-form="insp-label" value="${esc(String(I.form?.['insp-label'] ?? label))}" spellcheck="false"></label><label class="fk-tf fk-label fk-labelwhy"><small>${esc(W.explain)}</small><textarea data-t="input:insp-why" data-form="insp-why" rows="2" spellcheck="false">${esc(String(I.form?.['insp-why'] ?? M.steps[d.step][1]))}</textarea></label>${btn('mean:save', `${icon('check')}<span>${esc(W.save)}</span>`, 'act primary')}${btn('mean:cancel', `<span>${esc(W.cancel)}</span>`, 'act')}${typed !== label ? `<div class="fk-two fk-change"><span><small>${esc(W.before)}</small><b>${esc(label)}</b></span><span><small>${esc(W.after)}</small><b>${esc(typed)}</b></span></div>` : ''}`
    : `${btn('mean:accept', `${icon('check')}<span>${esc(W.accept)}</span>`, 'act')}${btn('mean:edit', `${icon('pencil')}<span>${esc(W.edit)}</span>`, 'act')}${btn('mean:reject', `${icon('x')}<span>${esc(W.reject)}</span>`, 'act')}`;
  // Why this name: the code it was read from, the rule, the SEJ fields, the steps that use it, and that the verdict stands apart.
  const rs = relsOf(D, I).filter((/** @type {any} */ r) => r.circuit === d.circuit && r.step === d.step), tr = stepOf(I, d.circuit, d.step).trace;
  const users = (readersIn(I, d.circuit)[d.step] ?? []).map((/** @type {any} */ r) => labelOf(D, I, d.circuit, r.step));
  const why = X.mwhy ? `<div class="fk-why"><dl><dt>${esc(W.ranges)}</dt><dd>${rs.map((/** @type {any} */ r) => `<span class="fk-range">${esc(fill(D.inspect.selection.lineAt, { line: r.line }))} <code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, I.code.slice(r.start, r.end).replace(/\s+/g, ' ').slice(0, 80))}</code></span>`).join('') || '—'}</dd>`
    + `<dt>${esc(W.rule)}</dt><dd>${tr ? `<b>${esc(tr.rule)}</b> · <code>${esc(tr.form)}</code>` : esc(D.inspect.index.unknownOrigin)}</dd>`
    + `<dt>${esc(W.fields)}</dt><dd>${[...new Set(rs.map((/** @type {any} */ r) => r.field ?? '/expression'))].map((f) => `<code>${esc(`/sources/${d.circuit}/steps/${stepOf(I, d.circuit, d.step).i}${f}`)}</code>`).join(' ')}</dd>`
    + `<dt>${esc(W.consumers)}</dt><dd>${users.length ? users.map(esc).join(' · ') : '—'}</dd></dl><p class="fk-quiet">${icon('shield')}${esc(W.verdict)}</p></div>` : '';
  // The history: what inference proposed, then each saved decision, the writing it was made on.
  const x = D.meaning.inspections[I.id]?.circuits[d.circuit], over = X.inferred?.[d.circuit]?.[d.step];
  const first = over || x?.steps[d.step] ? [`<li>${icon('sparkle')}<span>${esc(fill(W.entry.inferred, { run: W.run }))}: “${esc((over ?? x.steps[d.step])[0])}”</span></li>`] : [];
  const saved = (X.store ?? []).filter((/** @type {any} */ r) => r.circuit === d.circuit && r.step === d.step).map((/** @type {any} */ r) => `<li>${icon(r.decision === 'reject' ? 'x' : r.decision === 'edit' ? 'pencil' : 'check')}<span>${esc(fill(W.entry[r.decision], { by: r.by, label: r.label, was: r.was }))}<small>${esc(r.at)} · ${esc(fill(W.basis, { digest: r.basis.slice(7, 19) }))}</small></span></li>`);
  const history = first.length + saved.length ? `<h5>${icon('history')}<span>${esc(W.history)}</span></h5><ul class="fk-history">${[...first, ...saved].join('')}</ul>` : '';
  return `<div class="fk-review"><header>${icon('pencil')}<b>${esc(W.head)}</b>${status}${btn('mean:why', `${icon('question')}<span>${esc(W.why)}</span>`, `act${X.mwhy ? ' on' : ''}`)}</header><div class="fk-revacts">${acts}</div>${why}${history}</div>`;
}

/**
 * A reviewer's decision on the open step's name: Edit opens it, Save keeps the edit with the writing it was made on (the store a reload
 * restores), Accept keeps the proposed wording as reviewed, Reject returns the step to what it does. Nothing here touches the SEJ.
 * @param {any} D @param {any} s @param {any} I @param {any} X @param {string} id
 */
function reviewPress(D, s, I, X, id) {
  const d = openStep(D, I, X);
  if (id === 'why') { X.mwhy = !X.mwhy; return; }
  if (!d) return;
  const M = meaningOf(D, I, d.circuit), [label, why] = M.steps[d.step], W = D.inspect.review;
  const entry = (/** @type {string} */ decision, /** @type {any} */ x) => ({ circuit: d.circuit, step: d.step, decision, by: W.by, at: W.at || new Date().toISOString(), basis: M.digest, was: label, why, ...x });
  if (id === 'edit') { X.editing = true; s.form = { ...s.form, 'insp-label': label, 'insp-why': why }; return; }
  if (id === 'cancel') { X.editing = false; X.draft = null; return; }
  if (id === 'accept') X.store = [...X.store, entry('accept', { label })];
  else if (id === 'reject') X.store = [...X.store, entry('reject', { label })];
  else if (id === 'save') {
    const next = String(s.form['insp-label'] ?? '').trim(), says = String(s.form['insp-why'] ?? why).trim() || why;
    if (!next || (next === label && says === why)) { X.editing = false; return; }
    X.store = [...X.store, entry('edit', { label: next, why: says })];
  }
  X.editing = false; X.draft = null;
}
/** The tokens that run, in the file's order: where a caret moves. @param {any} D @param {any} I */
function execOf(D, I) { const key = `exec|${I.key}`; if (!memo.has(key)) memo.set(key, I.reading.tokens.filter((/** @type {any} */ t) => !D.inspect.constructs.inert.includes(t.k))); return memo.get(key); }
/**
 * A caret moved with the keys: token by token, a selection grown by a token either way, the token selected (as a click on it), or the
 * construct around the selection. @param {any} D @param {any} I @param {any} X @param {string} id
 */
function caretPress(D, I, X, id) {
  if (X.precision === 'line' && !I.exact) {
    const line = X.focus ?? X.sel?.line ?? 1;
    X.focus = Math.max(1, Math.min(I.reading.lines[1], line + (id === 'next' ? 1 : id === 'prev' ? -1 : 0)));
    if (id === 'select') { moveTo(D, I, X, selectLine(D, I, line)); X.circuit = creditedOf(I,line)[0]?.c.id ?? I.inspect.circuit; }
    return;
  }
  const ex = execOf(D, I), at = X.caret ?? Math.max(0, ex.findIndex((/** @type {any} */ t) => t.s >= (X.sel?.s ?? 0)));
  const R = I.reading, Lx = linesOf(D, I).starts;
  if (id === 'next' || id === 'prev') { X.caret = Math.min(ex.length - 1, Math.max(0, at + (id === 'next' ? 1 : -1))); return; }
  if (id === 'select') { const t = ex[at]; X.caret = at; moveTo(D, I, X, selectAt(D, I, t.l, t.c)); return; }
  if (id === 'extend-next' || id === 'extend-prev') {
    const sel = X.sel && !X.sel.none ? X.sel : { s: ex[at].s, e: ex[at].e }, fwd = id === 'extend-next';
    const n = fwd ? ex.findIndex((/** @type {any} */ t) => t.s >= sel.e) : ex.findLastIndex((/** @type {any} */ t) => t.e <= sel.s);
    if (n < 0) return;
    const s = Math.min(sel.s, ex[n].s), e = Math.max(sel.e, ex[n].e), node = R.nodes.findIndex((/** @type {any} */ x) => x.s === s && x.e === e);
    X.caret = n; moveTo(D, I, X, { s, e, line: lineAtOf(Lx, s), ...(node >= 0 ? { node } : {}) });
    return;
  }
  if (id === 'up' && X.sel && !X.sel.none) {
    let best = -1;
    R.nodes.forEach((/** @type {any} */ n, /** @type {number} */ i) => { if (n.s <= X.sel.s && X.sel.e <= n.e && (n.e - n.s) > (X.sel.e - X.sel.s) && (best < 0 || n.e - n.s < R.nodes[best].e - R.nodes[best].s)) best = i; });
    if (best >= 0) moveTo(D, I, X, { s: R.nodes[best].s, e: R.nodes[best].e, line: lineAtOf(Lx, R.nodes[best].s), node: best });
  }
}
/** The next or previous difference or gap, in the file's order: an observed difference opens its step, a gap selects its code. @param {any} D @param {any} s @param {any} I @param {any} X @param {string} id */
function jumpPress(D, s, I, X, id) {
  const k = caseOf(D, s), main = I.inspect.circuit, rels = relsOf(D, I);
  const diffs = (k?.observations ?? []).filter((/** @type {any} */ o) => !o.same && o.step && o.visit === X.visit).map((/** @type {any} */ o) => { const r = rels.find((/** @type {any} */ x) => x.circuit === main && x.step === o.step); return r && { s: r.start, step: o.step }; }).filter(Boolean);
  const ix = indexOf(D, I, X), gaps = ['arms', 'exits'].flatMap((key) => ix[key].items.filter((/** @type {any} */ x) => !x.ok && x.range).map((/** @type {any} */ x) => ({ s: x.range[0], e: x.range[1] })));
  const all = [...diffs, ...gaps].sort((a, b) => a.s - b.s), from = X.sel?.s ?? -1;
  const to = id === 'next' ? all.find((x) => x.s > from) ?? all[0] : [...all].reverse().find((x) => x.s < from) ?? all.at(-1);
  if (!to) return;
  if (to.step) goStep(D, I, X, to.step, main);
  else moveTo(D, I, X, { s: to.s, e: to.e, line: lineAtOf(linesOf(D, I).starts, to.s) });
  X.caret = execOf(D, I).findIndex((/** @type {any} */ t) => t.s >= X.sel.s);
}
/** The press a key makes with the focus on a target of the inspection: the map in data/inspect.json keys, and Enter or Space on a button presses it. @param {any} D @param {any} S @param {string} key @param {string} on */
export function inspectKey(D, S, key, on) {
  if (!S.insp || S.screen !== 'inspect') return null;
  const M = D.inspect.keys.map, region = on.startsWith('src:') ? 'src' : on;
  return M[region]?.[key] ?? (/^(Enter|Space)$/.test(key) && !on.startsWith('src:') && !on.startsWith('input:') ? on : null);
}
/** The step the selection has open, or the one the index opened without code. @param {any} D @param {any} I @param {any} X */
function openStep(D, I, X) {
  if (X.orphan) return { circuit: X.orphan.circuit, step: X.orphan.step };
  return X.precision === 'line' ? (X.step && X.circuit ? { step:X.step, circuit:X.circuit } : null) : destinationsOf(D, I, X.sel)[X.dest] ?? null;
}
/** Steps and circuits a query names: by a step's name or ID, by a circuit's title or ID. @param {any} D @param {any} I @param {string} q */
function foundOf(D, I, q) {
  const k = q.toLowerCase(), out = [];
  for (const c of I.circuits) {
    const M = meaningOf(D, I, c.id);
    if (c.id === k || M.title.toLowerCase().includes(k)) out.push({ circuit: c.id, word: M.title, id: c.id });
    for (const st of c.source.steps) if (st.name === k || M.steps[st.name][0].toLowerCase().includes(k)) out.push({ circuit: c.id, step: st.name, word: M.steps[st.name][0], id: st.name, in: M.title });
  }
  return out.sort((a, b) => Number(b.id === k) - Number(a.id === k)).slice(0, 12);
}
/**
 * The file's index, counted three ways and each count's items: from the original (its functions, every arm a branch can take, its exits,
 * its comments, each written or left out), from the writing (circuits and steps by kind, generated steps the rules explain, and steps whose
 * origin the trace doesn't record), and from behavior (cases, visits, differences, paths nobody visited).
 * @param {any} D @param {any} I @param {any} X
 */
function indexOf(D, I, X) {
  const key = `index|${I.key}`;
  if (memo.has(key)) return memo.get(key);
  const R = I.reading, rels = relsOf(D, I), H = D.reader.stems, Lx = linesOf(D, I).starts, line = (/** @type {number} */ o) => lineAtOf(Lx, o);
  const by = (/** @type {number} */ s, /** @type {number} */ e, /** @type {(r: any) => boolean} */ f) => rels.some((/** @type {any} */ r) => r.start === s && r.end === e && f(r));
  const src = (/** @type {any[]} */ xs, /** @type {(x: any) => boolean} */ ok, /** @type {(x: any) => string} */ word) => xs.map((x) => ({ range: [x.s, x.e], word: word(x), line: line(x.s), ok: ok(x) }));
  const stem = (/** @type {string} */ n) => n.replace(/-\d+$/, '');
  const steps = I.circuits.flatMap((/** @type {any} */ c) => c.source.steps.map((/** @type {any} */ st) => ({ circuit: c.id, step: st.name, stem: stem(st.name), traced: c.trace.some((/** @type {any} */ t) => t.at === st.name) })));
  const stepItems = (/** @type {(x: any) => boolean} */ f) => steps.filter(f).map((x) => { const r = rels.find((/** @type {any} */ y) => y.circuit === x.circuit && y.step === x.step); return { circuit: x.circuit, step: x.step, word: `${labelOf(D, I, x.circuit, x.step)} · ${x.step}`, ...(r ? { range: [r.start, r.end], line: r.line } : {}), ok: x.traced }; });
  const funcs = R.nodes.filter((/** @type {any} */ n) => n.k === 'function');
  const out = {
    functions: { from: 'original', items: src(funcs, (n) => I.circuits.some((/** @type {any} */ c) => c.span[0] === n.s && c.span[1] === n.e), (n) => n.name) },
    arms: { from: 'original', items: src(R.arms, (a) => by(a.s, a.e, (r) => stem(r.step) === H.when), (a) => `${a.k} · ${I.code.slice(a.s, a.e).replace(/\s+/g, ' ').slice(0, 40)}`) },
    exits: { from: 'original', items: src(R.exits, (x) => by(x.s, x.e, (r) => stem(r.step) === H.completion), (x) => I.code.slice(x.s, x.e).replace(/\s+/g, ' ').slice(0, 44)) },
    comments: { from: 'original', items: src(R.tokens.filter((/** @type {any} */ t) => t.k === 'comment'), () => true, (t) => I.code.slice(t.s, t.e).replace(/\s+/g, ' ').slice(0, 44)), plain: true },
    circuits: { from: 'writing', items: I.circuits.map((/** @type {any} */ c) => ({ circuit: c.id, word: `${meaningOf(D, I, c.id).title} · ${c.source.steps.length}`, range: c.span, line: c.line, ok: true })), plain: true },
    guards: { from: 'writing', items: stepItems((x) => x.stem === H.when) },
    bindings: { from: 'writing', items: stepItems((x) => x.stem === H.let) },
    calls: { from: 'writing', items: stepItems((x) => x.stem === H.runs || Object.values(D.reader.host).includes(x.stem)) },
    explained: { from: 'writing', items: stepItems((x) => x.traced && (x.stem === H.when || x.stem === H.test || x.stem === H.answer)), plain: true },
    unknown: { from: 'writing', items: stepItems((x) => !x.traced) },
    cases: { from: 'behavior', items: (I.cases ?? []).map((/** @type {any} */ c) => ({ word: c.word, ok: c.first < 0 })) },
    differs: { from: 'behavior', items: (I.cases ?? []).flatMap((/** @type {any} */ c) => c.observations.filter((/** @type {any} */ o) => !o.same).map((/** @type {any} */ o) => ({ word: `${c.word} · ${o.says}`, ...(o.step ? { circuit: I.inspect.circuit, step: o.step } : {}), ok: false }))) },
    unvisited: { from: 'behavior', items: (I.evidence?.unobserved ?? []).map((/** @type {any} */ u) => ({ word: `${u.word} · ${u.says}`, ok: false })) },
  };
  memo.set(key, out);
  return out;
}

// ------------------------------------------------------------------ the file's responsibilities

/** The code a scenario or a site stands for: the range of the steps it runs from and to, or its whole circuit. @param {any} D @param {any} I @param {any} at */
function codeOfAt(D, I, at) {
  const id = `${I.id}-${at.circuit}`, c = circuitIn(I, id);
  if (!at.from) return { s: c.span[0], e: c.span[1], line: c.line };
  // Steps the decomposition names in the checked writing that a boundary moved into a call: the same code, found where those names are.
  if (I.base && !I.toBase && !namesOf(c).includes(at.from)) return codeOfAt(D, writingOf(D, I.id, { file: null }), at);
  const names = namesOf(c), steps = new Set(names.slice(names.indexOf(at.from), names.indexOf(at.to) + 1)), rs = relsOf(D, I).filter((/** @type {any} */ r) => r.circuit === id && steps.has(r.step) && r.step !== D.reader.stems.answer);
  const s = Math.min(...rs.map((/** @type {any} */ r) => r.start)), e = Math.max(...rs.map((/** @type {any} */ r) => r.end));
  return { s, e, line: lineAtOf(linesOf(D, I).starts, s) };
}
/**
 * A scenario as a circuit of its own: the steps it runs from and to, and as its inputs what they read from before the cut (the steps
 * outside it and the circuit's own givens they read), found from the steps' references, never typed. A whole circuit is itself.
 * @param {any} I @param {any} at
 */
export function cutOf(I, at) {
  return cutIn(I, I.id + '-' + at.circuit, at.from, at.to);
}
/** @param {any} I @param {string} id @param {string} from @param {string} to */
function cutIn(I, id, from, to) {
  const c = circuitIn(I, id);
  if (!from) return c.source;
  const names = namesOf(c), keep = new Set(names.slice(names.indexOf(from), names.indexOf(to) + 1)), all = new Set(names), roots = new Set();
  const walk = (/** @type {any} */ x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.op === 'path' && typeof x.path === 'string' && !x.from) roots.add(x.path.split('.')[0]); for (const v of Object.values(x)) walk(v); } };
  const steps = c.source.steps.filter((/** @type {any} */ st) => keep.has(st.name));
  for (const st of steps) walk({ ...st, name: null });
  const given = [...c.source.given.filter((/** @type {any} */ g) => roots.has(g.name)), ...names.filter((n) => all.has(n) && !keep.has(n) && roots.has(n)).map((n) => ({ name: n }))];
  return { ...c.source, given, steps };
}
/** The calls a scenario makes into other circuits, each with the step that makes it and how many times: from its own steps, and from the closures made inside its code. @param {any} D @param {any} I @param {any} at */
function scenarioCalls(D, I, at) {
  const r = codeOfAt(D, I, at), id = `${I.id}-${at.circuit}`, src = cutOf(I, at), mine = new Set(src.steps.map((/** @type {any} */ st) => st.name));
  const inside = I.circuits.filter((/** @type {any} */ c) => c.id === id || (c.id !== id && c.span[0] >= r.s && c.span[1] <= r.e && topOf(I, c.id) === topOf(I, id)));
  /** @type {Map<string, any>} */ const out = new Map();
  for (const c of inside) for (const st of c.source.steps) {
    if (!st.runs || (c.id === id && !mine.has(st.name))) continue;
    const k = st.runs, x = out.get(k) ?? { to: k.slice(I.id.length + 1), step: c.id === id ? st.name : null, n: 0 };
    x.n += 1; out.set(k, x);
  }
  return [...out.values()];
}
/** Where a circuit is run from: every step of the file that runs it. @param {any} I @param {string} id */
const occurrencesOf = (I, id) => I.circuits.flatMap((/** @type {any} */ c) => c.source.steps.filter((/** @type {any} */ s) => s.runs === id).map((/** @type {any} */ s) => ({ circuit: c.id, step: s.name, line: c.trace.find((/** @type {any} */ t) => t.at === s.name)?.line })));
/** The function a circuit is made in: itself, or the one its closures and loops are made inside. @param {any} I @param {string} id */
function topOf(I, id) { let c = circuitIn(I, id); while (c?.within && c.within !== I.id) c = circuitIn(I, c.within); return c?.id ?? id; }
/** A scenario open on the circuit drawn: a band round its steps. @param {any} D @param {any} I @param {any} X @param {string} drawn */
function scenarioGroupOf(D, I, X, drawn) {
  const sc = X.scenario ? decOf(D, I)?.scenarios.find((/** @type {any} */ x) => x.id === X.scenario) : null;
  if (!sc || `${I.id}-${sc.at.circuit}` !== drawn) return null;
  const names = namesOf(circuitIn(I, drawn)), steps = sc.at.from ? names.slice(names.indexOf(sc.at.from), names.indexOf(sc.at.to) + 1) : names;
  return { id: 'scenario', label: sc.label, says: sc.event, steps };
}
/** A shared operation open: every place it's run from, each a way to that call site. @param {any} D @param {any} I @param {any} X */
function sharedStrip(D, I, X) {
  const W = D.inspect.decompose, occ = occurrencesOf(I, `${I.id}-${X.shared}`);
  return `<div class="fk-dstrip"><span class="fk-dio"><small>${esc(W.callers)}</small><b>${esc(fill(W.sites, { n: occ.length }))}</b></span>${occ.map((o) => btn(`occ:${o.circuit}/${o.step}`, `<span>${esc(meaningOf(D, I, o.circuit).title)}</span><small>${esc(fill(D.inspect.selection.lineAt, { line: o.line }))}</small>`, 'fk-dout')).join('')}</div>`;
}
/** What the decomposition's views read of the writing. @param {any} D @param {any} I @param {any} X */
function helpersOf(D, I, X) {
  const x = decOf(D, I);
  return {
    topOf: (/** @type {string} */ id) => topOf(I, id),
    sitesOf: (/** @type {string} */ fn) => occurrencesOf(I, `${I.id}-${fn}`).length,
    callersOf: (/** @type {string} */ fn) => [...new Set(occurrencesOf(I, `${I.id}-${fn}`).map((o) => meaningOf(D, I, topOf(I, o.circuit)).title))],
    rangeOf: (/** @type {any} */ at) => codeOfAt(D, I, at),
    viewOfSource: (/** @type {any} */ src, /** @type {any} */ reading) => { const { doc, lay } = circuitOf(D, src); return { doc, lay: namedLayout(D, src, lay, reading) }; },
    viewOf: (/** @type {any} */ at) => {
      const id = I.id + '-' + at.circuit, main = circuitIn(I, id);
      const view = drawingOf(D, I, main, cutOf(I, at), meaningOf(D, I, id));
      return view && { doc: view.doc, lay: view.drawn };
    },
    callsOf: (/** @type {any} */ at) => scenarioCalls(D, I, at),
    purposesOf: (/** @type {string} */ fn) => meaningOf(D, I, I.id + '-' + fn).groups,
    titleOf: (/** @type {string} */ fn) => meaningOf(D, I, `${I.id}-${fn}`).title,
    circuitOf: (/** @type {string} */ fn) => circuitIn(I, `${I.id}-${fn}`),
    // What writing this pair did to each circuit named, against the writing it was made from: the shared strip, SEJ before and after.
    stripOf: (/** @type {string[]} */ fns) => { const was = I.base ?? I; return fns.map((f) => stripHtmlOf(stripOfSources(circuitIn(was, `${I.id}-${f}`)?.source ?? null, circuitIn(I, `${I.id}-${f}`)?.source ?? null, { D: D.X.D }), { D: D.X.D, W: D.X.words.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t) })).join(''); },
    // The pair that writes a proposal at the module's boundary.
    realizes: (/** @type {string} */ id) => (I.pairs ?? []).find((/** @type {any} */ y) => y.boundary?.extract.some((/** @type {any} */ e) => e.proposal === id)) ?? null,
    // The same helpers on the checked pair's writing: the file as written, whichever pair is open.
    checked: () => helpersOf(D, { ...writingOf(D, I.id, { ...X, pair: basePair(D.inspections[I.id]), file: null }), X: I.X }, X),
    overlaps: (/** @type {any} */ a, /** @type {any} */ b) => { if (a.circuit !== b.circuit) return false; const p = codeOfAt(D, I, a), q = codeOfAt(D, I, b); return p.s < q.e && q.s < p.e; },
    unresolved: (/** @type {string[]} */ fns) => { const ix = indexOf(D, I, X), spans = fns.map((f) => circuitIn(I, `${I.id}-${f}`)?.span).filter(Boolean); return ['arms', 'exits'].flatMap((k) => ix[k].items).filter((/** @type {any} */ it) => !it.ok && it.range && spans.some((/** @type {number[]} */ sp) => sp[0] <= it.range[0] && it.range[1] <= sp[1])).length; },
    affects: (/** @type {any} */ d) => {
      const fn = d.case ? topOf(I, I.inspect.circuit) : I.circuits.filter((/** @type {any} */ c) => c.kind === 'function' && c.line <= d.line).sort((a, b) => b.line - a.line)[0]?.id;
      const f = fn?.slice(I.id.length + 1), r = x.responsibilities.find((/** @type {any} */ y) => y.functions.includes(f));
      const sc = r && x.scenarios.find((/** @type {any} */ s) => s.responsibility === r.id && s.at.circuit === f);
      return r ? { press: `uc:${r.id}`, word: sc ? `${r.label} › ${sc.label}` : r.label } : f ? { press: `sh:${f}`, word: f } : null;
    },
    measures: (/** @type {any} */ u, /** @type {any} */ decisions) => measuresOf(D, I, X, u, decisions),
  };
}
/**
 * Where a merge's code is written, counted from a writing: each site that still writes it in place, and the circuit a boundary wrote it
 * once as. As written, the checked pair; written at the boundary (accepted), the pair whose boundary realizes the merge. A merge no kept
 * writing realizes stays where it is written, whatever was decided: a decision alone writes nothing.
 * @param {any} D @param {any} I @param {any} X @param {any} merge @param {boolean} written
 */
function placesOf(D, I, X, merge, written) {
  const B = D.inspections[I.id], P = (B.pairs ?? []).find((/** @type {any} */ y) => y.boundary?.extract.some((/** @type {any} */ e) => e.proposal === merge.id)), e = P?.boundary.extract.find((/** @type {any} */ x) => x.proposal === merge.id);
  const J = writingOf(D, I.id, { ...X, pair: written && P ? P.id : basePair(B), file: null });
  if (!e || !(written && P)) return merge.sites.filter((/** @type {any} */ s) => circuitIn(J, `${I.id}-${s.at.circuit}`)?.source.steps.some((/** @type {any} */ st) => st.name === s.at.from)).length;
  return e.sites.filter((/** @type {any} */ s) => circuitIn(J, `${I.id}-${s.circuit}`)?.source.steps.some((/** @type {any} */ st) => st.name === s.from)).length + (circuitIn(J, `${I.id}-${e.as}`) ? 1 : 0);
}
/**
 * The use case's structure, counted from the writing: before, the circuits its scenarios are cut from; after, its scenarios. Decisions are
 * the tests that choose a branch. @param {any} D @param {any} I @param {any} X @param {any} u @param {any} decisions
 */
function measuresOf(D, I, X, u, decisions) {
  const x = decOf(D, I), W = D.inspect.decompose, T = D.reader.stems.test, scs = u.scenarios.map((/** @type {string} */ id) => x.scenarios.find((/** @type {any} */ s) => s.id === id));
  const scenarioStepNames = (/** @type {any} */ at) => { const c = circuitIn(I, `${I.id}-${at.circuit}`), names = namesOf(c); return at.from ? names.slice(names.indexOf(at.from), names.indexOf(at.to) + 1) : names; };
  const size = (/** @type {string[]} */ names) => ({ ops: names.length, decisions: names.filter((n) => n.startsWith(`${T}-`)).length });
  const before = [...new Set(scs.map((/** @type {any} */ s) => s.at.circuit))].map((c) => ({ c, ...size(scenarioStepNames({ circuit: c })) })).sort((a, b) => b.ops - a.ops)[0];
  const after = scs.map((/** @type {any} */ s) => ({ s, ...size(scenarioStepNames(s.at)) })).sort((a, b) => b.ops - a.ops)[0];
  const merge = x.proposals.find((/** @type {any} */ p) => p.kind === 'merge'), writers = new Map();
  for (const s of scs) for (const w of s.writes ?? []) writers.set(w, [...(writers.get(w) ?? []), s.label]);
  const shared = [...writers].filter(([, ss]) => ss.length > 1);
  const reached = new Set(x.visits.map((/** @type {any} */ v) => `${v.scenario}|${v.outcome}`)), outs = scs.flatMap((/** @type {any} */ s) => s.outcomes.map((/** @type {any} */ o) => ({ s, o })));
  const last = scs.find((/** @type {any} */ s) => (s.effects ?? []).length);
  return {
    largest: { current: `${meaningOf(D, I, `${I.id}-${before.c}`).title}: ${fill(W.ops, { ops: before.ops, decisions: before.decisions })}`, proposed: `${after.s.label}: ${fill(W.ops, { ops: after.ops, decisions: after.decisions })}` },
    builders: { current: String(placesOf(D, I, X, merge, false)), proposed: String(placesOf(D, I, X, merge, decisions[merge.id]?.decision === 'accept')) },
    state: { current: '—', proposed: shared.map(([w, ss]) => `${w}: ${ss.length}`).join(', ') || '0', flag: shared.length > 0 },
    cycles: { current: '0', proposed: String(u.flow.filter((/** @type {any} */ e) => e.kind === 'loop').length) },
    unresolved: { current: String(helpersOf(D, I, X).unresolved([...new Set(scs.map((/** @type {any} */ s) => s.at.circuit))])), proposed: String(helpersOf(D, I, X).unresolved([...new Set(scs.map((/** @type {any} */ s) => s.at.circuit))])) },
    uncovered: { current: String(outs.filter(({ o }) => !o.cases?.length).length), proposed: String(outs.filter(({ s, o }) => !o.cases?.length && !reached.has(`${s.id}|${o.id}`)).length) },
    handoff: { current: '—', proposed: last ? `${last.input.length}: ${last.input.map((/** @type {any} */ i) => i.name).join(', ')}` : '0' },
  };
}

// ------------------------------------------------------------------ the original

/** A construct named as the address names a selection: its first line, and its columns from that line's start (line:from-to). @param {any} D @param {any} I @param {any} n */
const rangeOf = (D, I, n) => { const st = linesOf(D, I).starts, L = lineAtOf(st, n.s); return `${L}:${n.s - st[L - 1] + 1}-${n.e - st[L - 1]}`; };
/** The construct a range names, by its index in the reading. @param {any} D @param {any} I @param {string} at */
const nodeOfCrumb = (D, I, at) => { const [L, cols] = at.split(':'), [a, b] = cols.split('-').map(Number), base = linesOf(D, I).starts[Number(L) - 1]; return I.reading.nodes.findIndex((/** @type {any} */ n) => n.s === base + a - 1 && n.e === base + b); };
/** The breadcrumb of the selection: the file, then each function, branch, conditional and logical it is in, then what it is. @param {any} D @param {any} S */
function crumbsOf(D, S) {
  const I = insOf(D, S), X = S.insp, R = I.reading, K = D.inspect.constructs.crumbs, Ws = D.inspect.source;
  if (!X.sel || X.sel.node === undefined) return [];
  const chain = [];
  for (let i = R.nodes[X.sel.node].up; i >= 0; i = R.nodes[i].up) if (K.includes(R.nodes[i].k)) chain.unshift(i);
  const word = (/** @type {number} */ i) => { const n = R.nodes[i]; return n.k === 'function' || n.k === 'branch' ? n.name : Ws.kinds[n.k] ?? n.k; };
  return [...chain.map((i) => ({ i, at: rangeOf(D, I, R.nodes[i]), word: word(i), kind: R.nodes[i].k })), { i: -1, word: R.nodes[X.sel.node].name, kind: R.nodes[X.sel.node].k }];
}
const unesc = (/** @type {string} */ s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/**
 * A line a person can select in: each token a press of its own (at:line:column), the selection lit, the code a destination is tied to
 * underlined, and each destination's number after the last token of its code, as an editor shows a hint inline.
 * @param {any} D @param {any} I @param {number} L @param {any} X @param {any[]} dests
 */
function tokenLine(D, I, L, X, dests) {
  const Lx = linesOf(D, I), base = Lx.starts[L - 1], text = Lx.raw[L - 1], sel = X.sel;
  const paint = new Array(text.length).fill('');
  let at = 0;
  for (const m of Lx.painted[L - 1].matchAll(/<span class="([^"]+)">([^<]*)<\/span>|([^<]+)/g)) { const t = unesc(m[2] ?? m[3]); for (let j = 0; j < t.length; j++) paint[at + j] = m[1] ?? ''; at += t.length; }
  const run = (/** @type {number} */ a, /** @type {number} */ b) => { let out = ''; for (let i = a; i < b;) { let j = i; while (j < b && paint[j] === paint[i]) j++; out += paint[i] ? `<span class="${paint[i]}">${esc(text.slice(i, j))}</span>` : esc(text.slice(i, j)); i = j; } return out; };
  const inSel = (/** @type {number} */ s, /** @type {number} */ e) => !!sel && !sel.none && s >= sel.s && e <= sel.e;
  const caret = X.caret != null ? execOf(D, I)[X.caret]?.s : null;
  const ends = new Map();
  dests.forEach((r, i) => { if (r.line === L) ends.set(r.end, [...(ends.get(r.end) ?? []), i + 1]); });
  let out = '', pos = 0;
  for (const t of tokensOn(I, L)) {
    const s = t.s - base, e = Math.min(t.e - base, text.length);
    if (s > pos) out += inSel(base + pos, base + s) ? `<span class="is-sel">${run(pos, s)}</span>` : run(pos, s);
    const tied = dests.some((r) => r.start <= t.s && t.e <= r.end), here = sel?.none && sel.s >= t.s && sel.s < t.e;
    out += `<i class="fk-tok${inSel(t.s, t.e) ? ' is-sel' : ''}${tied ? ' is-tied' : ''}${here ? ' is-none' : ''}${caret === t.s ? ' is-caret' : ''}" data-t="at:${L}:${t.c}">${run(s, e)}</i>`;
    const ns = ends.get(t.e);
    if (ns) out += `<span class="fk-rns" aria-hidden="true">${ns.map((/** @type {number} */ n) => `<b class="${n - 1 === X.dest ? 'on' : ''}">${n}</b>`).join('')}</span>`;
    pos = e;
  }
  return out + run(pos, text.length);
}
/** @param {any} D @param {any} S @param {any} A */
function sourceHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, Ws = D.inspect.source, Lx = linesOf(D, I), [a, b] = I.reading.lines;
  const sel = X.sel, focus = X.focus ?? sel?.line ?? entryOf(D, I, X)?.line ?? lineAtOf(Lx.starts, mainOf(I).span?.[0] ?? 0), line = X.precision === 'line';
  const credited = new Set(line ? Object.keys(I.credits).map(Number) : []);
  // Every line selects. Those near what is in view, and any the selection or a destination touches, are drawn token by token; the rest
  // are drawn painted, and a click on one is read where the caret falls (data-caret: the line, data-toks: where its tokens start).
  const near = new Set(), reach = D.look.inspect.reach;
  for (let L = Math.max(a, focus - reach); L <= Math.min(b, focus + reach); L++) near.add(L);
  if (sel && !sel.none) for (let L = lineAtOf(Lx.starts, sel.s); L <= lineAtOf(Lx.starts, Math.max(sel.s, sel.e - 1)); L++) near.add(L);
  for (const r of A.dests) near.add(r.line);
  const rows = Lx.raw.map((/** @type {string} */ _, /** @type {number} */ i) => {
    const L = i + 1, live = L >= a && L <= b, whole = sel?.whole && sel.line === L;
    const gutter = live ? `<button type="button" class="fk-ln" data-t="line:${L}" tabindex="-1">${L}</button>` : `<span class="fk-ln">${L}</span>`;
    const code = I.exact && near.has(L) ? `${Lx.open}${tokenLine(D, I, L, X, A.dests)}` : `${Lx.open.replace('<code ', `<code data-caret="${L}" data-toks="${tokensOn(I, L).map((/** @type {any} */ t) => t.c).join(',')}" `)}${Lx.painted[i]}`;
    return `<div class="fk-inl${L === focus ? ' is-hit' : ''}${whole ? ' is-whole' : ''}${credited.has(L) ? ' is-credit' : ''}">${gutter}${code}</code></div>`;
  }).join('');
  const crumbs = crumbsOf(D, S), sep = `<i class="sep">${icon('chev-right')}</i>`;
  const trail = `<nav class="fk-incrumbs" aria-label="${esc(Ws.crumbs)}"><span class="crumb">${icon('file')}<span>${esc(I.file.split('/').at(-1))}</span></span>${crumbs.map((c) => `${sep}${c.i >= 0 ? btn(`crumb:${c.at}`, `${icon(c.kind === 'function' ? 'braces' : c.kind === 'branch' ? 'funnel' : 'route')}<span>${esc(c.word)}</span>`, 'crumb', fill(Ws.crumbSays, { what: c.word })) : `<span class="crumb here">${esc(c.word)}</span>`}`).join('')}${sel?.whole ? `${sep}<span class="crumb here">${esc(fill(Ws.lineWord, { line: sel.line }))}</span>` : ''}${sel?.none ? `${sep}<span class="crumb here is-none">${esc(Ws.noExec)}</span>` : ''}</nav>`;
  const head = `<header class="fk-idh"><span class="fk-tab on">${icon('file')}<span>${esc(I.file.split('/').at(-1))}</span></span>${guide('pin', D.inspect.pair.original, fill(Ws.pinned, { path: I.original.path, digest: I.original.full }), 'icon-only')}<span class="fk-tools"><label class="fk-goto">${icon('rows')}<span class="sr">${esc(Ws.gotoSays)}</span><input data-t="input:insp-goto" data-form="insp-goto" inputmode="numeric" placeholder="${esc(Ws.goto)}" value="${esc(S.form['insp-goto'] ?? '')}" aria-label="${esc(Ws.gotoSays)}"></label>${btn('goto', `<span>${esc(Ws.go)}</span>`, 'act')}${X.focus && sel ? btn(D.inspect.source.returnAction, `${icon('target')}<span>${esc(Ws.return)}</span>`, 'act') : ''}${guide('keyboard', D.inspect.keys.head, Object.entries(D.inspect.keys.says).map(([k, w]) => `${k}: ${w}`).join(' · '), 'icon-only')}${wideBtn(D, S, 'src')}</span></header>`;
  const lost = lostPair(I, X), P = D.inspect.pairs;
  if (lost) return `<section class="fk-idp fk-insrc" aria-label="${esc(Ws.head)}">${head}<div class="fk-lost">${icon('signal-off')}<b>${esc(P.noOriginal)}</b><p>${esc(P.noOriginalSays)}</p><small>${esc(fill(P.noWriting, { run: I.writing.was.run.slice(0, 8), rules: I.writing.was.rules, state: I.writing.was.state }))}</small></div></section>`;
  return `<section class="fk-idp fk-insrc" aria-label="${esc(Ws.head)}">${head}<div class="fk-ed fk-ined" data-t="src:caret" data-hit="${focus}" tabindex="0" aria-label="${esc(Ws.about)}" aria-describedby="fk-said"><div class="fk-inlines">${rows}</div></div>${trail}</section>`;
}

// ------------------------------------------------------------------ the circuit

/** An unselected, line-only writing can name real calls but cannot supply
 * inferred scenarios. Preview the first such call without changing the address,
 * history or selection. The same trace drives the source pane and the board.
 * @param {any} D @param {any} I @param {any} X */
function entryOf(D, I, X) {
  if (X.sel || X.orphan || X.scenario || X.shared || X.applied || decOf(D, I)) return null;
  const c = circuitIn(I, drawnOf(D, I, X));
  if (I.exact || !c.source.steps.length) return null;
  const step = c.source.steps.find(isCall) ?? c.source.steps[0];
  return { step: step.name, line: c.trace.find((/** @type {any} */ t) => t.at === step.name)?.line };
}
/** @param {any} step */
function isCall(step) {
  return !!step.runs || ['import', 'method', 'static'].includes(step.expression?.fields?.action);
}

/** Both the picker and the camera follow the same step within the current
 * scenario. Never navigate from the edge of a cut into an unrelated step.
 * @param {any} D @param {any} I @param {any} X @param {any} main */
function reviewSteps(D, I, X, main) {
  const scenario = X.scenario ? decOf(D, I)?.scenarios.find((/** @type {any} */ y) => y.id === X.scenario) : null;
  const cutting = !!scenario?.at.from && `${I.id}-${scenario.at.circuit}` === main.id;
  const src = cutting ? cutOf(I, scenario.at) : main.source;
  const credited = X.precision === 'line' && X.sel ? creditedOf(I, X.sel.line).find(x => x.c.id === main.id)?.steps ?? [] : [];
  const open = openStep(D, I, X);
  const requested = (open?.circuit === main.id ? open.step : null) ?? credited[0] ?? entryOf(D, I, X)?.step;
  const focus = src.steps.find((/** @type {any} */ st) => st.name === requested)?.name ?? src.steps[0]?.name;
  return { scenario, cutting, src, credited, requested, focus };
}

/** Decide before allocating a board. A composition is a read-only projection of
 * the retained groups. Its edges are the values read across their boundaries.
 * @param {any} D @param {any} I @param {any} main @param {any} src @param {any} reading
 * @param {any} [group] @param {string[]} [selection] @param {string} [title] */
function drawingOf(D, I, main, src, reading, group, selection = [], title = reading.title) {
  const C = D.coherence, K = D.inspect.known;
  const named = (/** @type {any} */ word) => typeof word === 'string' && word.trim().length &&
    ![main.id, main.port, main.says, K.says, K.mark, D.meaning.words.unresolved].includes(word.trim());
  const ruleTitle = (/** @type {string} */ text) => Object.values(D.reader.rules).some((/** @type {any} */ rule) => {
    const prefix = rule.says.split('{')[0].trim();
    return prefix && text.startsWith(prefix);
  });
  if (!reading.interpreted || !reading.bound || !named(reading.title) || !named(reading.purpose) ||
      !named(title) || ruleTitle(reading.title) || ruleTitle(title)) return null;
  const fits = (/** @type {any} */ steps) => steps.length >= C.steps && steps.length <= C.operations &&
    steps.filter((/** @type {any} */ st) => st.name.startsWith(D.reader.stems.test + '-')).length <= C.decisions;
  const view = (/** @type {any} */ source, /** @type {any} */ labels, /** @type {string} */ kind, /** @type {any} */ groups = [], /** @type {any} */ unit = null) => {
    if (!fits(source.steps) || source.steps.some((/** @type {any} */ st) => labels.unknown.has(st.name) ||
      labels.status?.[st.name] === 'stale' || !labels.steps[st.name]?.[0]?.trim() || labels.steps[st.name][0] === st.name)) return null;
    const { doc, lay } = circuitOf(D, source), drawn = namedLayout(D, source, lay, labels);
    const operations = drawn.parts.filter((/** @type {any} */ p) => p.kind === 'operation');
    if (!operations.length || operations.some((/** @type {any} */ p) => !p.item.name?.trim() || !opFits(p.item.name, p.w))) return null;
    return { doc, lay, drawn, kind, src: source, reading: labels, groups, unit,
      title: unit ? fill(C.words.unit, { label: unit.label, title }) : title };
  };
  if (fits(src.steps)) return view(src, reading, 'whole');
  const names = src.steps.map((/** @type {any} */ st) => st.name), all = new Set(names);
  const groups = reading.groups.filter((/** @type {any} */ g) => g.steps.every((/** @type {string} */ n) => all.has(n)));
  const ids = new Set(groups.map((/** @type {any} */ g) => g.id));
  if (!groups.length || groups.length > C.operations || ids.size !== groups.length || ids.has('all') ||
      groups.some((/** @type {any} */ g) => !g.label.trim() || !g.says.trim()) ||
      JSON.stringify(groups.flatMap((/** @type {any} */ g) => g.steps)) !== JSON.stringify(names)) return null;
  const units = groups.map((/** @type {any} */ g) => cutIn(I, main.id, g.steps[0], g.steps.at(-1)));
  if (!units.every((/** @type {any} */ u) => fits(u.steps))) return null;
  const at = groups.findIndex((/** @type {any} */ g) => group ? group === g.id : selection.length && selection.every(s => g.steps.includes(s)));
  if (at >= 0) return view(units[at], reading, 'unit', groups, groups[at]);
  const owner = new Map(groups.flatMap((/** @type {any} */ g) => g.steps.map((/** @type {string} */ n) => [n, g.id])));
  const given = new Set(src.given.map((/** @type {any} */ g) => g.name));
  const steps = groups.map((/** @type {any} */ g, /** @type {number} */ i) => {
    const fields = /** @type {Record<string, any>} */ (Object.create(null));
    for (const input of units[i].given) {
      const from = owner.get(input.name);
      if (from && from !== g.id) fields[from] = { op: 'path', path: from + '.value' };
      else if (given.has(input.name)) fields[input.name] = { op: 'path', path: input.name };
    }
    return { name: g.id, runs: g.id, expression: { op: 'object', fields } };
  });
  const labels = Object.fromEntries(groups.map((/** @type {any} */ g) => [g.id, [g.short ?? g.label, g.says]]));
  return view({ ...src, steps }, { ...reading, steps: labels, forms: {}, requests: {}, groups: [], unknown: new Set() }, 'composed', groups);
}

/** Accept an interpretation only if its entire writing and every purpose
 * it would open can actually be drawn by this client's shared engine.
 * @param {any} D @param {any} doc @param {string} id @param {any} entry */
export function coherentInterpretation(D, doc, id, entry) {
  const source = doc.sources[id];
  if (!source || !entry || entry.basis !== sha256(canonical(source))) return false;
  const port = Object.values(/** @type {Record<string,any>} */ (doc.ports ?? {})).find(p => p.source === id);
  const main = { id, source, says: source.intent, port: port?.says };
  const names = namesOf(main);
  if (Object.keys(entry.steps).length !== names.length || names.some(n => !entry.steps[n])) return false;
  const groups = [];
  let last = -1;
  for (const g of entry.groups ?? []) {
    const i = names.indexOf(g.from), j = names.indexOf(g.to);
    if (i <= last || j < i) return false;
    groups.push({ ...g, steps: names.slice(i, j + 1) });
    last = j;
  }
  const I = { circuits: [main] };
  const reading = { ...entry, groups, bound: true, interpreted: true, unknown: new Set() };
  const view = drawingOf(D, I, main, source, reading);
  return !!view && (view.kind !== 'composed' ||
    groups.every(g => drawingOf(D, I, main, source, reading, g.id)?.kind === 'unit'));
}

/** @param {any} D @param {any} S @param {any} [A] */
export function inspectionDrawing(D, S, A = answersOf(D, S)) {
  const I = insOf(D, S), X = S.insp, main = circuitIn(I, drawnOf(D, I, X));
  const { scenario, cutting, src, credited, requested } = reviewSteps(D, I, X, main);
  const selection = X.precision === 'line' ? credited : A.dests.filter((/** @type {any} */ r) => r.circuit === main.id && !r.within).map((/** @type {any} */ r) => r.step);
  // A review made against a different digest stays in review history. Use the
  // interpretation of this writing on the drawing, never that outdated label.
  const basis = sha256(canonical(main.source));
  const current = { ...I, X: { ...X, store: (X.store ?? []).filter((/** @type {any} */ row) =>
    row.circuit === main.id && row.basis === basis) } };
  const view = drawingOf(D, I, main, src, meaningOf(D, current, main.id), X.group, selection, cutting ? scenario.label : undefined);
  return view && { ...view, cutting, credited, requested, step: view.src.steps.find((/** @type {any} */ st) => st.name === requested)?.name ?? view.src.steps[0].name };
}

/** Only source navigation is available here. No operation labels, diagrams,
 * scenario boundaries or model requests are synthesized by opening a review.
 * @param {any} D @param {any} S @param {any} I @param {any} main */
function pendingHtml(D, S, I, main) {
  const W = D.coherence.words, nav = D.inspect.circuit.navigate, reading = meaningOf(D, I, main.id);
  const source = (/** @type {string} */ name, /** @type {number} */ line) =>
    btn('line:' + line, `<code>${esc(name)}</code><span>${esc(fill(nav.line, { line }))}</span>`, 'act');
  const calls = main.source.steps.filter(isCall).map((/** @type {any} */ step) => {
    const t = main.trace.find((/** @type {any} */ row) => row.at === step.name);
    const name = step.expression?.fields?.name ?? step.runs;
    return t && typeof name === 'string' ? source(name, t.line) : '';
  }).join('');
  return `<section class="fk-idp fk-idboard fk-inboard fk-pending" aria-label="${esc(W.pending)}">
    <header class="fk-idh">${icon('braces')}<b>${esc(main.port ?? main.id)}</b><span class="fk-tools">${wideBtn(D, S, 'board')}</span></header>
    <div class="fk-pending-body"><h3>${icon('uncertain')}${esc(W.pending)}</h3>
    <p>${esc(reading.interpreted ? W.incomplete : W.missing)}</p>${I.exact ? '' : `<p>${esc(W.lines)}</p>`}
    ${main.trace.length ? source(main.port ?? main.id, main.line) : ''}
    ${calls ? `<h4>${esc(W.calls)}</h4>${calls}` : ''}</div></section>`;
}

/** @param {any} D @param {any} view */
function purposesHtml(D, view) {
  const W = D.coherence.words;
  return `<nav class="fk-stepnav fk-callnav" aria-label="${esc(W.all)}">` +
    (view.unit ? btn('group:all', esc(W.all), 'act') : `<b>${esc(fill(W.composed, { n: view.groups.length }))}</b>`) +
    view.groups.map((/** @type {any} */ g) => btn('group:' + g.id, esc(g.short ?? g.label), 'act' + (g === view.unit ? ' on' : ''), g.says)).join('') + '</nav>';
}

/** Keep every step reachable by name at any zoom. A navigation target is a
 * step of this drawing, never a synthesized scenario or a source column.
 * @param {any} D @param {any} src @param {any} main @param {any} reading @param {string} step @param {boolean} calls @param {any} box */
function stepNav(D, src, main, reading, step, calls, box) {
  if (!src.steps.length) return '';
  const W = D.inspect.circuit.navigate, steps = src.steps;
  const lines = new Map(main.trace.map((/** @type {any} */ t) => [t.at, t.line]));
  const i = steps.findIndex((/** @type {any} */ st) => st.name === step);
  const label = (/** @type {any} */ st) => reading.steps[st.name]?.[0] || st.name;
  const line = (/** @type {any} */ st) => lines.has(st.name) ? fill(W.line, { line: lines.get(st.name) }) : '';
  const options = steps.map((/** @type {any} */ st, /** @type {number} */ j) =>
    `<option value="${esc(st.name)}"${i === j ? ' selected' : ''}>${esc([fill(W.option, { n: j + 1, word: label(st) }), line(st)].filter(Boolean).join(' · '))}</option>`).join('');
  const advance = (/** @type {number} */ dir, /** @type {string} */ title) =>
    btn('browse:' + (dir < 0 ? 'prev' : 'next'), icon(dir < 0 ? 'step-back' : 'step-fwd'), 'tb icon-only', title, !steps[i + dir]);
  const jumps = calls ? steps.filter(isCall).map((/** @type {any} */ st) =>
    btn('spot:' + st.name, `<span>${esc(label(st))}</span><small>${esc(line(st))}</small>`, 'act' + (st.name === step ? ' on' : ''))).join('') : '';
  const count = fill(W.count, { n: i + 1, total: steps.length });
  const last = box['operation:' + step]?.n;
  const first = box['operation:' + step + D.X.D.sej.derives.requestSuffix]?.n;
  const operations = last ? fill(first ? W.operations : W.operation, { first: first ?? last, last }) : '';
  return `<nav class="fk-stepnav" aria-label="${esc(W.steps)}">`
    + (jumps ? `<div class="fk-callnav"><b>${esc(W.calls)}</b>${jumps}</div>` : '')
    + `<div class="fk-stepbar">${advance(-1, W.previous)}<select data-step-picker aria-label="${esc(W.steps)}">${options}</select>${advance(1, W.next)}`
    + `<small>${esc(count)}${operations ? `<span> · ${esc(operations)}</span>` : ''}</small>${btn('zoom:focus', icon('target') + esc(W.focus), 'act')}</div></nav>`;
}


/** @param {any} D @param {any} S @param {string} id */
const wideBtn = (D, S, id) => { const W = D.inspect.wide, on = S.insp.wide === id; return btn(`wide:${id}`, icon(on ? 'collapse' : 'expand'), 'tb icon-only fk-widen', fill(on ? W.close : W.open, { what: W.what[id] })); };
/** @param {any} D @param {any} S @param {any} A */
function boardHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, Wc = D.inspect.circuit, Wk = D.inspect.compare, main = circuitIn(I, drawnOf(D, I, X));
  const view = inspectionDrawing(D, S, A);
  if (!view) return pendingHtml(D, S, I, main);
  const { cutting, src, credited, requested, step, doc, lay, reading } = view;
  const composed = view.kind === 'composed';
  const compared = !composed && main.id === I.inspect.circuit;
  // The camera frames what is open, so marks keep one size against the parts they sit on.
  const k = D.look.inspect.mark, box = Object.fromEntries(lay.parts.map((/** @type {any} */ p) => [p.t, p]));
  const c = compared ? caseOf(D, S) : null, run = c ? c.runs[X.visit] : null;
  const lights = run ? runLights(src, doc, run, src.steps.length - 1) : new Map();
  const mine = A.dests.filter((/** @type {any} */ r) => r.circuit === main.id);
  const open = A.dests[X.dest];
  const sel = step && (requested || X.scenario) ? `operation:${step}` : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Each destination's number on the step it went to; in line-only positions, every step the trace credits to the line, ringed.
  const per = new Map();
  A.dests.forEach((/** @type {any} */ r, /** @type {number} */ i) => { if (r.circuit === main.id) per.set(r.step, [...(per.get(r.step) ?? []), i + 1]); });
  const badges = [...per].map(([step, ns]) => { const r = box[`operation:${step}`]; return r ? ns.map((/** @type {number} */ n, /** @type {number} */ j) => `<g class="fk-cbadge fk-dbadge${n - 1 === X.dest ? ' on' : ''}" transform="translate(${r.x + 14 * k + j * 22 * k} ${r.y}) scale(${k})"><circle r="10"/><text y="4">${n}</text></g>`).join('') : ''; }).join('');
  const rings = [...credited.map((s) => ({ part: `operation:${s}`, tone: 'amber' })), ...(X.step && open ? [] : [])].map((m) => { const r = box[m.part]; return r ? `<rect class="fk-ring is-${m.tone}" x="${r.x - 5 * k}" y="${r.y - 5 * k}" width="${r.w + 10 * k}" height="${r.h + 10 * k}" rx="${12 * k}" style="stroke-width:${2.5 * k}"/>` : ''; }).join('');
  // Each observation of this visit made at a step, lettered on that step; the one pressed opens its two sides over it.
  const obs = c ? c.observations.map((/** @type {any} */ o, /** @type {number} */ i) => ({ ...o, letter: String.fromCharCode(65 + i) })).filter((/** @type {any} */ o) => o.step && o.visit === X.visit) : [];
  const letters = obs.map((/** @type {any} */ o) => { const r = box[`operation:${o.step}`]; return r ? `<g class="fk-cbadge fk-obadge${o.same ? '' : ' is-red'}" transform="translate(${r.x + r.w - 12 * k} ${r.y + r.h}) scale(${k})"><circle r="10"/><text y="4">${o.letter}</text></g>` : ''; }).join('');
  const pin = obs.find((/** @type {any} */ o) => o.id === X.obs);
  // The two sides open just over the step they were observed at, so the camera frames them together.
  const band = 0;
  let over = '';
  if (pin && box[`operation:${pin.step}`]) {
    const r = box[`operation:${pin.step}`], cw = 300 * k, h = 84 * k, gap = 44 * k, mid = r.x + r.w / 2, xl = Math.max(6, mid - cw - gap / 2), xr = xl + cw + gap, tone = pin.same ? 'ok' : 'red';
    const top = r.y - h - 30 * k;
    const card = (/** @type {number} */ x, /** @type {string} */ side, /** @type {any} */ v) => `<foreignObject x="${x}" y="${top}" width="${cw}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fk-callout is-${tone}" style="zoom:${k}"><span class="fk-ck"><i class="fk-tn">${pin.letter}</i><b>${esc(Wk.sides[side])}</b><small>${esc(D.inspect.types[v.type] ?? v.type)}</small></span>${valueHtml(D, v)}</div></foreignObject>`;
    const y = top + h / 2, leader = `<path class="fk-leader" style="stroke-width:${2 * k};stroke-dasharray:${6 * k} ${5 * k}" d="M${mid} ${y} V${r.y - 4 * k}"/>`;
    over = `${leader}${card(xl, 'original', pin.original)}${card(xr, 'sej', pin.sej)}<path class="fk-bridge is-${tone}" style="stroke-width:${3 * k}" d="M${xl + cw} ${y} H${xr}"/><g class="fk-vmark is-${tone}" transform="translate(${xl + cw + gap / 2} ${y}) scale(${k})"><circle r="15"/><text y="6">${pin.same ? '✓' : '✗'}</text></g>`;
  }
  const W = D.meaning.words, K = D.inspect.known;
  const selected = open && open.circuit === main.id && !reading.unknown.has(open.step) ? reading.steps[open.step] : null;
  const note = reading.stale ? `<span class="fk-unknown is-stale">${icon('stale')}<b>${esc(K.stale)}</b></span>` : !reading.interpreted ? `<span class="fk-unknown">${icon('uncertain')}<b>${esc(K.mark)}</b></span>` : '';
  const purpose = `<div class="fk-purpose">${icon(W.glyph)}<div><b>${esc(selected?.[0] ?? W.inferred)}</b> ${esc(selected?.[1] ?? reading.purpose)}</div>${note}</div>`;
  // Each purpose: a chip in the row (its steps, a difference open inside it, a step without a name) and a band round its steps in place.
  const G = D.inspect.groups, seen = c ? new Set(c.observations.filter((/** @type {any} */ o) => !o.same && o.step && o.visit === X.visit).map((/** @type {any} */ o) => o.step)) : new Set();
  const scen = cutting ? null : scenarioGroupOf(D, I, X, main.id);
  const groups = [...(scen ? [scen] : []), ...reading.groups].map((/** @type {any} */ g) => ({ ...g, red: g.steps.some((/** @type {string} */ n) => seen.has(n)), unknown: g.steps.some((/** @type {string} */ n) => reading.unknown.has(n)) }));
  const bands = groups.map((g) => {
    const rows = new Map();
    for (const n of g.steps) { const r = box[`operation:${n}`]; if (r) rows.set(r.y, [...(rows.get(r.y) ?? []), r]); }
    return [...rows.values()].map((rs, i) => { const x0 = Math.min(...rs.map((r) => r.x)) - 6 * k, x1 = Math.max(...rs.map((r) => r.x + r.w)) + 6 * k, y0 = rs[0].y - 32 * k, h = rs[0].h + 38 * k; return `<g class="fk-band${X.group === g.id ? ' on' : ''}${g.red ? ' is-red' : ''}"${g.id === 'scenario' ? '' : ` data-t="group:${esc(g.id)}" role="button" tabindex="0" aria-label="${esc(g.label)}"`}><title>${esc(g.says)}</title><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${h}" rx="${10 * k}" style="stroke-width:${1.5 * k}"/>${i ? '' : `<text x="${x0 + 8 * k}" y="${y0 + 12 * k}" style="font-size:${10 * k}px">${esc(g.label)}</text>`}</g>`; }).join('');
  }).join('');
  const svg = drawCircuit(view.drawn, { D: D.E.D, c: doc, cap: main.id, sel, related, lights })
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 ${-band} ${lay.w} ${lay.h + band}" data-whole="0 ${-band} ${lay.w} ${lay.h + band}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/data-t="([^"]+)"/g, (_, t) => {
      const part = t.slice(t.indexOf(':') + 1), suffix = D.X.D.sej.derives.requestSuffix;
      const name = part.endsWith(suffix) ? part.slice(0, -suffix.length) : part;
      const target = composed && view.groups.some((/** @type {any} */ g) => g.id === name) ? 'group:' + name : 'part:' + t;
      return 'data-t="' + esc(target) + '" data-part="' + t + '"';
    })
    .replace(/<\/svg>\s*$/, `<g class="fk-tlayer"><g class="fk-bands">${bands}</g>${rings}${over}${badges}${letters}</g></svg>`);
  // The camera frames what is open: the observation pressed, else the steps the selection went to, else the whole circuit.
  const grp = X.group && !view.unit ? groups.find((g) => g.id === X.group) : null;
  const parts = pin ? [`operation:${pin.step}`] : grp ? grp.steps.map((/** @type {string} */ n) => `operation:${n}`) : X.precision === 'line' ? credited.map((s) => `operation:${s}`) : mine.map((/** @type {any} */ r) => `operation:${r.step}`);
  const focus = pin && box['operation:' + pin.step] ? pin.step : step;
  const frame = pin ? `obs:${pin.id}:${X.visit}` : `${X.precision}:${X.sel?.s ?? ''}-${X.sel?.e ?? ''}:${focus ?? ''}:${X.group ?? ''}:${X.scenario ?? ''}`;
  const nav = composed ? '' : stepNav(D, src, main, reading, focus, !I.exact && !X.scenario, box);
  const tool = (/** @type {string} */ id, /** @type {string} */ g, /** @type {string} */ word) => btn(`zoom:${id}`, icon(g), 'tb icon-only', word);
  const kernel = D.kernel.kernel, there = run ? `<small class="fk-on">${icon('replay')}<span>${esc(fill(Wk.visit, { n: c.visits.findIndex((/** @type {any} */ v) => v.id === X.visit) + 1, word: Wk.visitWords[X.visit] }))} · ${esc(c.word)}</span></small>` : '';
  const strip = X.scenario || X.shared ? `${scenarioStrip(D, S, I, helpersOf(D, I, X))}${X.shared ? sharedStrip(D, I, X) : ''}` : '';
  return `<section class="fk-idp fk-idboard fk-inboard" aria-label="${esc(Wc.head)}"><header class="fk-idh">${icon('route')}<b>${esc(view.title)}</b>${btn('names', icon('braces'), 'tb icon-only' + (X.raw ? ' on' : ''), X.raw ? W.show : W.raw)}${guide(W.glyph, W.inferred, W.kept, 'icon-only tone-violet')}${guide(kernel.glyph, kernel.word, fill(Wc.kernelSays, { kernel: kernel.word, runtime: kernel.runtime }), 'icon-only')}${there}<span class="fk-tools">${findHtml(D, S)}${tool('out', 'zoom-out', Wc.zoom.out)}${tool('in', 'zoom-in', Wc.zoom.in)}${tool('fit', 'fit', Wc.navigate.overview)}${wideBtn(D, S, 'board')}</span>${view.groups.length ? purposesHtml(D, view) : ''}</header>${strip || purpose}${nav}${X.raw ? `<div class="fk-stepids">${src.steps.map((/** @type {any} */ st) => `<code>${esc(st.name)} · ${esc(reading.steps[st.name][0])}</code>`).join('')}</div>` : ''}`
    + `<div class="fk-svg fk-csvg fk-cam" data-cam="${esc(`insp|${I.id}|${main.id}`)}" data-frame="${esc(frame)}" data-focus="${esc(focus ?? '')}" data-parts="${esc([...new Set(parts)].join(' '))}" data-band="${pin ? '1' : ''}" role="figure" aria-label="${esc(main.id)}">${svg}</div></section>`;
}

/** The search: a step or a circuit by its name or its ID. @param {any} D @param {any} S */
const findHtml = (D, S) => { const W = D.inspect.find; return `<label class="fk-find">${icon('search')}<input data-t="input:insp-find" data-form="insp-find" placeholder="${esc(W.placeholder)}" aria-label="${esc(W.placeholder)}" value="${esc(S.form['insp-find'] ?? '')}" spellcheck="false"></label>${btn('find', `<span>${esc(W.go)}</span>`, 'act')}`; };

// ------------------------------------------------------------------ the selection

/** A typed value as a person reads it. @param {any} v */
const shown = (v) => (v.type === 'NaN' ? 'NaN' : v.type === 'null' ? 'null' : v.type === 'absent' ? '—' : v.type === 'undefined' ? 'undefined' : v.type === 'string' ? JSON.stringify(v.value) : JSON.stringify(v.value));
/** @param {any} D @param {any} v */
const typedHtml = (D, v) => `<span class="fk-ty is-${esc(v.type)}"><small>${esc(D.inspect.types[v.type] ?? v.type)}</small>${v.type === 'json' ? inlineOf(D.languages, v.value) : valueHtml(D, v)}</span>`;
/** A value in colour, as the JavaScript profile reads it; absent is no value, so it's the dash alone. @param {any} D @param {any} v */
const valueHtml = (D, v) => (v.type === 'absent' ? `<code>${esc(shown(v))}</code>` : `<code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, shown(v))}</code>`);
/** A value's lines as the SEJ pane shows them, each with its JSON pointer, folded where it fits. @param {any} v @param {number} width */
function sejLines(v, width) {
  /** @type {{ text: string, ptr: string, leaf: boolean }[]} */
  const out = [];
  const one = (/** @type {any} */ x) => (Array.isArray(x) ? `[${x.map(one).join(', ')}]` : x && typeof x === 'object' ? `{ ${Object.entries(x).map(([k, y]) => `${JSON.stringify(k)}: ${one(y)}`).join(', ')} }` : JSON.stringify(x));
  const walk = (/** @type {any} */ x, /** @type {string} */ ind, /** @type {string} */ lead, /** @type {string} */ ptr, /** @type {string} */ tail) => {
    const line = `${ind}${lead}${one(x)}${tail}`;
    if (line.length <= width || !x || typeof x !== 'object') { out.push({ text: line, ptr, leaf: true }); return; }
    const arr = Array.isArray(x), xs = arr ? x.map((y, i) => [String(i), '', y]) : Object.entries(x).map(([k, y]) => [k, `${JSON.stringify(k)}: `, y]);
    out.push({ text: `${ind}${lead}${arr ? '[' : '{'}`, ptr, leaf: false });
    xs.forEach(([k, l, y], i) => walk(y, `${ind}  `, l, `${ptr}/${String(k).replace(/~/g, '~0').replace(/\//g, '~1')}`, i < xs.length - 1 ? ',' : ''));
    out.push({ text: `${ind}${arr ? ']' : '}'}${tail}`, ptr, leaf: false });
  };
  walk(v, '', '', '', '');
  return out;
}
/** A step's SEJ in colour, the field its code went to marked, every step it reads a press to that step. @param {any} D @param {any} I @param {string} circuit @param {any} st @param {string} [field] */
function stepSejHtml(D, I, circuit, st, field = '') {
  const names = new Set(namesOf(circuitIn(I, circuit))), Ws = D.inspect.selection;
  const rows = sejLines(st, 58).map((l) => {
    const marked = !!field && (l.ptr === field || (l.leaf && field.startsWith(`${l.ptr}/`)));
    const refs = [...l.text.matchAll(/"path": "([a-z][a-z0-9-]*)/g)].map((m) => m[1]).filter((n) => names.has(n));
    return `<div class="fk-sejl${marked ? ' is-field' : ''}"><code class="ca-paint" data-language="json">${lineOf(D.languages, 'json', l.text)}</code>${[...new Set(refs)].map((n) => btn(`ref:${n}`, `${icon('arrow-up')}<span>${esc(labelOf(D, I, circuit, n))}</span>`, 'fk-ref', fill(Ws.refSays, { step: n }))).join('')}</div>`;
  }).join('');
  return `<div class="fk-sej">${rows}</div>`;
}
/** @param {any} D @param {any} S @param {any} A */
function selectionHtml(D, S, A) {
  const I = insOf(D, S), X = S.insp, W = D.inspect.selection, R = D.inspect.roles, main = mainOf(I);
  const chip = (/** @type {any} */ a) => { const st = a.q.states[a.id]; return `<span class="chips fk-g fk-q"><span class="chip tone-${st.tone}" tabindex="0" data-t="qa:${a.key}" aria-label="${esc(`${a.q.word}: ${st.word}`)}">${icon(st.glyph)}<span class="chip-w"><small>${esc(a.q.word)}</small>${esc(st.word)}</span><span class="pop" role="tooltip"><b>${esc(a.q.word)} · ${esc(st.word)}</b><span>${esc(a.says)}</span><span class="fk-qs">${esc(a.q.says)}</span></span></span></span>`; };
  const qs = `<div class="fk-qrow">${chip(A.saved)}${A.where ? chip(A.where) : ''}${A.agree ? chip(A.agree) : ''}</div>`;
  const excerpt = X.sel && !X.sel.none ? `<p class="fk-excerpt">${icon('file')}<small>${esc(fill(W.lineAt, { line: X.sel.line }))}</small><code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, I.code.slice(X.sel.s, X.sel.e).replace(/\s+/g, ' ').slice(0, 90))}</code></p>` : '';
  let body = '';
  if (X.index) body = indexHtml(D, I, X);
  else if (X.orphan) body = orphanHtml(D, I, X);
  else if (!X.sel) {
    const entry = entryOf(D, I, X), c = circuitIn(I, drawnOf(D, I, X)), nav = D.inspect.circuit.navigate;
    const field = (/** @type {string} */ title, /** @type {string[]} */ items) => items.length
      ? `<dt>${esc(title)}</dt><dd>${items.map(item => `<code>${esc(item)}</code>`).join(', ')}</dd>` : '';
    body = entry && meaningOf(D, I, c.id).interpreted ? `<dl class="fk-entry"><dt>${esc(nav.preview)}</dt><dd>`
      + btn('part:operation:' + entry.step, esc(labelOf(D, I, c.id, entry.step)), 'fk-link') + '</dd>'
      + field(nav.inputs, c.source.given.map((/** @type {any} */ input) => input.name))
      + field(nav.outcomes, c.source.outcomes.map((/** @type {any} */ outcome) => outcome.id))
      + `</dl><p class="ed-note">${esc(nav.about)}</p>`
      : `<p class="ed-note">${icon('pointer')}<span>${esc(!I.exact ? D.coherence.words.source : W.none)}</span></p>`;
  }
  else if (X.sel.none) body = `<p class="ed-note">${icon('minus')}<span>${esc(D.inspect.source.noExec)}</span></p>`;
  else if (X.precision === 'line') {
    const cr = creditedOf(I, X.sel.line), n = cr.reduce((a, x) => a + x.steps.length, 0);
    body = `<p class="ed-note fk-lineonly">${icon('rows')}<span>${esc(fill(W.lineOnly, { n, line: X.sel.line, list: cr.map((x) => fill(W.lineCircuit, { n: x.steps.length, circuit: x.c.port ?? x.c.id })).join(', ') }))}</span></p>`
      + cr.map((x) => `<h4>${icon('route')}<span>${esc(x.c.id)}</span><small>${x.steps.length}</small></h4><div class="fk-credits">${x.steps.map((s) => btn('credit:' + x.c.id + '/' + s, esc(labelOf(D, I, x.c.id, s)) + ' ' + esc(s), 'fk-credit', s)).join('')}</div>`).join('');
    const selected = openStep(D,I,X);
    if (selected) {
      const item = stepOf(I, selected.circuit, selected.step);
      body += stepSejHtml(D,I,selected.circuit,item.step) + reviewHtml(D,I,X,selected);
    }
  } else {
    const d = A.dests[X.dest];
    const list = A.dests.map((r, i) => { const role = R[r.role]; return btn(`dest:${i + 1}`, `<i class="fk-tn">${i + 1}</i>${icon(role.glyph)}<span class="fk-dw"><b>${esc(labelOf(D, I, r.circuit, r.step))}</b><small>${esc(role.word)}${r.field ? ` · ${esc(r.field.split('/').slice(2).join('/'))}` : ''}</small></span>`, `fk-dest${i === X.dest ? ' on' : ''}${r.circuit === main.id ? '' : ' is-other'}`, `${role.says}`); }).join('');
    const nav = A.dests.length > 1 ? `<span class="fk-dnav">${btn('dest:prev', icon('step-back'), 'tb icon-only', W.previous)}<small>${esc(fill(W.of, { n: X.dest + 1, total: A.dests.length }))}</small>${btn('dest:next', icon('step-fwd'), 'tb icon-only', W.next)}</span>` : '';
    body = `<h4>${icon('route')}<span>${esc(W.destinations)}</span>${nav}</h4><div class="fk-dests">${list || `<span class="fk-quiet">${esc(W.uncovered)}</span>`}</div>`;
    if (d) {
      const at = stepOf(I, d.circuit, d.step), saved = savedOf(I, d.circuit, d.step), role = R[d.role];
      const pointer = `/sources/${d.circuit}/steps/${at.i}${d.field ?? ''}`;
      const badge = saved ? guide('lock', W.saved, W.savedSays, 'tone-green') : guide('checklist', W.written, fill(W.writtenSays, { n: D.reader.revision }), 'tone-violet');
      const sej = stepSejHtml(D, I, d.circuit, at.step, d.field);
      const tr = at.trace, rule = D.reader.rules[tr.rule];
      const readers = readersIn(I, d.circuit)[d.step] ?? [];
      const inC = d.circuit === I.inspect.circuit ? '' : `<p class="fk-ptr">${icon('route')}<span>${esc(fill(W.inCircuit, { circuit: interpretationOf(D, I, d.circuit).title, id: d.circuit }))}</span></p>`;
      const why = X.why ? `<div class="fk-why"><dl>`
        + `<dt>${esc(W.rule)}</dt><dd><b>${esc(tr.rule)}</b> · ${esc(fill(W.revision, { n: tr.n ?? I.writing.reader.rules }))}<small>${esc(rule?.says ?? '')}</small></dd>`
        + `<dt>${esc(W.form)}</dt><dd><code>${esc(tr.form)}</code> · ${esc(fill(W.lineAt, { line: tr.line }))}</dd>`
        + (at.step?.when !== undefined ? `<dt>${esc(W.when)}</dt><dd>${inlineOf(D.languages, at.step.when)}</dd>` : '')
        + (at.step?.provider ? `<dt>${esc(W.provider)}</dt><dd>${icon('plug')}<b>${esc(at.step.provider)}</b></dd><dt>${esc(W.kernel)}</dt><dd>${icon(D.kernel.kernel.glyph)}<b>${esc(D.kernel.kernel.word)}</b><small>${esc(D.kernel.kernel.runtime)}</small></dd>` : '')
        + `<dt>${esc(W.consumers)}</dt><dd>${readers.length ? readers.map((x) => btn(`ref:${x.step}`, `${icon('arrow-right')}<span>${esc(fill(W.consumerSays, { step: labelOf(D, I, d.circuit, x.step), pointer: x.pointer }))}</span>`, 'fk-ref')).join('') : '—'}</dd>`
        + `</dl></div>` : '';
      const visits = I.cases.length && d.circuit === I.inspect.circuit ? `<h4>${icon('replay')}<span>${esc(W.visits)}</span></h4><div class="fk-visits">${(caseOf(D, S) ?? I.cases[0]).visits.map((/** @type {any} */ v, /** @type {number} */ i) => btn(`visit:${v.id}`, `<i class="fk-tn">${i + 1}</i><span>${esc(fill(W.visitSays, { call: labelOf(D, I, visitsOf(I).id, v.call), line: stepOf(I, visitsOf(I).id, v.call).trace.line }))}</span><small>${esc(D.inspect.compare.visitWords[v.id])}</small>`, `fk-visit${X.visit === v.id ? ' on' : ''}`)).join('')}</div>` : '';
      body += `<div class="fk-dopen"><header><i class="fk-tn">${X.dest + 1}</i>${icon(role.glyph)}<b>${esc(labelOf(D, I, d.circuit, d.step))}</b><small>${esc(d.step)} · ${esc(role.word)}</small>${badge}${btn('why', `${icon('question')}<span>${esc(W.why)}</span>`, `act${X.why ? ' on' : ''}`)}${followBtn(D, I, d)}</header>`
        + `${inC}<p class="fk-ptr">${icon('link')}<span>${esc(fill(W.resolved, { pointer }))}</span></p>${sej}${why}${visits}</div>`;
    }
  }
  const words = D.meaning.words;
  const explain = btn('meaning', icon(words.glyph) + '<span>' + esc(X.meaning ? words.return : words.title) + '</span>', 'act' + (X.meaning ? ' on' : ''), X.meaning ? words.return : words.inspect);
  return `<section class="fk-idp fk-insel" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('inspect')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}<span class="fk-tools">${btn('index', `${icon(X.index ? 'inspect' : 'list')}<span>${esc(X.index ? D.inspect.index.close : D.inspect.index.open)}</span>`, `act${X.index ? ' on' : ''}`)}${explain}${wideBtn(D, S, 'sel')}</span></header><div class="fk-idbody">${qs}${excerpt}${X.found ? foundHtml(D, I, X) : ''}${X.meaning && !X.index ? reasoningHtml(D, I, X, openStep(D, I, X)) : body}</div></section>`;
}

/** Follow a call into the file its function is imported from. @param {any} D @param {any} I @param {any} d */
const followBtn = (D, I, d) => { const f = followOf(D, I, d), F = D.inspect.follow; return f ? btn(`follow:${f.helper}/${f.name}`, `${icon('nest')}<span>${esc(fill(F.go, { file: f.file }))}</span>`, 'act primary', fill(F.goSays, { name: f.name })) : ''; };
/** What the search found: each a press that opens the same selection a click on its code would. @param {any} D @param {any} I @param {any} X */
function foundHtml(D, I, X) {
  const W = D.inspect.find, hits = foundOf(D, I, X.found);
  const list = hits.map((f) => btn(`found:${f.circuit}${f.step ? `/${f.step}` : ''}`, `${icon(f.step ? 'route' : 'braces')}<span class="fk-dw"><b>${esc(f.word)}</b><small>${esc(f.id)}${f.in ? ` · ${esc(f.in)}` : ''}</small></span>`, 'fk-dest')).join('');
  return `<div class="fk-found"><h4>${icon('search')}<span>${esc(W.head)}</span><code>${esc(X.found)}</code>${btn('find:clear', icon('x'), 'tb icon-only', W.clear)}</h4><div class="fk-dests">${list || `<span class="fk-quiet">${esc(fill(W.none, { q: X.found }))}</span>`}</div></div>`;
}
/** The index: each count with its denominator, three ways; a count pressed lists its items, each a press that selects it. @param {any} D @param {any} I @param {any} X */
function indexHtml(D, I, X) {
  const W = D.inspect.index, ix = indexOf(D, I, X);
  if (X.ix) {
    const e = ix[X.ix], ok = e.items.filter((/** @type {any} */ x) => x.ok).length;
    const items = e.items.map((/** @type {any} */ x, /** @type {number} */ n) => btn(`ixi:${X.ix}:${n}`, `${icon(e.plain ? 'rows' : x.ok ? 'check' : 'gap')}<span class="fk-dw"><b>${esc(x.word)}</b><small>${x.line ? esc(fill(D.inspect.selection.lineAt, { line: x.line })) : ''}${e.plain || x.ok ? '' : ` · ${esc(X.ix === 'unknown' ? W.unknownOrigin : W.omitted)}`}</small></span>`, `fk-dest${e.plain || x.ok ? '' : ' is-gap'}`)).join('');
    return `<div class="fk-index"><h4>${btn('ix:back', `${icon('step-back')}<span>${esc(W.back)}</span>`, 'act')}<b>${esc(W.rows[X.ix])}</b><small>${esc(fill(W.of, { n: e.plain ? e.items.length : ok, total: e.items.length }))}</small></h4><div class="fk-dests">${items}</div></div>`;
  }
  const row = (/** @type {string} */ key) => { const e = ix[key], ok = e.items.filter((/** @type {any} */ x) => x.ok).length, gap = !e.plain && ok < e.items.length; return btn(`ix:${key}`, `<span>${esc(W.rows[key])}</span><b>${e.items.length}</b>${e.plain ? '' : `<small>${esc(fill(key === 'unknown' || e.from === 'behavior' ? W.of : W.written, { n: ok, total: e.items.length }))}${gap && e.from === 'original' ? ` · ${esc(fill(W.left, { n: e.items.length - ok }))}` : ''}</small>`}`, `fk-ixrow${gap ? ' is-gap' : ''}`); };
  const part = (/** @type {string} */ from, /** @type {string} */ glyph) => `<section><h5>${icon(glyph)}<span>${esc(W[from])}</span></h5>${Object.keys(ix).filter((key) => ix[key].from === from).map(row).join('')}</section>`;
  return `<div class="fk-index"><h4>${icon('list')}<span>${esc(W.head)}</span></h4><div class="fk-ixgrid">${part('original', 'file')}${part('writing', 'braces')}${part('behavior', 'replay')}</div></div>`;
}
/** A step the index opened that no code is tied to: its SEJ, and that its origin isn't recorded. @param {any} D @param {any} I @param {any} X */
function orphanHtml(D, I, X) {
  const o = X.orphan, at = stepOf(I, o.circuit, o.step), W = D.inspect.index;
  return `<div class="fk-dopen is-orphan"><header>${icon('uncertain')}<b>${esc(labelOf(D, I, o.circuit, o.step))}</b><small>${esc(o.step)} · ${esc(meaningOf(D, I, o.circuit).title)}</small></header><p class="fk-unknown">${icon('uncertain')}<b>${esc(W.rows.unknown)}</b> ${esc(W.unknownOrigin)}</p><p class="fk-ptr">${icon('link')}<span>${esc(fill(D.inspect.selection.resolved, { pointer: `/sources/${o.circuit}/steps/${at.i}` }))}</span></p>${stepSejHtml(D, I, o.circuit, at.step)}</div>`;
}

// ------------------------------------------------------------------ the comparison

/** @param {any} D @param {any} S */
function compareHtml(D, S) {
  const I = insOf(D, S), X = S.insp, W = D.inspect.compare, c = caseOf(D, S);
  if (!I.helper && !I.cases.length) return wrap(D, S, '<p class="ed-note">' + esc(D.inspect.absent.comparison) + '</p>');
  if (I.helper) return wrap(D, S, callsHtml(D, S));
  const P = D.inspect.pairs, lost = lostPair(I, X), base = basePair(D.inspections[I.id]), newer = base && X.pair !== base && !lost ? I.pairs.find((/** @type {any} */ p) => p.id === X.pair) : null;
  if (lost) return wrap(D, S, `<p class="fk-lost">${icon('signal-off')}<b>${esc(P.states.unavailable.word)}</b> ${esc(lost.comparison.says)}</p>`);
  const cases = I.cases.map((/** @type {any} */ k) => btn(`case:${k.id}`, `${icon(k.id === X.applied ? 'check' : 'fixture')}<span>${esc(k.word)}</span>`, `seg-b${k.id === X.pick ? ' on' : ''}`, k.says)).join('');
  const zone = I.zones[(I.cases.find((/** @type {any} */ k) => k.id === X.pick) ?? I.cases[0]).zone];
  const field = (/** @type {string} */ id, /** @type {string} */ word) => `<label class="fk-tf"><small>${esc(word)}</small><input data-t="input:insp-${id}" data-form="insp-${id}" value="${esc(S.form[`insp-${id}`] ?? X[id] ?? '')}" placeholder="${esc(W.empty)}" spellcheck="false"></label>`;
  const form = `<div class="fk-cform"><span class="seg fk-cases">${cases}</span><span class="fk-zone">${icon('clock')}<small>${esc(W.zone)}</small><b>${esc(zone.label)}</b></span>${field('from', W.from)}${field('to', W.to)}${btn('apply', `${icon('play')}<span>${esc(W.apply)}</span>`, 'act primary', W.applySays)}${guide('flask', W.design, W.designSays, 'icon-only tone-violet')}</div>`;
  // A newer pair: its own comparison's state, the earlier pair's difference kept open beside it, stale for this pair.
  const pairNote = newer ? (() => { const st = P.states[newer.comparison.state], was = I.pairs.find((/** @type {any} */ p) => p.id === base);
    const edits = (newer.edits ?? []).map((/** @type {any} */ e) => `<li>${icon(e.file === 'original' ? 'file' : 'nest')}<span><b>${esc(e.file === 'original' ? I.file.split('/').at(-1) : I.helpers.find((/** @type {any} */ h) => h.id === e.file).path.split('/').at(-1))}</b> · ${esc(fill(D.inspect.selection.lineAt, { line: e.line }))}<small>${esc(e.says ?? '')}</small><code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, e.find)}</code>${icon('arrow-right')}<code class="ca-paint" data-language="${esc(D.inspect.source.language)}">${lineOf(D.languages, D.inspect.source.language, e.put)}</code></span></li>`).join('');
    return `<div class="fk-pairnote tone-${st.tone}"><header>${icon(st.glyph)}<b>${esc(newer.word)} · ${esc(st.word)}</b>${newer.comparison.of ? `<small>${esc(fill(P.of, { at: newer.comparison.at, of: newer.comparison.of }))}</small>` : ''}</header><p>${esc(newer.comparison.says)}</p><h5>${esc(P.edits)}</h5><ul>${edits}</ul><p class="fk-stale">${icon('stale')}<b>${esc(fill(P.kept, { pair: was.word }))}</b> ${esc(P.stale)}</p></div>`; })() : '';
  const unmatched = X.unmatched ? `<p class="fk-unmatched">${icon('signal-off')}<b>${esc(D.inspect.unmatched.word)}</b> ${esc(D.inspect.unmatched.says)}</p>` : '';
  if (!c) return wrap(D, S, `${form}${pairNote}${unmatched || `<p class="ed-note">${icon('info')}<span>${esc(W.waits)}</span></p>`}`);
  const visits = `<span class="seg fk-vsw">${c.visits.map((/** @type {any} */ v, /** @type {number} */ i) => btn(`visit:${v.id}`, `${icon('replay')}<span>${esc(fill(W.visit, { n: i + 1, word: W.visitWords[v.id] }))}</span><small>${esc(labelOf(D, I, visitsOf(I).id, v.call))}</small>`, `seg-b${X.visit === v.id ? ' on' : ''}`)).join('')}</span>`;
  const first = c.first >= 0 ? c.observations[c.first] : null, acked = first && X.acked.includes(`${c.id}:${first.id}`);
  const rows = c.observations.map((/** @type {any} */ o, /** @type {number} */ i) => {
    const mark = i === c.first ? `<span class="fk-omark is-red">${esc(W.firstMark)}</span>` : i === c.last && c.first >= 0 ? `<span class="fk-omark">${esc(W.lastMatching)}</span>` : '';
    const where = o.visit ? `${esc(W.visitWords[o.visit])}${o.step ? ` · ${esc(labelOf(D, I, mainOf(I).id, o.step))}` : ''}` : esc(W.kinds[o.kind]);
    const row = btn(`obs:${o.id}`, `<i class="fk-tn${o.same ? '' : ' is-red'}">${String.fromCharCode(65 + i)}</i><span class="fk-ow"><b>${esc(o.says)}</b><small>${esc(W.kinds[o.kind])} · ${where}</small>${mark}</span>${typedHtml(D, o.original)}${typedHtml(D, o.sej)}<span class="fk-ov ${o.same ? 'is-ok' : 'is-red'}">${icon(o.same ? 'check' : 'x')}</span>`, `fk-obs${X.obs === o.id ? ' on' : ''}${o.visit && o.visit !== X.visit ? ' is-other' : ''}${i === c.first ? ' is-first' : ''}`);
    // The observation open stands in its pane's view once, as a line picked in the editor does.
    return X.obs === o.id ? row.replace('<button ', `<button data-stand="obs:${esc(c.id)}:${esc(o.id)}" `) : row;
  }).join('');
  const headRow = `<div class="fk-obs fk-obshead" aria-hidden="true"><i></i><span></span><b>${esc(W.sides.original)}</b><b>${esc(W.sides.sej)}</b><span></span></div>`;
  const tools = first ? `<span class="fk-ctools">${btn('first', `${icon('difference')}<span>${esc(W.first)}</span>`, 'act', W.firstSays)}${btn('changed', `${icon('question')}<span>${esc(W.changed)}</span>`, `act${X.changed ? ' on' : ''}`, W.changedAbout)}${btn('ack', `${icon(acked ? 'check' : 'eye')}<span>${esc(acked ? W.acked : W.ack)}</span>`, `act${acked ? ' on' : ''}`, W.ackSays)}${acked ? `<span class="fk-still">${icon('difference')}<span>${esc(W.open)}</span></span>` : ''}</span>` : `<span class="fk-ctools"><span class="fk-still is-ok">${icon('check-circle')}<span>${esc(fill(W.allMatched, { case: c.word }))}</span></span></span>`;
  return wrap(D, S, `${form}${pairNote}<div class="fk-vrow${newer ? ' is-stale' : ''}">${visits}${tools}</div><div class="fk-obslist">${headRow}${rows}</div>${X.changed && first ? changedHtml(D, S, c, first) : ''}`);
}
/**
 * In a helper file followed into: the calls the caller's case made into the function, each visit its own request and its own answer as
 * that visit's run kept them (nothing borrowed from another visit), and what each side drew after it.
 * @param {any} D @param {any} S
 */
function callsHtml(D, S) {
  const X = S.insp, F = D.inspect.follow, C = X.caller, I0 = writingOf(D, C.id, C), k = C.applied ? I0.cases.find((/** @type {any} */ x) => x.id === C.applied) : null;
  const step = C.step, name = X.circuit?.replace(/^.*?-time-/, '') ?? '';
  if (!k) return `<p class="ed-note">${icon('info')}<span>${esc(F.none)}</span></p>`;
  const chip = k.observations.find((/** @type {any} */ o) => o.kind === 'rendered');
  const rows = k.visits.map((/** @type {any} */ v, /** @type {number} */ i) => {
    const st = k.runs[v.id].steps.find((/** @type {any} */ x) => x.name === step);
    const asked = st?.request ? inlineOf(D.languages, st.request) : '—', answered = st?.answer ? inlineOf(D.languages, st.answer) : '—';
    return `<div class="fk-call${X.visit === v.id ? ' on' : ''}">${btn(`visit:${v.id}`, `<i class="fk-tn">${i + 1}</i><span>${esc(D.inspect.compare.visitWords[v.id])}</span>`, `seg-b${X.visit === v.id ? ' on' : ''}`)}<span><small>${esc(F.asked)}</small>${asked}</span><span><small>${esc(F.answered)}</small>${answered}</span></div>`;
  }).join('');
  const effect = chip ? `<section><h5>${esc(F.effect)}</h5><p class="fk-quiet">${esc(F.effectSays)}</p><div class="fk-two"><span><small>${esc(D.inspect.compare.sides.original)}</small>${typedHtml(D, chip.original)}</span><span><small>${esc(D.inspect.compare.sides.sej)}</small>${typedHtml(D, chip.sej)}</span></div></section>` : '';
  return `<h4>${icon('replay')}<span>${esc(fill(F.calls, { name, case: k.word }))}</span></h4><p class="fk-quiet">${esc(F.own)}</p><div class="fk-calls">${rows}</div>${effect}`;
}
/** What changed at the first difference: the typed values, what each side drew, the reads each sent, and where the SEJ's value came from. @param {any} D @param {any} S @param {any} c @param {any} o */
function changedHtml(D, S, c, o) {
  const I = insOf(D, S), W = D.inspect.compare;
  const chip = c.observations.find((/** @type {any} */ x) => x.kind === 'rendered'), read = c.observations.find((/** @type {any} */ x) => x.kind === 'outbound');
  const src = (/** @type {string} */ id) => { const x = I.sources.find((/** @type {any} */ s) => s.id === id); return x ? `<div class="fk-srcx"><small>${icon('file')}${esc(x.path)} · ${esc(fill(W.fromLine, { line: x.line }))}</small><pre class="ca-paint" data-language="${esc(D.inspect.source.language)}">${x.lines.map((/** @type {string} */ l, /** @type {number} */ i) => `<span class="${x.from + i === x.line ? 'is-hit' : ''}"><i>${x.from + i}</i>${lineOf(D.languages, D.inspect.source.language, l)}</span>`).join('\n')}</pre></div>` : ''; };
  const answer = o.step ? c.runs[o.visit].steps.find((/** @type {any} */ s) => s.name === o.step) : null;
  const visitN = c.visits.findIndex((/** @type {any} */ v) => v.id === o.visit) + 1;
  return `<div class="fk-changed"><h4>${icon('question')}<span>${esc(W.changed)}</span></h4>`
    + `<div class="fk-cg"><section><h5>${esc(fill(W.typed, { at: o.step ? labelOf(D, I, mainOf(I).id, o.step) : o.says }))}</h5><div class="fk-two"><span><small>${esc(W.sides.original)}</small>${typedHtml(D, o.original)}</span><span><small>${esc(W.sides.sej)}</small>${typedHtml(D, o.sej)}</span></div></section>`
    + (chip ? `<section><h5>${esc(W.chip)}</h5><div class="fk-two"><span><small>${esc(W.sides.original)}</small><b class="fk-pa">${esc(chip.original.type === 'absent' ? W.absent : W.present)}</b>${chip.original.type === 'string' ? `<code>${esc(chip.original.value)}</code>` : ''}</span><span><small>${esc(W.sides.sej)}</small><b class="fk-pa">${esc(chip.sej.type === 'absent' ? W.absent : W.present)}</b>${chip.sej.type === 'string' ? `<code>${esc(chip.sej.value)}</code>` : ''}</span></div>${src(chip.source)}</section>` : '')
    + (read ? `<section><h5>${esc(W.reads)}</h5><p class="fk-quiet">${esc(W.readsSays)}</p><div class="fk-two"><span><small>${esc(W.sides.original)}</small>${typedHtml(D, read.original)}</span><span><small>${esc(W.sides.sej)}</small>${typedHtml(D, read.sej)}</span></div></section>` : '')
    + `<section><h5>${esc(W.inspection)}</h5><p class="fk-quiet">${esc(W.inspectionSays)}</p>${src('adapter')}</section>`
    + (answer ? `<section><h5>${esc(W.event)}</h5><p>${esc(fill(W.eventSays, { provider: answer.request ? 'embody' : '', step: o.step, answer: JSON.stringify(answer.answer), visit: visitN }))}</p>${answer.request ? `<div class="fk-two"><span><small>${esc(W.request)}</small>${inlineOf(D.languages, answer.request)}</span><span><small>${esc(W.answered)}</small>${inlineOf(D.languages, answer.answer)}</span></div>` : ''}</section>` : '')
    + `</div></div>`;
}
/** @param {any} D @param {any} S @param {string} body */
const wrap = (D, S, body) => `<section class="fk-idp fk-idpane fk-incmp" aria-label="${esc(D.inspect.compare.head)}"><header class="fk-idh">${icon('comparison')}<b>${esc(D.inspect.compare.head)}</b>${guide('info', D.inspect.compare.head, D.inspect.compare.about, 'icon-only')}<span class="fk-tools">${wideBtn(D, S, 'cmp')}</span></header><div class="fk-idbody">${body}</div></section>`;

// ------------------------------------------------------------------ the bar and the screen

/** The file's own verdicts, the pair, the history, the link and the positions, in the view bar. @param {any} D @param {any} S */
export function inspectBar(D, S) {
  const I = insOf(D, S), X = S.insp, W = D.inspect, B = W.bar, E = I.evidence;
  const st = W.questions.saved.states[I.writing.state];
  const chip = (/** @type {any} */ x, /** @type {string} */ says, /** @type {string} */ key) => `<span class="chips fk-g"><span class="chip tone-${x.tone}" tabindex="0" data-t="fv:${key}" aria-label="${esc(x.word)}">${icon(x.glyph)}<span class="chip-w">${esc(x.word)}</span><span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(says)}</span></span></span></span>`;
  const verdicts = chip(st, fill(st.says, { rules: I.writing.reader.rules, run: I.writing.reader.run.slice(0, 8) }), 'saved')
    + (E.differs.length ? chip(W.file.differs, fill(W.file.differs.says, { list: E.differs.map((/** @type {any} */ d) => d.says ? `${d.word} (${d.says})` : d.word).join('; ') }), 'differs') : '')
    + chip(W.file.incomplete, !E.retained ? W.absent.scope : fill(W.file.incomplete.says, { ...E.retained, list: E.unobserved.map((/** @type {any} */ u) => `${u.word}: ${u.says}`).join(' ') }), 'incomplete');
  const pair = guide(W.pair.glyph, W.pair.word, fill(W.pair.says, { path: I.original.path, bytes: `${I.original.bytes} bytes`, original: I.original.full, writing: I.writing.digest, run: I.writing.reader.run, rules: I.writing.reader.rules }), 'icon-only');
  const pos = !I.exact ? guide('rows', W.questions.where.states.line.word, W.absent.ranges) : `<span class="seg fk-pos" role="radiogroup" aria-label="${esc(B.precision)}"><small>${esc(B.precision)}</small>${['exact', 'line'].map((p) => btn(`precision:${p}`, `${icon(p === 'exact' ? 'target' : 'rows')}<span>${esc(B[p])}</span>`, `seg-b${X.precision === p ? ' on' : ''}`, B[`${p}Says`])).join('')}</span>`;
  const link = X.link === 'copied' ? `<span class="fk-link is-copied">${icon('check')}<span>${esc(B.copied)}</span><code>${esc(inspectionAddressOf(D, S))}</code>${btn('link:open', `${icon('replay')}<span>${esc(B.reload)}</span>`, 'act', B.linkSays)}</span>` : X.link === 'reopened' ? `<span class="fk-link is-reopened">${icon('replay')}<span>${esc(B.reopened)}</span></span>` : '';
  const P = D.inspect.pairs, pairs = (X.pairs ?? []).length > 1 ? `<span class="seg fk-pairs" role="radiogroup" aria-label="${esc(P.head)}"><small>${esc(P.head)}</small>${X.pairs.map((/** @type {string} */ id) => { const p = I.pairs.find((/** @type {any} */ x) => x.id === id), st = P.states[p.comparison.state]; return btn(`pair:${id}`, `${icon(st.glyph)}<span>${esc(p.word)}</span><small>${esc(p.on)}</small>`, `seg-b tone-${st.tone}${X.pair === id ? ' on' : ''}`, `${p.says ?? p.word} ${st.word}: ${p.comparison.says}`); }).join('')}</span>` : '';
  const V = I.variant ? (I.variants ?? []).find((/** @type {any} */ v) => v.id === I.variant) : null;
  const variant = V ? `<span class="chips fk-g"><span class="chip tone-${W.variant.tone} fk-variant" tabindex="0" data-t="fv:variant" aria-label="${esc(V.word)}">${icon(W.variant.glyph)}<span class="chip-w">${esc(V.word)}</span><span class="pop" role="tooltip"><b>${esc(V.word)}</b><span>${esc(V.says)}</span></span></span></span>` : '';
  const F = W.follow, caller = X.caller ? `<span class="fk-callsite">${icon('nest')}<span>${esc(fill(F.from, { file: D.inspections[X.id].file.split('/').at(-1), line: X.caller.sel?.line ?? '' }))}</span>${btn('callsite', `${icon('step-back')}<span>${esc(F.back)}</span>`, 'act primary')}</span>` : '';
  const stale = X.link === 'stale' ? `<span class="fk-link is-stale">${icon('stale')}<span>${esc(P.linkStale)}</span>${btn(`pair:${X.pairs.at(-1)}`, `<span>${esc(P.current)}</span>`, 'act', P.linkStaleSays)}</span>` : '';
  const L = W.keys, layout = `<span class="seg fk-layout">${['desktop', 'narrow'].map((x) => btn(`layout:${x}`, `${icon(x === 'desktop' ? 'desktop' : 'phone')}<span>${esc(L.layouts[x])}</span>`, `seg-b${(X.narrow ? 'narrow' : 'desktop') === x ? ' on' : ''}`)).join('')}</span>`;
  const up = decOf(D, I) && X.mode === 'code' ? crumbsHtml(D, S, I) : '';
  return `${up}<div class="fk-inbar">${caller}${verdicts}${pair}${variant}${pairs}<span class="fk-hist">${btn('back', icon('undo'), `tb icon-only${X.hist.length ? '' : ' is-off'}`, B.back)}${btn('forward', icon('redo'), `tb icon-only${X.fwd.length ? '' : ' is-off'}`, B.forward)}</span>${btn('link:copy', `${icon('link')}<span>${esc(B.copy)}</span>`, 'act', B.linkSays)}${link}${stale}${pos}${layout}</div>`;
}
/** @param {any} D @param {any} S */
export function inspectScreen(D, S) {
  const I0 = insOf(D, S);
  if (S.insp.mode !== 'code' && decOf(D, I0)) return `<div class="fk-page fk-idpage"><div class="fk-board fk-ins fk-decboard"><div class="fk-instrip">${inspectBar(D, S)}</div>${decomposeHtml(D, S, I0, helpersOf(D, I0, S.insp))}${S.insp.src && S.insp.mode !== 'usecase' ? '' : ''}</div></div>`;
  const A = answersOf(D, S), X = S.insp, on = X.wide;
  const lay = (/** @type {string} */ id, /** @type {string} */ html) => (on ? html.replace('<section class="', on === id ? '<section class="is-wide ' : '<section inert class="') : html);
  const K = D.inspect.keys, side = X.side ?? (I0.exact ? 'code' : 'circuit');
  const said = X.sel && !X.sel.none && A.where ? fill(K.announce, { line: X.sel.line, code: insOf(D, S).code.slice(X.sel.s, X.sel.e).replace(/\s+/g, ' ').slice(0, 60), where: A.where.q.states[A.where.id].word, agree: A.agree ? A.agree.q.states[A.agree.id].word : '' }) : '';
  const sides = `<span class="seg fk-sides" role="tablist" aria-label="${esc(K.side)}">${['code', 'circuit'].map((x) => btn(`side:${x}`, `${icon(x === 'code' ? 'file' : 'route')}<span>${esc(K.sides[x])}</span>`, `seg-b${side === x ? ' on' : ''}`)).join('')}</span>`;
  return `<div class="fk-page fk-idpage"><div class="fk-board fk-ins${on ? ' has-wide' : ''}${X.narrow ? ' is-narrow' : ''} side-${side}"><div class="fk-instrip">${inspectBar(D, S)}${sides}</div><div class="fk-inleft">${lay('src', sourceHtml(D, S, A))}</div><div class="fk-inright">${lay('board', boardHtml(D, S, A))}<div class="fk-inlow">${lay('sel', selectionHtml(D, S, A))}${lay('cmp', compareHtml(D, S))}</div></div><p id="fk-said" class="sr" role="status" aria-live="polite">${esc(said)}</p></div></div>`;
}
/** The file's link on Files: its inspection, and the three answers the file holds. @param {any} D @param {any} S @param {string} file */
export function inspectionOfFile(D, S, file) {
  if (!S.insp) return null;
  const I = insOf(D, S);
  return I.listing === file ? I : null;
}
export { answersOf };

export { inspectionAddressOf as addressOf };
