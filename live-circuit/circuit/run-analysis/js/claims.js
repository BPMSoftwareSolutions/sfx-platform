// @ts-check
/**
 * Checking a claim. The statement is split into propositions (data/claims.json `split` and `causal`). Each is about one run: the one the
 * statement names, the one the claim was opened beside, or one the person chose. Each is tested along its type's lines of inquiry, and every
 * line names what it read, what covered the interval and the predicate it stands for.
 *   - Supported needs a record that matches.
 *   - Contradicted needs a record that proves otherwise, or an absence inside demonstrated coverage.
 *   - Unresolved is an interval no source covers, or a read not served yet (drawn as its absence).
 *   - Conflicting is two sources that disagree, both shown with their clocks.
 * A causal link stands only on its premises and a record joining them. Pure: everything here is what the reads answered.
 *
 *   claimReadsOf(S, D, t)    the reads the claim document needs for the view it shows
 *   findingsOf(S, D, t)      the claim, its propositions, their lines and findings, the last proven transition and the next expected
 *   blockingOf(S, D, t)      the blocking view's lease chain, sampled waits and capture coverage
 *   acrossOf(S, D, t)        claims grouped by the grouping chosen, each finding counted by the claims grain, unreviewed kept
 *   claimStep(S, D, t, c)    the document's commands: a view or a subject set, a claim recorded, a finding or an entry kept
 *   coverageOf(caps, from, to) how much of an interval complete capture covers, and the gaps
 *
 * Adopted from the run analysis design's js/claims.js as the platform's own. Its departures:
 *   - The design reads its world's tables. The platform reads the API host's answers:
 *     - a run, through the Run document's reads and model;
 *     - a lease's observations, the waits sampled and the capture intervals, through read-run-diagnostics over an interval;
 *     - the related runs, through the runs grain;
 *     - the claims, through read-run-claim and the claims grain.
 *   - A run's input is not served, so a run's lease is the one its own observations name, and related runs are its capability's runs near
 *     it, whatever their input.
 *   - The clocks are compared at the root operation that starts nearest the lease's time.
 *   - Every threshold and code is data (claims.json `windows` and `codes`).
 */
import { ticksOf, iso7, PER_S, PER_MS, PER_MIN, PER_DAY } from './time.js';
import { readOf, queryOf, catalogueRead } from './runs.js';
import { answerOf, runReadsOf, claimRead } from './app.js';
import { inspected } from './views/run.js';

const UUID = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\b/gi;
const WHOLE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The states a run has ended in. */
const ENDED = ['completed', 'failed', 'canceled', 'stopped'];
/** A code of claims.json as a pattern. @param {any} D @param {string} k */
const code = (D, k) => new RegExp(D.claims.codes[k]);
/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.id === id ? f(x) : x)) });
/** The instant the document reads up to while a run is still going: when it was opened, so a ticking clock names no new read. @param {any} S @param {any} t */
const asOf = (S, t) => t.at ?? S.now;

/** A read of one diagnostic source over an interval. @param {any} D @param {string} source @param {number} from @param {number} to */
export function diagRead(D, source, from, to) {
  const r = catalogueRead(D, 'diagnostics');
  const path = `${r.route.replace('{source}', source)}?from=${encodeURIComponent(iso7(from))}&to=${encodeURIComponent(iso7(to))}`;
  return { key: path, id: r.id, path, source };
}
/** The rows a diagnostics read answered, or its answer while it has none. @param {any} S @param {any} r */
const rowsOf = (S, r) => { const a = answerOf(S, r.key); return a.state === 'ok' ? { ok: true, rows: a.value?.rows ?? [], a } : { ok: false, rows: [], a: { ...a, id: r.id, key: r.key } }; };

/** The claims grain's most recent claims, for the empty document to pick from. @param {any} D */
export const pickRead = (D) => readOf(D, { ...queryOf(D, 'all'), grain: 'claims', sort: [{ field: 'at', dir: 'desc' }], page: { size: D.claims.pick, pages: 1, after: null } }, { zone: 'utc' });
/** The runs grain's search for a run named by the start of its id. @param {any} D @param {string} prefix */
const refRead = (D, prefix) => readOf(D, { ...queryOf(D, 'all'), search: prefix, page: { size: 2, pages: 1, after: null } }, { zone: 'utc' });
/** The runs of a run's capability admitted near it: the runs a statement about it might mean. @param {any} D @param {any} I */
function relatedRead(D, I) {
  const m = D.claims.windows.relatedMinutes * PER_MIN;
  return readOf(D, { ...queryOf(D, 'all'), where: [{ field: 'capability', op: 'is', value: I.cap }], time: { field: D.grains.timeField, from: I.r.admitted - m, to: I.r.admitted + m }, sort: [{ field: 'at', dir: 'asc' }] }, { zone: 'utc' });
}
/** The claims grain grouped by a grouping, once for every claim and once for each finding. @param {any} D @param {string} by */
export function acrossReads(D, by) {
  const q = (/** @type {any[]} */ where) => readOf(D, { ...queryOf(D, 'all'), grain: 'claims', where, group: by, page: { size: 1, pages: 1, after: null } }, { zone: 'utc' });
  return [{ finding: null, read: q([]) }, ...[...D.claims.findings, D.claims.unreviewed].map((/** @type {string} */ f) => ({ finding: f, read: q([{ field: 'finding', op: 'is', value: f }]) }))];
}

/**
 * The claim the document checks: a kept one (read-run-claim), with the findings kept beside it, or the text the person recorded here.
 * @param {any} S @param {any} D @param {any} t
 */
export function claimOf(S, D, t) {
  if (t.claim) {
    const r = claimRead(D, t.claim), a = answerOf(S, r.key);
    if (a.state !== 'ok') return { id: t.claim, text: '', read: r, answer: a, refs: [], kept: [], recorded: true };
    const c = a.value.claim;
    if (c.id !== t.claim || (t.run != null && c.run !== t.run)) return { id: t.claim, text: '', read: r, answer: { state: 'refused', code: 'CLAIM_IDENTITY_MISMATCH' }, refs: [], kept: [], recorded: true };
    return {
      id: c.id, text: c.text, speaker: c.speaker ?? c.model ?? null, harness: c.harness ?? null, version: c.version ?? null, session: c.session ?? null, round: c.round ?? null,
      at: c.at ? ticksOf(c.at) : null, saidBy: c.run, refs: (c.references?.length ? c.references : refsIn(c.text)).map((/** @type {string} */ x) => x.toLowerCase()), read: r, answer: a, recorded: true,
      kept: a.value.findings ?? [],
    };
  }
  const text = t.recorded?.text ?? '';
  return { id: null, text, speaker: null, harness: null, version: null, session: null, round: null, at: t.recorded?.at ?? null, saidBy: null, refs: refsIn(text), read: null, answer: null, recorded: !!t.recorded, kept: [] };
}
/** The run ids a statement names, whole or by their first eight characters. @param {string} text */
const refsIn = (text) => [...String(text).matchAll(UUID)].map((m) => m[0].toLowerCase());

/** Split a statement into propositions, each with its type and the words it came from; a causal link between them its own. @param {any} D @param {string} text */
export function splitOf(D, text) {
  const C = D.claims;
  const parts = String(text).split(new RegExp(C.causal, 'i'));
  /** @type {any[]} */
  const props = [];
  parts.forEach((p, i) => {
    const s = p.trim().replace(/[.;]+$/, '');
    if (!s) return;
    const hit = C.split.find((/** @type {any} */ x) => new RegExp(x.match, 'i').test(s));
    props.push({ text: s, type: hit?.type ?? C.split[1]?.type ?? C.split[0].type, part: i });
  });
  if (parts.length > 1 && props.length > 1) props.push({ text: `${props[props.length - 2]?.text ?? ''} ⇐ ${props[props.length - 1]?.text ?? ''}`, type: 'causal', premises: [props.length - 2, props.length - 1] });
  return props;
}

/**
 * The run a reference names: itself when whole; by the start of its id, the one run the runs grain finds for it.
 * @param {any} S @param {any} D @param {string} ref @returns {{ id: string | null, read: any }}
 */
function refRun(S, D, ref) {
  if (WHOLE.test(ref)) return { id: ref, read: null };
  const r = refRead(D, ref), a = answerOf(S, r.key);
  const rows = a.state === 'ok' ? a.value.rows ?? [] : [];
  return { id: rows.length === 1 ? String(rows[0].run ?? rows[0].key) : null, read: r };
}

/**
 * One run as the claim reads it: the Run document's reads and model, the interval its lines look at (from its request, else its admission, to
 * its end, else when the document opened), and the diagnostics its lines need over that interval.
 * @param {any} S @param {any} D @param {any} t @param {string} id @param {Set<string>} need the lines asked of it
 */
function subjectOf(S, D, t, id, need) {
  const R = runReadsOf(S, D, { run: id });
  const I = inspected(S, D, { run: id });
  const req = answerOf(S, R.request.key);
  /** @type {{ from: number, to: number } | null} */
  let win = null;
  if (I && req.state !== 'reading') {
    const asked = req.state === 'ok' ? req.value.rows?.[0]?.at : null;
    const from = (asked ? ticksOf(asked) : null) ?? I.r.admitted;
    const end = I.r.ended != null ? Math.min(asOf(S, t), I.r.ended) : asOf(S, t);
    if (from != null) win = { from, to: Math.max(from, end) };
  }
  const W = D.claims.windows;
  /** @type {Record<string, any>} */
  const diag = {};
  if (win) {
    if (need.has('lease')) diag.lease = diagRead(D, 'lease', win.from - W.leaseSlackSeconds * PER_S, win.to + W.leaseSlackSeconds * PER_S);
    if (need.has('sql') || need.has('deadlock')) { diag.waits = diagRead(D, 'waits', win.from, win.to); diag.capture = diagRead(D, 'capture', win.from, win.to); }
  }
  return { id, R, I, win, diag, reads: [R.run, R.row, R.request, R.attempts, ...R.circuits, ...Object.values(diag)] };
}

/**
 * The claim's propositions and the runs each is about, before any line is tested: what readsOf names and findingsOf tests.
 * @param {any} S @param {any} D @param {any} t
 */
function planOf(S, D, t) {
  const claim = claimOf(S, D, t);
  const props = splitOf(D, claim.text);
  const refs = claim.refs.map((/** @type {string} */ x) => refRun(S, D, x));
  const first = refs.find((x) => x.id)?.id ?? t.run ?? null;
  /** @type {Map<string, Set<string>>} */
  const need = new Map();
  const about = props.map((p, i) => {
    if (p.type === 'causal') return null;
    const id = t.subjects?.[i] ?? first;
    if (id) { const s = need.get(id) ?? new Set(); for (const l of D.claims.types[p.type].lines) s.add(l); need.set(id, s); }
    return id;
  });
  if (first && !need.has(first)) need.set(first, new Set());
  const subjects = new Map([...need].map(([id, lines]) => [id, subjectOf(S, D, t, id, lines)]));
  return { claim, props, refs, first, about, subjects };
}

/** @param {any} S @param {any} D @param {any} t */
export function claimReadsOf(S, D, t) {
  /** @type {any[]} */
  const out = [];
  if (t.view === 'across') { for (const x of acrossReads(D, t.by ?? D.claims.groupings[0])) out.push(x.read); return out; }
  const P = planOf(S, D, t);
  if (P.claim.read) out.push(P.claim.read);
  if (!P.claim.text) { if (!t.claim) out.push(pickRead(D)); return out; }
  for (const r of P.refs) if (r.read) out.push(r.read);
  if (t.view === 'blocking') {
    const B = chainOf(S, D, t, P);
    if (B.subject) out.push(...B.subject.reads);
    out.push(...coverageReads(S, D, t));
    return out;
  }
  for (const s of P.subjects.values()) out.push(...s.reads);
  const f = P.first ? P.subjects.get(P.first) : null;
  if (f?.I?.cap && f.I.r.admitted != null) out.push(relatedRead(D, f.I));
  return out;
}

/**
 * Everything the inquiry shows. @param {any} S @param {any} D @param {any} t
 */
export function findingsOf(S, D, t) {
  const P = planOf(S, D, t);
  const out = P.props.map((p, i) => {
    if (p.type === 'causal') return { ...p, i, subject: null, lines: [], auto: null };
    const id = P.about[i];
    if (!id) return { ...p, i, subject: null, lines: [], auto: { finding: 'unresolved', why: D.surface.claim.noSubject } };
    const s = P.subjects.get(id);
    if (!s.I) return { ...p, i, subject: id, lines: [], auto: null, run: answerOf(S, s.R.run.key), runRead: s.R.run };
    const lines = D.claims.types[p.type].lines.map((/** @type {string} */ l) => lineOf(S, D, l, s));
    return { ...p, i, subject: id, lines, auto: combine(D, lines), transition: transitionOf(s.I) };
  });
  // A causal link: contradicted if a premise is, supported only by a record joining them, otherwise unresolved.
  for (const p of out) if (p.type === 'causal') {
    const [a, b] = p.premises.map((/** @type {number} */ k) => out[k]);
    const join = a?.subject && b?.subject ? joinOf(S, D, P, b.subject, a.subject) : null;
    const f = !a?.auto?.finding || !b?.auto?.finding ? 'unresolved' : a.auto.finding === 'contradicted' || b.auto.finding === 'contradicted' ? 'contradicted' : join ? 'supported' : 'unresolved';
    const why = f === 'contradicted' ? D.surface.claim.causalContradicted : join ? D.surface.claim.causalJoined : D.surface.claim.causalOrder;
    p.lines = [{ id: 'mechanism', finding: f, rows: join ? [join] : [], sources: [], coverage: null, why, predicate: D.claims.lines.mechanism.predicate, params: {} }];
    p.auto = { finding: f, why };
  }
  const f = P.first ? P.subjects.get(P.first) : null;
  const related = f?.I?.cap && f.I.r.admitted != null ? relatedOf(S, D, f.I) : { ids: [], more: 0, answer: null, read: null };
  return { claim: P.claim, props: out, related, subjects: P.subjects };
}

/** One proposition's finding from its lines: the first in precedence any line reached, or reading while any line is. @param {any} D @param {any[]} lines */
function combine(D, lines) {
  if (lines.some((x) => x.reading)) return { finding: null, why: '', reading: true };
  for (const f of D.claims.precedence) { const l = lines.find((x) => x.finding === f); if (l) return { finding: f, why: l.why, line: l.id }; }
  return { finding: 'unresolved', why: '' };
}

/** @param {string | null | undefined} id */
const short = (id) => String(id ?? '').slice(0, 8);
/** A line still waiting on its reads. @param {any} base */
const reading = (base) => ({ ...base, finding: null, reading: true, rows: [], why: '' });

/**
 * One line of inquiry for one run: what it read, what covered the interval, what it found and why, and the predicate it stands for.
 * @param {any} S @param {any} D @param {string} id @param {any} s the run, as subjectOf reads it
 */
export function lineOf(S, D, id, s) {
  const L = D.claims.lines[id];
  const C = D.surface.claim.why;
  const I = s.I, win = s.win;
  const sources = L.sources.map((/** @type {string} */ x) => ({ table: x }));
  const params = { '@run': s.id, '@capability': I.cap, '@from': win ? iso7(win.from) : '', '@to': win ? iso7(win.to) : '', '@lease': '' };
  const base = { id, sources, params, predicate: L.predicate };
  const ops = I.execs.flatMap((/** @type {any} */ x) => x.ops.map((/** @type {any} */ o) => ({ ...o, root: x.parent == null })));
  const req = answerOf(S, s.R.request.key), att = answerOf(S, s.R.attempts.key);
  const reqRows = req.state === 'ok' ? req.value.rows ?? [] : [];
  const attRows = att.state === 'ok' ? att.value.rows ?? [] : [];
  const unheld = (/** @type {any} */ a, /** @type {any} */ r) => (a.state === 'ok' ? null : { ...a, id: r.id, key: r.key });
  if (id === 'lease') {
    if (!s.diag.lease) return reading(base);
    const x = rowsOf(S, s.diag.lease);
    if (x.a.state === 'reading') return reading(base);
    if (!x.ok) return { ...base, finding: 'unresolved', rows: [], absent: x.a, why: '' };
    const mine = x.rows.filter((/** @type {any} */ o) => o.run_id === s.id);
    const keys = new Set(mine.map((/** @type {any} */ o) => o.lease_key));
    const rows = keys.size ? x.rows.filter((/** @type {any} */ o) => keys.has(o.lease_key)) : x.rows;
    const p = { ...params, '@lease': [...keys].join(', ') };
    const denied = mine.find((/** @type {any} */ o) => code(D, 'denied').test(o.event));
    if (denied) return { ...base, params: p, finding: 'supported', rows, cite: [denied], why: C.leaseDenied.replace('{holder}', short(denied.holder_run_id)).replace('{attempt}', denied.attempt).replace('{at}', denied.observed_at) };
    const acquired = mine.find((/** @type {any} */ o) => code(D, 'acquired').test(o.event));
    const others = rows.filter((/** @type {any} */ o) => o.run_id !== s.id && code(D, 'denied').test(o.event));
    if (acquired) {
      // The lease service's clock against the trace's: when the lease says it was taken, and the root operation that starts nearest it.
      const at = ticksOf(acquired.observed_at);
      const op = ops.filter((/** @type {any} */ o) => o.root && o.start != null).sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(a.start - at) - Math.abs(b.start - at))[0] ?? null;
      const skew = op ? at - op.start : 0;
      if (Math.abs(skew) > D.claims.windows.clockApartMs * PER_MS) return { ...base, params: p, finding: 'conflicting', rows, cite: [acquired], against: { at: iso7(op.start), op: op.name, cursor: op.cursor }, why: C.leaseClocks.replace('{lease}', acquired.observed_at).replace('{trace}', iso7(op.start)).replace('{ms}', String(Math.round(Math.abs(skew) / PER_MS))) };
      return { ...base, params: p, finding: 'contradicted', rows, cite: [acquired], others, why: others.length ? C.leaseOther.replace('{other}', short(others[0].run_id)).replace('{at}', others[0].observed_at) : C.leaseHeld.replace('{at}', acquired.observed_at) };
    }
    return { ...base, params: p, finding: x.rows.length ? 'contradicted' : 'unresolved', rows, cite: [], why: x.rows.length ? C.leaseNone : C.leaseNoRows };
  }
  if (id === 'admission') {
    if (req.state === 'reading') return reading(base);
    const refused = reqRows.find((/** @type {any} */ r) => code(D, 'refused').test(String(r.response ?? '')));
    if (refused) return { ...base, finding: 'supported', rows: reqRows, cite: [refused], why: C.refused.replace('{code}', refused.refusal ?? '') };
    return { ...base, finding: reqRows.length || I.r.admitted != null ? 'contradicted' : 'unresolved', rows: reqRows, cite: reqRows, absent: unheld(req, s.R.request), why: I.r.admitted != null ? C.admitted.replace('{at}', iso7(I.r.admitted)) : '' };
  }
  if (id === 'sql' || id === 'deadlock') {
    if (!s.diag.waits) return reading(base);
    const w = rowsOf(S, s.diag.waits), c = rowsOf(S, s.diag.capture);
    if (w.a.state === 'reading' || c.a.state === 'reading') return reading(base);
    if (id === 'deadlock') {
      const victim = attRows.find((/** @type {any} */ a) => code(D, 'deadlock').test(String(a.failure ?? '')));
      if (victim) return { ...base, finding: 'supported', rows: [victim], cite: [victim], why: C.deadlock };
    }
    if (!w.ok || !c.ok) return { ...base, finding: 'unresolved', rows: [], absent: !w.ok ? w.a : c.a, why: '' };
    const waits = w.rows.filter((/** @type {any} */ x) => x.run_id === s.id && ticksOf(x.captured_at) >= win.from && ticksOf(x.captured_at) < win.to);
    const coverage = coverageOf(c.rows, win.from, win.to);
    const lock = id === 'sql' ? waits.find((/** @type {any} */ x) => code(D, 'lockWait').test(x.wait_type ?? '') && x.blocking_session_id != null) : null;
    if (lock) return { ...base, finding: 'supported', rows: [lock, ...waits.filter((/** @type {any} */ x) => x !== lock)], coverage, cite: [lock], blocking: lock, why: C.sqlWait.replace('{spid}', lock.session_id).replace('{holder}', lock.blocking_session_id).replace('{wait}', lock.wait_type).replace('{ms}', lock.wait_ms) };
    if (coverage.complete) return { ...base, finding: 'contradicted', rows: waits, coverage, why: C.sqlAbsent };
    return { ...base, finding: 'unresolved', rows: waits, coverage, unavailable: coverage.gaps, why: C.sqlUncovered.replace('{gaps}', gapsText(coverage.gaps)) };
  }
  if (id === 'timeout') {
    if (att.state === 'reading') return reading(base);
    if (att.state !== 'ok') return { ...base, finding: 'unresolved', rows: [], absent: unheld(att, s.R.attempts), why: '' };
    const a = attRows.find((/** @type {any} */ x) => code(D, 'timeout').test(String(x.failure ?? '')));
    return a ? { ...base, finding: 'supported', rows: [a], cite: [a], why: C.timeout } : { ...base, finding: I.r.ended != null ? 'contradicted' : 'unresolved', rows: attRows, why: C.noTimeout };
  }
  if (id === 'provider-refusal') {
    const refused = ops.find((/** @type {any} */ o) => o.state === 'refused');
    if (refused) return { ...base, finding: 'supported', rows: refused.refusal ? [refused.refusal] : [], why: C.providerRefused.replace('{op}', refused.name).replace('{code}', refused.refusal?.code ?? '') };
    return { ...base, finding: I.events.length ? 'contradicted' : 'unresolved', rows: [], why: I.events.length ? C.noProviderRefusal : C.noTrace };
  }
  if (id === 'submission') {
    if (req.state === 'reading') return reading(base);
    const asked = reqRows[0]?.at ? ticksOf(reqRows[0].at) : I.r.admitted;
    return { ...base, finding: reqRows.length || I.r.admitted != null ? 'contradicted' : 'supported', rows: reqRows, absent: unheld(req, s.R.request), why: asked != null ? C.submitted.replace('{at}', iso7(asked)) : '' };
  }
  if (id === 'provider') {
    const contacted = I.events.filter((/** @type {any} */ e) => e.payload?.providerEvidence);
    if (contacted.length) return { ...base, finding: 'contradicted', rows: contacted.map((/** @type {any} */ e) => ({ cursor: e.cursor, cell: e.payload.cellId ?? null, provider: e.payload.providerBinding ?? null, contact: e.payload.providerEvidence })), cite: contacted.slice(0, 1), why: C.reached.replace('{n}', contacted.length).replace('{cursor}', contacted[0].cursor) };
    const unread = I.unread.length;
    return { ...base, finding: unread ? 'unresolved' : 'supported', rows: [], why: unread ? C.reachUnread.replace('{n}', unread) : C.notReached };
  }
  if (id === 'outcome') {
    const done = ENDED.includes(I.state);
    return { ...base, finding: !done ? 'unresolved' : I.state === 'completed' ? 'supported' : 'contradicted', rows: done ? [{ variant: I.r.outcome?.variant ?? null, completed_at: I.r.ended != null ? iso7(I.r.ended) : null }] : [], why: done ? C.outcome.replace('{variant}', I.r.outcome?.variant ?? '') : C.noOutcome };
  }
  return { ...base, finding: 'unresolved', rows: [], why: '' };
}

/** The predicate a line stands for, its parameters declared with the values it read with. @param {any} l */
export const predicateOf = (l) => `${Object.entries(l.params ?? {}).map(([k, v]) => `DECLARE ${k} nvarchar(512) = N'${String(v).replace(/'/g, "''")}';`).join('\n')}\n${l.predicate}`;

/** Gaps as text: each stretch, and why capture missed it where a row says. @param {any[]} gaps */
export const gapsText = (gaps) => gaps.map((g) => `${g.from}–${g.to}${g.note ? ` (${g.note})` : ''}`).join('; ');

/** How much of an interval complete capture covers, and the gaps. @param {any[]} caps @param {number} from @param {number} to */
export function coverageOf(caps, from, to) {
  const done = caps.filter((x) => x.complete).map((x) => [Math.max(from, ticksOf(x.from_at)), Math.min(to, ticksOf(x.to_at))]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  /** @type {any[]} */
  const gaps = [];
  let cur = from;
  for (const [a, b] of done) { if (a > cur) gaps.push({ from: iso7(cur), to: iso7(a), note: caps.find((x) => !x.complete && ticksOf(x.from_at) < a && ticksOf(x.to_at) > cur)?.note ?? null }); cur = Math.max(cur, b); }
  if (cur < to) gaps.push({ from: iso7(cur), to: iso7(to), note: caps.find((x) => !x.complete && ticksOf(x.to_at) > cur)?.note ?? null });
  return { complete: gaps.length === 0, gaps, intervals: caps };
}

/**
 * A record joining a cause to an effect: a denial, in the effect's run, naming the cause's run as its holder, among the lease observations
 * read for either. @param {any} S @param {any} D @param {any} P @param {string} cause @param {string} effect
 */
function joinOf(S, D, P, cause, effect) {
  for (const id of [effect, cause]) {
    const s = P.subjects.get(id);
    const rows = s?.diag.lease ? rowsOf(S, s.diag.lease).rows : [];
    const j = rows.find((/** @type {any} */ x) => x.run_id === effect && x.holder_run_id === cause && code(D, 'denied').test(x.event));
    if (j) return j;
  }
  return null;
}

/** The runs a statement about a run might mean: its capability's, admitted near it, as the runs grain answered. @param {any} S @param {any} D @param {any} I */
function relatedOf(S, D, I) {
  const r = relatedRead(D, I), a = answerOf(S, r.key);
  if (a.state !== 'ok') return { ids: [], more: 0, answer: { ...a, id: r.id, key: r.key }, read: r };
  const rows = a.value.rows ?? [];
  const ids = rows.map((/** @type {any} */ x) => String(x.run ?? x.key));
  return { ids, more: typeof a.value.matched === 'number' ? Math.max(0, a.value.matched - ids.length) : 0, answer: a, read: r };
}

/**
 * The last transition the trace proves before the run's longest silence, and the observation it showed next.
 * @param {any} I
 */
function transitionOf(I) {
  const evs = I.events.filter((/** @type {any} */ e) => typeof e.at === 'string');
  const opAt = new Map(I.execs.flatMap((/** @type {any} */ x) => x.ops.filter((/** @type {any} */ o) => o.cursor != null).map((/** @type {any} */ o) => [o.cursor, o.name])));
  let best = -1, gap = 0;
  for (let i = 1; i < evs.length; i += 1) { const d = ticksOf(evs[i].at) - ticksOf(evs[i - 1].at); if (d > gap) { gap = d; best = i; } }
  if (best < 0) return null;
  const a = evs[best - 1], b = evs[best];
  return { last: { cursor: a.cursor, kind: a.kind, op: opAt.get(a.cursor) ?? null, at: ticksOf(a.at) }, next: { cursor: b.cursor, kind: b.kind, op: opAt.get(b.cursor) ?? null, at: ticksOf(b.at) }, silence: gap };
}

/**
 * The run a blocking chain is about: the one the line opened it on, else the proposition's in front. @param {any} S @param {any} D @param {any} t @param {any} [P]
 */
function chainOf(S, D, t, P = planOf(S, D, t)) {
  const id = t.chain?.run ?? P.about[t.prop ?? 0] ?? P.first;
  return { id, subject: id ? subjectOf(S, D, t, id, new Set(['lease'])) : null };
}
/** The waits sampled and the capture intervals over the coverage the blocking view shows, up to when the document opened. @param {any} S @param {any} D @param {any} t */
function coverageReads(S, D, t) {
  const to = asOf(S, t), from = to - D.claims.windows.coverageDays * PER_DAY;
  return [diagRead(D, 'waits', from, to), diagRead(D, 'capture', from, to)];
}

/**
 * The blocking view: the lease chain of the chain's run (waiter, lease, holder, every observation on that lease in its interval), the waits
 * sampled with a blocker over the coverage days, each with the holder's sample beside it, and the capture's coverage over those days.
 * @param {any} S @param {any} D @param {any} t
 */
export function blockingOf(S, D, t) {
  const B = chainOf(S, D, t);
  const s = B.subject;
  const lease = s?.diag.lease ? rowsOf(S, s.diag.lease) : null;
  const mine = lease?.ok ? lease.rows.filter((/** @type {any} */ o) => o.run_id === s.id) : [];
  const keys = new Set(mine.map((/** @type {any} */ o) => o.lease_key));
  const obs = lease?.ok ? lease.rows.filter((/** @type {any} */ o) => !keys.size || keys.has(o.lease_key)) : [];
  const denial = obs.find((/** @type {any} */ o) => code(D, 'denied').test(o.event) && o.run_id === s?.id) ?? obs.find((/** @type {any} */ o) => code(D, 'denied').test(o.event)) ?? null;
  const [wr, cr] = coverageReads(S, D, t);
  const w = rowsOf(S, wr), c = rowsOf(S, cr);
  const to = asOf(S, t), from = to - D.claims.windows.coverageDays * PER_DAY;
  const waits = w.rows.filter((/** @type {any} */ x) => x.blocking_session_id != null).map((/** @type {any} */ x) => ({ ...x, holder: w.rows.find((/** @type {any} */ h) => h.captured_at === x.captured_at && h.session_id === x.blocking_session_id) ?? null }));
  return { run: B.id, lease, keys: [...keys], obs, denial, waits, waitsAnswer: w, captureAnswer: c, coverage: c.ok ? coverageOf(c.rows, from, to) : null };
}

/**
 * Across claims: grouped by the grouping chosen, each finding counted by the claims grain, unreviewed kept, every count a door to its
 * population. A grouping's read the grain refuses is drawn as its absence. @param {any} S @param {any} D @param {any} t
 */
export function acrossOf(S, D, t) {
  const by = t.by ?? D.claims.groupings[0];
  const reads = acrossReads(D, by);
  /** @type {Map<string | null, any>} */
  const g = new Map();
  /** @type {any} */
  let absent = null;
  for (const x of reads) {
    const a = answerOf(S, x.read.key);
    if (a.state !== 'ok') { absent ??= { ...a, id: x.read.id, key: x.read.key }; continue; }
    for (const k of a.value.groups ?? []) {
      if (!g.has(k.key)) g.set(k.key, { key: k.key, total: 0, ...Object.fromEntries([...D.claims.findings, D.claims.unreviewed].map((/** @type {string} */ f) => [f, 0])) });
      g.get(k.key)[x.finding ?? 'total'] = k.count;
    }
  }
  return { by, groups: [...g.values()].sort((a, b) => b.total - a.total), absent };
}

/**
 * The claim document's commands. A view, a proposition, a line or the run a proposition is about set. A claim recorded: kept as said
 * through keep-run-claim, and checked here at once. A finding: kept beside the claim through keep-run-claim-finding, with the rows each line
 * that reached it cites and the stretches capture missed. A correction or evidence: an entry of the document's record.
 * @param {any} S @param {any} D @param {any} t @param {any} c
 */
export function claimStep(S, D, t, c) {
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  const note = S.form[`note:${t.id}`] ?? '';
  const runOf = (/** @type {string} */ as) => D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === as).id;
  if (c.record) {
    const text = S.form[`claim:${t.id}`] ?? '';
    if (!text.trim()) return S;
    const key = `claim:${t.id}:${S.now}`;
    const request = { text, references: refsIn(text), ...(t.run ? { run: t.run } : {}), at: iso7(S.now) };
    const N = withTab(S, t.id, (x) => ({ ...x, recorded: { text, at: S.now, key }, entries: [...x.entries, { kind: 'claim', at: S.now, text, key }] }));
    return { ...N, send: [...N.send, { key, as: 'keep-claim', id: runOf('keep-claim'), request }] };
  }
  if (c.finding) {
    const F = findingsOf(S, D, t);
    const p = F.props[c.finding.prop];
    const finding = c.finding.value ?? p?.auto?.finding;
    if (!p || !finding) return S;
    // A finding cites the rows that show it: each line that reached the same finding, its cited rows (or every row it read), and the
    // stretches capture didn't cover.
    const lines = (p.lines ?? []).filter((/** @type {any} */ l) => l.finding === finding);
    const cites = (lines.length ? lines : p.lines ?? []).flatMap((/** @type {any} */ l) => (l.cite?.length ? l.cite : l.rows ?? []).map((/** @type {any} */ row) => ({ line: l.id, source: l.sources?.[0]?.table ?? null, row })));
    const gaps = lines.flatMap((/** @type {any} */ l) => (l.coverage?.gaps ?? []).map((/** @type {any} */ g) => ({ line: l.id, ...g })));
    const n = t.entries.filter((/** @type {any} */ e) => e.kind === 'finding').length + 1;
    const key = `finding:${t.id}:${n}`;
    const claimId = t.claim ?? S.ran?.[t.recorded?.key]?.runId ?? null;
    const entry = { kind: 'finding', at: S.now, prop: p.i, subject: p.subject, finding, by: c.finding.by ?? 'engineer', note, cites, gaps, key: claimId && p.subject ? key : null };
    const N = withTab(S, t.id, (x) => ({ ...x, entries: [...x.entries, entry] }));
    if (!entry.key) return N;
    const request = { claimId, run: p.subject, proposition: p.text, finding, why: note, evidence: cites, missing: gaps.length ? gapsText(gaps) : null, by: entry.by };
    return { ...N, send: [...N.send, { key, as: 'keep-finding', id: runOf('keep-finding'), request }] };
  }
  if (c.entry) return withTab(S, t.id, (x) => ({ ...x, entries: [...x.entries, { kind: c.entry, at: S.now, text: note }] }));
  return S;
}
