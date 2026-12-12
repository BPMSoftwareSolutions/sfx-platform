// @ts-check
/**
 * The investigation, kept: saved in versions and packaged as evidence, each kept through its command on the person's word, and opened again
 * in a fresh workspace, where a package is read back by its digest and checked there.
 *
 *   saveStep(S, D)            Save (Ctrl+S): the tabs, layout, selections, cohorts and notes as a new version, kept through keep-run-investigation
 *   packageStep(S, D)         Package evidence: each cited run's rows read where no document has read them, then packedStep
 *   packingReadsOf(S, D)      while a package is being made, the reads of each cited run's rows not answered yet
 *   packedStep(S, D)          once they have all answered, what the page read, kept whole under its digest through keep-evidence-package
 *   reopenStep(S, D, what)    a fresh workspace on a saved version, with a package in front where one is opened
 *   packageRead(D, digest)    read-evidence-package for a package by its digest
 *   packageReadsOf(S, D, t)   an opened package's reads: the package, and once its rows are checked, each read they came from, read again
 *   packageTabStep(S, D, t, c) an opened package's commands: its digest checked, its rows checked, a query run again
 *   keptOf(S, key)            what a keep answered: kept as its run, being kept, or not kept with its code
 *
 * Adopted from the run analysis design's js/app.js (saveInvestigation, packageOf, packageStep, reopen) as the platform's own. Its departures:
 *   - The design packs every row its world holds for each run its documents cite, and the queries its own engine ran. The platform packs
 *     what the page read: each cited run's rows as the runs, requests and attempts grains answered them, each with the read it came from;
 *     each finding's cited rows as its lines read them; and each query SQL Studio executed with what execute-estate-sql answered.
 *   - The design keeps a version and a package in the page. The platform keeps them through keep-run-investigation and keep-evidence-package
 *     (N-10), admitted on the person's word, and the tree says of each whether it is kept, being kept, or not, with its code.
 *   - A package opened again is read back by its digest (read-evidence-package), never taken from the page that made it: its digest is
 *     checked over the bytes the read answered, and its rows against what their reads answer now. A row a line of inquiry read is not read
 *     again, because no read serves it by its key, and the document says so.
 *   - The fresh workspace opens on the version this page saved, as the design's does; reading a version by its link
 *     (read-run-investigation) is not drawn yet.
 */
import { iso7 } from './time.js';
import { catalogueRead } from './runs.js';
import { answerOf, runReadsOf, initial, openTab, inventoryRead } from './app.js';
import { sha256 } from '../../api-catalogue/js/sha256.js';

/** Replace a tab by its id. @param {any} S @param {string} id @param {(t: any) => any} f */
const withTab = (S, id, f) => ({ ...S, tabs: S.tabs.map((/** @type {any} */ x) => (x.id === id ? f(x) : x)) });
/** The command of commands.json's catalogue a keep is admitted as. @param {any} D @param {string} as */
const runOf = (D, as) => D.commands.catalogue.runs.find((/** @type {any} */ r) => r.as === as).id;

/** The runs the open documents cite: each Run document's, each comparison's, and the run a claim was opened beside. @param {any} S */
const citedRuns = (S) => [...new Set(S.tabs.flatMap((/** @type {any} */ x) => (x.kind === 'run' ? [x.run] : x.kind === 'compare' ? x.runs : x.kind === 'claim' && x.run ? [x.run] : [])))];
/** A row's key: a grain row's own key, else its first column, as the design keys a row whose table declares none. @param {any} row */
const keyOf = (row) => {
  if (row && typeof row === 'object' && 'key' in row) return { key: row.key };
  const k = Object.keys(row ?? {})[0];
  return k ? { [k]: row[k] } : {};
};

/** What a keep answered: kept as its run, being kept, or not kept with its code. @param {any} S @param {string | null | undefined} key */
export function keptOf(S, key) {
  const x = key ? S.ran?.[key] : null;
  if (!x) return { state: 'keeping' };
  if (x.code) return { state: 'refused', code: x.code };
  return { state: 'kept', run: x.runId ?? null, output: x.output ?? null };
}

/** What a tab saves: what it shows, never its answers. @param {any} S @param {any} x */
function tabDocOf(S, x) {
  if (x.kind === 'sql') return { kind: 'sql', text: S.form[`sql:${x.id}`] ?? x.text ?? '' };
  const { id, ...rest } = x;
  return rest;
}

/**
 * Save (Ctrl+S): the investigation as a new version, its name as typed, kept through keep-run-investigation on the person's word.
 * @param {any} S @param {any} D
 */
export function saveStep(S, D) {
  const name = S.form.invName || S.inv.name || D.surface.inv.untitled;
  const doc = { name, savedAt: iso7(S.now), zone: S.zone, layout: S.layout, active: S.tabs.findIndex((/** @type {any} */ x) => x.id === S.active), sel: S.sel, tabs: S.tabs.map((/** @type {any} */ x) => tabDocOf(S, x)), cohorts: S.inv.cohorts.map((/** @type {any} */ k) => ({ name: k.name, q: k.q, members: k.keys.length })), notes: S.inv.notes };
  const n = S.inv.versions.length + 1, key = `investigation:${n}`;
  const v = { n, at: S.now, digest: sha256(JSON.stringify(doc)), doc, key };
  const N = { ...S, inv: { ...S.inv, name, versions: [...S.inv.versions, v] }, toast: { kind: 'saved', n, digest: `sha256:${v.digest}` } };
  return { ...N, send: [...N.send, { key, as: 'keep-investigation', id: runOf(D, 'keep-investigation'), request: { name, doc } }] };
}

/**
 * The package's body as the page read it: each cited run's rows with the read each came from, each finding's cited rows with what cites
 * them, the queries SQL Studio executed with what they returned, the findings and the stretches capture missed. @param {any} S @param {any} D @param {number} at when it was asked for
 */
function bodyOf(S, D, at) {
  /** @type {any[]} */
  const rows = [];
  for (const id of citedRuns(S)) {
    const R = runReadsOf(S, D, { run: id });
    for (const [table, r] of /** @type {[string, any][]} */ ([['runs', R.row], ['requests', R.request], ['attempts', R.attempts]])) {
      const a = answerOf(S, r.key);
      if (a.state !== 'ok') continue;
      for (const row of a.value?.rows ?? []) rows.push({ table, key: keyOf(row), row, read: { id: r.id, path: r.path } });
    }
  }
  const claims = S.tabs.filter((/** @type {any} */ x) => x.kind === 'claim');
  for (const x of claims) for (const e of x.entries.filter((/** @type {any} */ y) => y.kind === 'finding')) for (const ct of e.cites ?? []) if (ct.source) rows.push({ table: ct.source, key: keyOf(ct.row), row: ct.row, cites: { prop: e.prop, finding: e.finding, line: ct.line, subject: e.subject } });
  // SQL Studio's executions, each with what execute-estate-sql answered: none until SQL Studio runs here.
  const queries = S.tabs.filter((/** @type {any} */ x) => x.kind === 'sql').flatMap((/** @type {any} */ x) => (x.executed ?? []).filter((/** @type {any} */ q) => q.results));
  const inv = answerOf(S, inventoryRead(D).key);
  return {
    name: S.inv.name ?? D.surface.inv.untitled, made: iso7(at), database: inv.state === 'ok' ? inv.value?.database ?? null : null, rows, queries,
    findings: claims.flatMap((/** @type {any} */ x) => x.entries), gaps: claims.flatMap((/** @type {any} */ x) => x.entries.flatMap((/** @type {any} */ e) => e.gaps ?? [])),
  };
}

/** The reads of each cited run's rows. @param {any} S @param {any} D */
const rowReadsOf = (S, D) => citedRuns(S).flatMap((id) => { const R = runReadsOf(S, D, { run: id }); return [R.row, R.request, R.attempts]; });
/** While a package is being made, the reads of each cited run's rows that have not answered. @param {any} S @param {any} D */
export const packingReadsOf = (S, D) => (S.packing ? rowReadsOf(S, D).filter((r) => answerOf(S, r.key).state === 'reading') : []);

/**
 * Package evidence (the person's word): each cited run's rows are read first where no document has read them, and the package is packed
 * once they have answered (packedStep). @param {any} S @param {any} D
 */
export function packageStep(S, D) {
  if (S.packing) return S;
  return packedStep({ ...S, packing: { at: S.now } }, D);
}

/**
 * The package being made, packed once every read of its cited runs' rows has answered: the body as the page read it, its text and the digest of that text, kept whole through keep-evidence-package on the
 * person's word, and in the tree at once as being kept. @param {any} S @param {any} D
 */
export function packedStep(S, D) {
  if (!S.packing || packingReadsOf(S, D).length) return S;
  const at = S.packing.at;
  S = { ...S, packing: null };
  const body = bodyOf(S, D, at);
  const text = JSON.stringify(body);
  const n = S.inv.packages.length + 1, key = `package:${n}`;
  const digest = `sha256:${sha256(text)}`;
  const pkg = { n, at, rows: body.rows.length, queries: body.queries.length, bytes: new TextEncoder().encode(text).length, digest, key };
  const N = { ...S, inv: { ...S.inv, packages: [...S.inv.packages, pkg] }, toast: { kind: 'package', n, digest, rows: pkg.rows } };
  return { ...N, send: [...N.send, { key, as: 'keep-package', id: runOf(D, 'keep-package'), request: { digest, body: text } }] };
}

/**
 * A fresh workspace opened on a saved version or a package: the same tabs and selections as the version saved, nothing else carried over,
 * every read asked again. A package opens in front, read back by its digest. @param {any} S @param {any} D @param {{ version?: number, package?: number }} what
 */
export function reopenStep(S, D, what) {
  const v = what.version != null ? S.inv.versions[what.version - 1] : S.inv.versions[S.inv.versions.length - 1];
  const pkg = what.package != null ? S.inv.packages[what.package - 1] : S.inv.packages[S.inv.packages.length - 1];
  /** @type {any} */
  let F = initial(D, { tabs: [], zone: v?.doc.zone ?? S.zone }, S.now);
  F = { ...F, fresh: true, ran: S.ran, layout: v?.doc.layout ?? S.layout, inv: { ...F.inv, name: S.inv.name, versions: S.inv.versions, packages: S.inv.packages, cohorts: S.inv.cohorts, notes: S.inv.notes, opened: { version: v?.n ?? null, package: pkg?.n ?? null } } };
  for (const doc of v?.doc.tabs ?? []) {
    F = openTab(F, doc, D);
    const last = F.tabs[F.tabs.length - 1];
    if (doc.kind !== 'sql') F = withTab(F, last.id, (x) => ({ ...x, ...doc, id: x.id }));
  }
  if (pkg) F = openTab(F, { kind: 'package', package: pkg.n, digest: pkg.digest }, D);
  // Opened from a package, the package is in front; opened from a version, the tab that was.
  return { ...F, sel: v?.doc.sel ?? null, active: what.package != null && pkg ? F.tabs[F.tabs.length - 1].id : F.tabs[v?.doc.active ?? 0]?.id ?? F.active };
}

/** read-evidence-package for a package by its digest. @param {any} D @param {string} digest */
export function packageRead(D, digest) {
  const r = catalogueRead(D, 'package'), path = r.route.replace('{digest}', encodeURIComponent(digest));
  return { key: path, id: r.id, path };
}

/**
 * An opened package as the read answered it: its number, instant and digest, its body parsed from the text kept, and that text's digest.
 * @param {any} S @param {any} D @param {any} t
 */
export function openedOf(S, D, t) {
  const r = packageRead(D, t.digest);
  const a = answerOf(S, r.key);
  if (a.state !== 'ok') return { read: r, answer: a, body: null };
  const text = String(a.value.body);
  /** @type {any} */
  let body = null;
  try { body = JSON.parse(text); } catch { body = null; }
  return { read: r, answer: a, body, text, bytes: new TextEncoder().encode(text).length, n: a.value.n, at: a.value.at, digest: a.value.digest };
}

/** The reads each packed row came from, read again under a key of their own, so the check reads the database now. @param {any} t @param {any} body */
const againOf = (t, body) => [...new Map((body?.rows ?? []).filter((/** @type {any} */ x) => x.read?.path).map((/** @type {any} */ x) => [x.read.path, { key: `again:${t.again.at}:${x.read.path}`, id: x.read.id, path: x.read.path }])).values()];

/** An opened package's reads: the package by its digest, and once its rows are checked, each read they came from. @param {any} S @param {any} D @param {any} t */
export function packageReadsOf(S, D, t) {
  if (!t.digest) return [];
  const P = openedOf(S, D, t);
  return [P.read, ...(t.again && P.body ? againOf(t, P.body) : [])];
}

/**
 * Each packed row's state in the database now, as its read answers again: as packed, changed (with the columns), gone, still being read,
 * or not read again where no read serves it by its key. @param {any} S @param {any} t @param {any} body
 */
export function reproducedOf(S, t, body) {
  if (!t.again || !body) return null;
  const reads = new Map(againOf(t, body).map((r) => [r.path, answerOf(S, r.key)]));
  const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
  const states = body.rows.map((/** @type {any} */ r) => {
    if (!r.read?.path) return { state: 'unread', cols: [] };
    const a = reads.get(r.read.path);
    if (!a || a.state === 'reading') return { state: 'checking', cols: [] };
    if (a.state !== 'ok') return { state: 'refused', code: a.code ?? a.state, cols: [] };
    const held = (a.value?.rows ?? []).find((/** @type {any} */ x) => same(keyOf(x), r.key));
    if (!held) return { state: 'gone', cols: [] };
    const cols = Object.keys(r.row).filter((k) => !same(held[k], r.row[k]));
    return { state: cols.length ? 'changed' : 'same', cols, now: Object.fromEntries(cols.map((k) => [k, held[k]])) };
  });
  const count = (/** @type {string} */ k) => states.filter((/** @type {any} */ x) => x.state === k).length;
  return { states, same: count('same'), changed: count('changed'), gone: count('gone'), unread: count('unread'), checking: count('checking') + states.filter((/** @type {any} */ x) => x.state === 'refused').length };
}

/**
 * An opened package's commands: a row shown, its digest checked over the bytes the read answered, its rows checked against the database
 * (their reads asked again), and a packed query run again on the person's word through execute-estate-sql, the new observation kept beside
 * the packed one. @param {any} S @param {any} D @param {any} t @param {any} c
 */
export function packageTabStep(S, D, t, c) {
  if (c.set) return withTab(S, t.id, (x) => ({ ...x, ...c.set }));
  const P = openedOf(S, D, t);
  if (!P.body) return S;
  if (c.verify) {
    const digest = `sha256:${sha256(P.text ?? '')}`;
    return withTab(S, t.id, (x) => ({ ...x, verified: { at: S.now, digest, match: digest === P.digest && digest === t.digest } }));
  }
  if (c.reproduce) return withTab(S, t.id, (x) => ({ ...x, again: { at: S.now } }));
  if (c.rerun != null) {
    const q = P.body.queries?.[c.rerun];
    if (!q) return S;
    const key = `rerun:${t.id}:${c.rerun}:${S.now}`;
    const N = withTab(S, t.id, (x) => ({ ...x, reruns: { ...(x.reruns ?? {}), [c.rerun]: { key, at: S.now } } }));
    return { ...N, send: [...N.send, { key, as: 'execute', id: runOf(D, 'execute'), request: { database: q.database ?? P.body.database ?? 'identity', batches: q.batches ?? [q.text] } }] };
  }
  return S;
}
