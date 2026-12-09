// @ts-check
/**
 * The engineering the screens change besides the catalogue's commands, as one model: the SQL objects of the estate's database and of the
 * identity database (each changed whole, held to apply-estate-sql-change's refusals, run as a preflight that keeps nothing, then committed
 * and read back by its digest, and recorded), the infrastructure's configuration files (edited whole, planned, applied from the plan), the
 * credential references (a value stored once, never shown), and sfx-api's releases (an image built from a commit, proven, served as the next
 * revision, and the revision before served again). Every kind, word, rule and capability is data (kinds.json `areas`, checks.json `sql` and
 * `infra`); nothing here names an object, a file, a reference or a commit. A change made here is staged, held by its own gate, and applied on
 * its own: these are not published with a catalogue. Pure.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/engineering.js, at the revision the
 * adoption commit names) as the platform's own. Its D is what js/engineering-of.js projects from the published reads (data/commands.json),
 * each list empty where its read is not published. Its runs are the design's simulation only where no answer is given: the scene replays
 * use it, and the page never does. The page admits the command a step names (js/engineering-runs.js) on the person's word and folds the
 * run's answer in, as `ran`, through the same preflightOf and applyChange.
 */
import { sha256 } from './sha256.js';

/** @param {string} t @param {Record<string, any>} v */
const fill = (t, v) => String(t).replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, many) => (v[k] == null ? m : Number(v[k]) === 1 ? one : many)).replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : String(v[k])));

// ------------------------------------------------------------------ the state

/** What the screens start from: nothing changed, nothing staged. @param {any} D */
export const engineeringOf = (D) => ({ installed: {}, record: [], src: {}, files: {}, creds: {}, revisions: [], active: D.engineering.releases.serving ?? null, staged: [], receipts: {}, n: 0 });

/** The design's clock, for its simulation only: the day the data was read, a minute a change. @param {any} D @param {number} n */
export const clockOf = (D, n) => new Date(Date.parse(`${String(D.engineering.source?.at ?? '1970-01-01').slice(0, 10)}T09:00:00Z`) + n * 60000).toISOString().slice(0, 19) + 'Z';
/** A simulated run's ID, named by what it ran. @param {string} s */
export const runIdOf = (s) => { const h = sha256(s); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };

// ------------------------------------------------------------------ SQL objects

/** Each read of the databases' objects, by the list it answered: the page applies a read that lands to the D it drew with, and every read
 * applied is a new list, so nothing kept from before it answered stands in for it. @type {WeakMap<any, Map<string, any[]>>} */
const BASE = new WeakMap();
/** Every object of a database as read, each with its key. @param {any} D @param {string} db */
function baseOf(D, db) {
  const read = D.engineering.databases;
  let m = BASE.get(read);
  if (!m) { m = new Map(); BASE.set(read, m); }
  if (!m.has(db)) {
    const d = D.engineering.databases.find((/** @type {any} */ x) => x.id === db);
    m.set(db, (d?.objects ?? []).map((/** @type {any[]} */ o) => ({ key: `${db}:${o[0]}.${o[1]}`, db, sch: o[0], name: o[1], full: `${o[0]}.${o[1]}`, type: o[2], len: o[3], digest: o[4], modified: o[5], uses: o[6], usedBy: o[7], cols: o[8], file: o[9] })));
  }
  return /** @type {any[]} */ (m.get(db));
}

/** The record of SQL changes: as read, then this session's, each once (a change read again is not drawn twice). Each [id, at, kind, mode,
 *  disposition, evidence, note, [[object, type, before, after]]]. @param {any} S @param {any} D */
export const recordOf = (S, D) => { const read = new Set(D.engineering.record.map((/** @type {any[]} */ c) => c[0])); return [...D.engineering.record, ...S.X.record.filter((/** @type {any[]} */ c) => !read.has(c[0]))]; };

/** The last record entry that names an object: its change, and the object's digests in it. @param {any} S @param {any} D @param {string} full */
export function lastOf(S, D, full) {
  const R = recordOf(S, D);
  for (let i = R.length - 1; i >= 0; i -= 1) { const o = R[i][7].find((/** @type {any[]} */ x) => x[0] === full); if (o) return { change: R[i], before: o[2], after: o[3] }; }
  return null;
}

/** The changes the record holds for an object, newest first. @param {any} S @param {any} D @param {string} full */
export const historyOf = (S, D, full) => recordOf(S, D).filter((c) => c[7].some((/** @type {any[]} */ x) => x[0] === full)).reverse();

/** One object as it stands now: as read, changed by what was applied here, with its last record entry, whether it drifted, and its staged change. @param {any} S @param {any} D @param {any} o */
function standOf(S, D, o) {
  const now = S.X.installed[o.key];
  const x = now ? { ...o, ...now } : o;
  const last = o.db === 'estate' ? lastOf(S, D, o.full) : null;
  const drift = !!(last?.after && x.digest && !x.digest.startsWith(last.after));
  const staged = S.X.staged.find((/** @type {any} */ c) => c.key === o.key) ?? null;
  return { ...x, last, drift, staged, state: now?.retired ? 'retired' : now?.created ? 'created' : now ? 'revised' : null };
}

/** Every object of a database as it stands now, the ones created here last. @param {any} S @param {any} D @param {string} db */
export function objectsOf(S, D, db) {
  const base = baseOf(D, db);
  const made = Object.entries(S.X.installed).filter(([k, v]) => v.created && k.startsWith(`${db}:`) && !base.some((o) => o.key === k)).map(([, v]) => v);
  return [...base, ...made].map((o) => standOf(S, D, o));
}

/** One object as it stands now, or null. @param {any} S @param {any} D @param {string | null} key */
export function objectOf(S, D, key) {
  if (!key) return null;
  const db = key.slice(0, key.indexOf(':'));
  const o = baseOf(D, db).find((x) => x.key === key) ?? (S.X.installed[key]?.created ? S.X.installed[key] : null);
  return o ? standOf(S, D, o) : null;
}

/** An object's whole source, where the screens hold it: applied here, read when opened, or kept with the design. @param {any} S @param {any} D @param {string} key @returns {string | null} */
export const sourceOf = (S, D, key) => S.X.installed[key]?.source ?? S.X.src[key]?.source ?? D.sources[key]?.source ?? null;
/** What an object uses and is used by, by name, where its source was read. @param {any} S @param {any} D @param {string} key */
export const linksOf = (S, D, key) => S.X.src[key] ?? D.sources[key] ?? null;

/** The schemas of a database, the most objects first. @param {any} S @param {any} D @param {string} db */
export function schemasOf(S, D, db) {
  /** @type {Map<string, number>} */
  const n = new Map();
  for (const o of objectsOf(S, D, db)) n.set(o.sch, (n.get(o.sch) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([sch, count]) => ({ sch, count }));
}

/** The capabilities whose steps run an object, from their bindings. @param {any} D @param {string} full @returns {[string, string][]} */
export const runByOf = (D, full) => D.runBy[full] ?? [];

/** Text with its comments and string literals left out, so a token is looked for only in statements. @param {string} s */
export function statementsOf(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ').replace(/N?'(?:[^']|'')*'/g, "''");
}

/**
 * What a SQL change would meet before its preflight: apply-estate-sql-change's refusals (each with its code) and what the screens find
 * first. Each finding: its id, the code it refuses with (or null), its severity, and what it names.
 * @param {any} D @param {{ text: string, full: string, type: string, verb: string, db: string }} c @param {any} S
 * @returns {{ id: string, code: string | null, sev: string, what: string[] }[]}
 */
export function sqlFindingsOf(S, D, c) {
  const Q = D.checks.sql, T = D.kinds.areas.objectTypes;
  /** @type {{ id: string, code: string | null, sev: string, what: string[] }[]} */
  const out = [];
  const text = String(c.text ?? '');
  if (!text.trim()) return [{ id: 'empty', code: null, sev: 'warn', what: [] }];
  if (text.length > Q.bound) out.push({ id: 'large', code: Q.codes.large, sev: 'danger', what: [`${text.length.toLocaleString('en-US')} > ${Q.bound.toLocaleString('en-US')}`] });
  const st = statementsOf(text);
  for (const t of Q.tokens) { const m = new RegExp(t.pattern, 'i').exec(st); if (m) out.push({ id: `token:${t.id}`, code: Q.codes.token, sev: 'danger', what: [t.word, m[0]] }); }
  if (new RegExp(Q.batch, 'im').test(st)) out.push({ id: 'batches', code: null, sev: 'danger', what: [] });
  if (c.verb === 'revise' || c.verb === 'create' || c.verb === 'rollback') {
    const m = new RegExp(Q.statement, 'i').exec(st);
    const kind = m ? m[1].toUpperCase().replace(/^PROC$/, 'PROCEDURE') : null;
    if (!m || `${m[2]}.${m[3]}`.toLowerCase() !== c.full.toLowerCase() || kind !== T[c.type]?.create) out.push({ id: 'names-another', code: null, sev: 'danger', what: [m ? `${kind} ${m[2]}.${m[3]}` : '—', `${T[c.type]?.create ?? c.type} ${c.full}`] });
  }
  if (c.verb === 'create') {
    const [sch, name] = c.full.split('.');
    if (!new RegExp(Q.name).test(name ?? '')) out.push({ id: 'name-bad', code: null, sev: 'warn', what: [name ?? ''] });
    else if (objectsOf(S, D, c.db).some((o) => o.full.toLowerCase() === c.full.toLowerCase() && o.state !== 'retired')) out.push({ id: 'name-taken', code: null, sev: 'danger', what: [c.full] });
    if (!schemasOf(S, D, c.db).some((s) => s.sch === sch)) out.push({ id: 'schema-none', code: null, sev: 'danger', what: [sch] });
  }
  return out;
}

/** The objects a source names in the database's schemas, each with whether the database holds it. @param {any} S @param {any} D @param {string} db @param {string} text @param {string} self */
export function usesOf(S, D, db, text, self) {
  const schemas = schemasOf(S, D, db).map((s) => s.sch);
  if (!schemas.length) return [];
  const re = new RegExp(fill(D.checks.sql.uses, { schemas: `\\[?(${schemas.join('|')})\\]?` }), 'g');
  const held = new Set(objectsOf(S, D, db).filter((o) => o.state !== 'retired').map((o) => o.full.toLowerCase()));
  const names = new Set();
  for (const m of statementsOf(text).matchAll(re)) names.add(`${m[1]}.${m[2]}`);
  names.delete(self);
  return [...names].sort().map((n) => ({ name: n, held: held.has(n.toLowerCase()) }));
}

/** What changed between two texts, line by line: the lines kept before and after, those taken out and those put in. @param {string} a @param {string} b */
export function diffOf(a, b) {
  const x = String(a ?? '').split('\n'), y = String(b ?? '').split('\n');
  let h = 0;
  while (h < x.length && h < y.length && x[h] === y[h]) h += 1;
  let t = 0;
  while (t < x.length - h && t < y.length - h && x[x.length - 1 - t] === y[y.length - 1 - t]) t += 1;
  return { at: h + 1, before: x.slice(Math.max(0, h - 2), h), out: x.slice(h, x.length - t), in: y.slice(h, y.length - t), after: y.slice(y.length - t, Math.min(y.length, y.length - t + 2)), same: x.length === y.length && h === x.length };
}

/** The statement a change runs, for what it does to an object. @param {any} D @param {any} c */
export function statementOf(D, c) {
  const T = D.kinds.areas.objectTypes;
  if (c.verb === 'drop') return `DROP ${T[c.type].create} ${c.full};\n`;
  if (c.verb === 'add-column') return `ALTER TABLE ${c.full} ADD ${c.column.name} ${c.column.type} ${c.column.nullable ? 'NULL' : 'NOT NULL'};\n`;
  return c.text;
}

// ------------------------------------------------------------------ infrastructure files

/** Every configuration file as it stands now. @param {any} S @param {any} D */
export const filesOf = (S, D) => D.infra.files.map((/** @type {any} */ f) => ({ ...f, ...(S.X.files[f.path] ?? {}), staged: S.X.staged.find((/** @type {any} */ c) => c.key === f.path) ?? null, changed: !!S.X.files[f.path] }));
/** One file as it stands now. @param {any} S @param {any} D @param {string | null} p */
export const fileOf = (S, D, p) => filesOf(S, D).find((/** @type {any} */ f) => f.path === p) ?? null;

/** A file's blocks, each with its kind, address, text and attributes, by checks.json `infra`. @param {any} D @param {string} text */
export function blocksOf(D, text) {
  const lines = String(text).split('\n'), re = new RegExp(D.checks.infra.block), at = new RegExp(D.checks.infra.attribute);
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = re.exec(lines[i]);
    if (!m) continue;
    let depth = 0, j = i;
    for (; j < lines.length; j += 1) { depth += (lines[j].match(/\{/g) ?? []).length - (lines[j].match(/\}/g) ?? []).length; if (depth <= 0 && j > i) break; if (depth <= 0 && /\}/.test(lines[j])) break; }
    const body = lines.slice(i, j + 1);
    /** @type {[string, string][]} */
    const attrs = [];
    let d = 0;
    for (const l of body.slice(1)) { if (d === 0) { const a = at.exec(l); if (a) attrs.push([a[1], a[2].trim()]); } d += (l.match(/\{/g) ?? []).length - (l.match(/\}/g) ?? []).length; }
    // Nested settings are attributes too, by their path, so a plan names the one that changed.
    const nested = [];
    const stack = [];
    for (const l of body.slice(1, -1)) {
      const open = /^\s*([a-z_][a-z0-9_]*)\s*\{\s*$/.exec(l);
      if (open) { stack.push(open[1]); continue; }
      if (/^\s*\}\s*$/.test(l)) { stack.pop(); continue; }
      const a = at.exec(l);
      if (a && stack.length) nested.push(/** @type {[string, string]} */ ([`${stack.join('.')}.${a[1]}`, a[2].trim()]));
    }
    out.push({ kind: m[1], type: m[2], name: m[3] ?? null, addr: m[1] === 'resource' ? `${m[2]}.${m[3]}` : m[3] ? `${m[1]}.${m[2]}.${m[3]}` : `${m[1]}.${m[2]}`, line: i + 1, text: body.join('\n'), attrs: [...attrs, ...nested] });
    i = j;
  }
  return out;
}

/** What a file's text is held to before it is planned. @param {any} D @param {string} text @returns {{ id: string, code: null, sev: string, what: string[] }[]} */
export function fileFindingsOf(D, text) {
  const out = [];
  const t = String(text).replace(/#[^\n]*/g, '').replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const open = (t.match(/\{/g) ?? []).length, close = (t.match(/\}/g) ?? []).length;
  if (open !== close) out.push({ id: 'braces', code: null, sev: 'danger', what: [`{ ${open}`, `} ${close}`] });
  const seen = new Set();
  for (const b of blocksOf(D, text)) { if (seen.has(b.addr)) out.push({ id: 'twice', code: null, sev: 'danger', what: [b.addr] }); seen.add(b.addr); }
  return out;
}

/** The plan of a file's change: every block it would create, change or destroy, with each setting that changes. @param {any} D @param {string} was @param {string} now */
export function planOf(D, was, now) {
  const a = new Map(blocksOf(D, was).map((b) => [b.addr, b])), b = new Map(blocksOf(D, now).map((x) => [x.addr, x]));
  const rows = [];
  for (const [addr, x] of b) {
    const y = a.get(addr);
    if (!y) rows.push({ op: 'create', addr, kind: x.kind, settings: x.attrs.map(([k, v]) => [k, null, v]) });
    else if (y.text !== x.text) {
      const before = new Map(y.attrs), after = new Map(x.attrs);
      const keys = [...new Set([...before.keys(), ...after.keys()])].filter((k) => before.get(k) !== after.get(k));
      rows.push({ op: 'update', addr, kind: x.kind, settings: keys.map((k) => [k, before.get(k) ?? null, after.get(k) ?? null]) });
    }
  }
  for (const [addr, y] of a) if (!b.has(addr)) rows.push({ op: 'destroy', addr, kind: y.kind, settings: [] });
  return rows;
}

// ------------------------------------------------------------------ credentials and releases

/** Every credential reference as it stands now: as list-credential-references read it (its version, when and by whom it was stored, never
 *  its value), and stored, where a value was stored here. @param {any} S @param {any} D */
export const credsOf = (S, D) => D.engineering.credentials.map((/** @type {any} */ c) => ({ ...c, stored: S.X.creds[c.reference] ?? null }));
/** One reference. @param {any} S @param {any} D @param {string | null} r */
export const credOf = (S, D, r) => credsOf(S, D).find((/** @type {any} */ c) => c.reference === r) ?? null;

/** Every revision the cluster has served, as read-api-revisions read them, then each released here. @param {any} S @param {any} D */
export function revisionsOf(S, D) {
  const read = D.engineering.releases.revisions.map((/** @type {any} */ r) => ({ ...r, mine: false }));
  const here = S.X.revisions.filter((/** @type {any} */ r) => !read.some((/** @type {any} */ x) => x.n === r.n));
  return [...read, ...here].map((r) => ({ ...r, active: r.n === S.X.active }));
}
/** The commits since the image the cluster serves, each with the revision it was released as here. @param {any} S @param {any} D */
export const commitsOf = (S, D) => D.engineering.releases.since.map((/** @type {any[]} */ c) => ({ hash: c[0], at: c[1], subject: c[2], released: S.X.revisions.find((/** @type {any} */ r) => r.built === c[0])?.n ?? null }));

// ------------------------------------------------------------------ changes: staged, preflighted, applied

/** The gate a change must pass before it is applied: its findings (refusals with codes), and for SQL whether its preflight is of this text. @param {any} S @param {any} D @param {any} c */
export function gateOf(S, D, c) {
  if (c.area === 'infrastructure') return { findings: fileFindingsOf(D, c.text), held: !!c.pre && c.pre.digest === c.digest };
  if (c.area === 'releases' || c.verb === 'record') return { findings: [], held: true };
  if (c.area === 'gcp') return { findings: [], held: !!c.pre && c.pre.digest === c.digest && c.pre.ok };
  return { findings: sqlFindingsOf(S, D, c), held: !!c.pre && c.pre.digest === c.digest };
}

/**
 * A change's preflight: what it would do, run and rolled back, nothing kept. SQL: the statement it would run, the lines it changes, what it
 * names and whether the database holds each, and for a retirement what still refers to the object. A file: its plan, kept by its digest.
 * Given `ran` (the run's ID, how long it took, and its answer, PREFLIGHTED or PLANNED), each is the answer's; else the design's simulation.
 * The lines it changes are always drawn here, from the source as read and the change.
 * @param {any} S @param {any} D @param {any} c @param {{ run: string, ms: number, answer: any } | null} [ran]
 */
export function preflightOf(S, D, c, ran = null) {
  const run = ran?.run ?? runIdOf(`preflight|${c.key}|${c.digest}`);
  const ms = ran?.ms ?? 180 + (c.text?.length ?? 0) % 700;
  const a = ran?.answer;
  if (c.area === 'infrastructure') {
    const f = fileOf(S, D, c.key);
    const plan = a ? a.changes.map((/** @type {any} */ x) => ({ op: x.op, addr: x.address, kind: 'resource', settings: x.settings.map((/** @type {any} */ s) => [s.name, s.before, s.after]) })) : planOf(D, f?.text ?? '', c.text);
    return { digest: c.digest, run, ms, ok: true, plan, planDigest: a ? a.planDigest : sha256(JSON.stringify(plan)), uses: [], would: null, lines: diffOf(f?.text ?? '', c.text) };
  }
  const o = objectOf(S, D, c.key);
  const was = c.verb === 'create' ? '' : sourceOf(S, D, c.key) ?? '';
  const text = statementOf(D, c);
  const T = D.kinds.areas.objectTypes;
  const uses = a ? a.uses : c.verb === 'drop' || c.verb === 'add-column' ? [] : usesOf(S, D, c.db, text, c.full);
  const would = a ? a.would ?? '' : c.verb === 'drop' ? `DROP ${T[c.type].create}` : c.verb === 'add-column' ? 'ALTER TABLE' : c.verb === 'create' ? `CREATE ${T[c.type].create}` : `ALTER ${T[c.type].create}`;
  const still = a ? (a.still ? { usedBy: a.still.usedBy, runBy: a.still.runBy.map((/** @type {any} */ s) => [s.capability, s.operation]) } : null)
    : c.verb === 'drop' ? { usedBy: o?.usedBy ?? 0, runBy: runByOf(D, c.full) } : null;
  return { digest: c.digest, run, ms, ok: !still || (!still.usedBy && !still.runBy.length), would, uses, still, lines: c.verb === 'drop' || c.verb === 'add-column' ? null : diffOf(was, text) };
}

/** A change from what an editor holds. @param {any} S @param {any} D @param {any} v area, verb, key, and its text, column or commit */
export function changeOf(S, D, v) {
  const id = `x${S.X.n + 1}`;
  if (v.area === 'infrastructure') {
    const f = fileOf(S, D, v.key);
    return { id, area: v.area, verb: 'plan', key: v.key, full: v.key, base: f?.digest ?? null, text: v.text, digest: sha256(v.text), was: f?.text ?? '', pre: null };
  }
  if (v.area === 'releases') return { id, area: v.area, verb: v.verb, key: v.key, full: v.key, base: null, text: '', digest: sha256(`${v.verb}|${v.key}`), was: null, pre: null, commit: v.commit ?? null, to: v.to ?? null };
  const o = v.verb === 'create' ? null : objectOf(S, D, v.key);
  const full = v.verb === 'create' ? v.full : o.full;
  const db = v.verb === 'create' ? v.db : o.db;
  const type = v.verb === 'create' ? v.type : o.type;
  const c = { id, area: v.area, verb: v.verb, key: v.verb === 'create' ? `${db}:${full}` : v.key, full, db, type, base: o?.digest ?? null, text: v.text ?? '', column: v.column ?? null, was: o ? sourceOf(S, D, v.key) : null, pre: null };
  return { ...c, digest: sha256(statementOf(D, c)) };
}

/** Stage a change; one staged change an object, the newer replacing the older. @param {any} S @param {any} c */
export function stageChange(S, c) {
  return { ...S, X: { ...S.X, n: S.X.n + 1, staged: [...S.X.staged.filter((/** @type {any} */ x) => x.key !== c.key), c] } };
}

/**
 * Apply a staged change through its capability: refused, with its code, when its preflight is not of this change or its base moved; else
 * committed, read back by its digest, recorded, and answered with a receipt. Returns the next state and the receipt. Given `ran` (the run's
 * ID, when it ended, and its answer: COMMITTED, RECORDED, APPLIED or SERVED; or ok false with the code it refused with), each is the answer's
 * and the gate is the command's; else the design's simulation.
 * @param {any} S @param {any} D @param {string} id @param {{ ok: boolean, run: string, at: string, code?: string | null, answer?: any } | null} [ran]
 */
export function applyChange(S, D, id, ran = null) {
  const c = S.X.staged.find((/** @type {any} */ x) => x.id === id);
  if (!c) return { S, receipt: null };
  const Q = D.checks.sql, at = ran?.at ?? clockOf(D, S.X.n + 1), run = ran?.run ?? runIdOf(`apply|${c.key}|${c.digest}`), a = ran?.answer ?? null;
  const refuse = (/** @type {string} */ code) => ({ S: { ...S, X: { ...S.X, n: S.X.n + 1, receipts: { ...S.X.receipts, [c.key]: { ok: false, code, run, at, verb: c.verb } } } }, receipt: { ok: false, code, run, at, verb: c.verb } });
  if (ran && !ran.ok) return refuse(String(ran.code ?? ''));
  const X = { ...S.X, n: S.X.n + 1, staged: S.X.staged.filter((/** @type {any} */ x) => x.id !== id) };
  if (c.area === 'sql' || c.area === 'identity') {
    const o = objectOf(S, D, c.key);
    // Executed from SQL, a change runs as written: what today's capability refuses is a need on its message, never a refusal here.
    if (c.verb !== 'record' && !ran && !c.exec) {
      if (gateOf(S, D, c).findings.some((f) => f.code)) return refuse(Q.codes.token);
      if (!c.pre || c.pre.digest !== c.digest) return refuse(Q.codes.preflight);
      if (c.verb !== 'create' && (o?.digest ?? null) !== c.base) return refuse(Q.codes.base);
    }
    const text = statementOf(D, c);
    const installed = a ? a.after ?? null : sha256(text);
    const now = c.verb === 'drop' ? { retired: true }
      : c.verb === 'add-column' ? { cols: (o?.cols ?? 0) + 1, modified: at, ...(a?.after ? { digest: a.after } : {}) }
      : c.verb === 'record' ? {}
      : { digest: installed, len: text.length, source: text, modified: at };
    const made = c.verb === 'create' ? { key: c.key, db: c.db, sch: c.full.split('.')[0], name: c.full.split('.')[1], full: c.full, type: c.type, len: text.length, digest: installed, modified: at, uses: (c.pre?.uses ?? []).filter((/** @type {any} */ u) => u.held).length, usedBy: 0, cols: c.type === 'U' ? (c.cols ?? 2) : null, file: null, source: text, created: true } : null;
    X.installed = { ...X.installed, [c.key]: made ?? { ...(S.X.installed[c.key] ?? {}), ...now } };
    const after = c.verb === 'drop' ? null : c.verb === 'record' ? (a ? a.digest : o?.digest ?? null) : c.verb === 'add-column' ? (a ? a.after : o?.digest ?? null) : installed;
    const T = D.kinds.areas.objectTypes[c.type]?.create ?? c.type;
    // The record's entry: the change the run recorded, by its ID and with its digests whole; the design's own keeps the record's sixteen.
    const before = c.verb === 'record' ? lastOf(S, D, c.full)?.after ?? null : a ? a.before ?? null : (c.base ?? '').slice(0, 16) || null;
    if (c.db === 'estate') X.record = [...X.record, [a?.changeId ?? runIdOf(`change|${c.key}|${c.digest}|${at}`), at, c.verb === 'record' ? 'owner-sql' : 'engineering-change', 'commit', 'COMMITTED', c.verb === 'record' ? 'owner' : 'run', fill(D.surface.engineering.recordNote[c.verb] ?? D.surface.engineering.recordNote.revise, { run, full: c.full }), [[c.full, T, before, after ? (a ? after : after.slice(0, 16)) : null]]]];
    const receipt = { ok: true, run, at, verb: c.verb, read: after, before: c.base, was: c.verb === 'record' ? null : c.was ?? null, text: c.verb === 'record' ? null : text };
    X.receipts = { ...X.receipts, [c.key]: receipt };
    return { S: { ...S, X }, receipt };
  }
  if (c.area === 'infrastructure') {
    if (!ran && (!c.pre || c.pre.digest !== c.digest)) return refuse(D.surface.engineering.codes.plan);
    X.files = { ...X.files, [c.key]: { text: c.text, digest: a?.digest ?? c.digest } };
    const receipt = { ok: true, run, at, verb: c.verb, read: a?.digest ?? c.digest, before: c.base, plan: c.pre?.plan ?? [], was: c.was, text: c.text };
    X.receipts = { ...X.receipts, [c.key]: receipt };
    return { S: { ...S, X }, receipt };
  }
  if (c.area === 'releases') {
    if (c.verb === 'release') {
      // The commit it was built from: when and what, as the commits read say.
      const commit = commitsOf(S, D).find((/** @type {any} */ x) => x.hash === (a ? a.built : c.commit));
      const rev = a
        ? { n: a.revision, image: a.image, built: a.built, at: commit?.at ?? at, subject: commit?.subject ?? '', files: a.files, mine: true, accepted: a.acceptance, from: a.from }
        : { n: Math.max(0, ...revisionsOf(S, D).map((r) => r.n)) + 1, image: `sha256:${sha256(`sfx-api@${c.commit}`)}`, built: c.commit, at, subject: commit?.subject ?? '', files: `sha256:${sha256(`files@${c.commit}`)}`, mine: true, accepted: runIdOf(`accept|${c.commit}`), from: S.X.active };
      X.revisions = [...X.revisions.filter((/** @type {any} */ r) => r.n !== rev.n), rev];
      X.active = rev.n;
      const receipt = { ok: true, run, at, verb: c.verb, read: rev.image, rev: rev.n, from: rev.from };
      X.receipts = { ...X.receipts, [c.key]: receipt };
      return { S: { ...S, X }, receipt };
    }
    X.active = a ? a.revision : c.to;
    const receipt = { ok: true, run, at, verb: c.verb, rev: X.active, from: a ? a.from : S.X.active };
    X.receipts = { ...X.receipts, [c.key]: receipt };
    return { S: { ...S, X }, receipt };
  }
  return { S, receipt: null };
}

/**
 * Store a credential's value: the value is sent once and kept nowhere here; the receipt names the reference and its version. Given `ran`
 * (the run's ID and its receipt, STORED), its version and when are the receipt's; else the design's simulation, the version after the one read.
 * @param {any} S @param {any} D @param {string} ref @param {{ run: string, answer: any } | null} [ran]
 */
export function storeCredential(S, D, ref, ran = null) {
  const was = S.X.creds[ref]?.version ?? credOf(S, D, ref)?.version ?? 0;
  const at = ran?.answer?.storedAt ?? clockOf(D, S.X.n + 1);
  const version = ran?.answer?.version ?? was + 1;
  const stored = { version, at, run: ran?.run ?? runIdOf(`store|${ref}|${version}`) };
  return { ...S, X: { ...S.X, n: S.X.n + 1, creds: { ...S.X.creds, [ref]: stored } } };
}
