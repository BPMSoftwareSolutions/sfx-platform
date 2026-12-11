// @ts-check
/**
 * Submit, as the estate's governed change takes it: submit-ontology-change-set, a host capability sfx-api publishes, admitted through POST
 * /sfx/v1/runs on the person's word alone. It is governed: the host admits it only for a principal it authorizes (any other is refused 422
 * GOVERNED_CHANGE_NOT_AUTHORIZED before anything runs). Its request is { changeSet }, at its input's root as a host capability reads it (an
 * envelope is refused ONTOLOGY_CHANGE_SET_INVALID), carrying one change set (contracts/change-set.schema.json); its answer is
 * ontology-change-set-submission.v1 (contracts/submission.schema.json): SUBMITTED, each change applied by the estate's writer for its field,
 * with its receipt; HELD, with every code that holds the set, and nothing applied; REFUSED, nothing applied; INCOMPLETE, each receipt as
 * answered.
 *
 * Which staged changes go: each whose part and field the change set names. A capability's words (intent, outcome, promise), its given (its
 * input fields), its when (its event), its then (its outcomes), and a provider's role. A change with no such field is sent by no published
 * operation: it stays kept in the tab, and the page names it. The estate decides the rest: today it writes a provider's role, and holds every
 * other field until it has a writer for it (ONTOLOGY_CHANGE_UNWRITABLE). Environment-neutral and pure.
 *
 *   SUBMIT                       the capability
 *   submitAdmission(changeSet)   the admission POST /sfx/v1/runs takes for it
 *   fieldOf(change)              → { field, subject, kind } | null: where the change set names the staged change
 *   changeSetOf(changes, o)      → { changeSet | null, sent: change IDs in the order sent, kept: change IDs no field names }
 *   answerOf(output, sent, code) → what the estate answered, each change read back to the staged change it was sent as
 *   settled(E, done, D)          → the estate with what the estate committed settled: those parts as read again, the rest still staged
 */
import { itemOf } from './model.js';
import { RUNS, hostAdmissionOf } from './runs.js';
import { fill } from '../../sej/js/model.js';

export const SUBMIT = Object.freeze({ capability: 'submit-ontology-change-set' });

/** @param {any} changeSet */
export const submitAdmission = (changeSet) => hostAdmissionOf(SUBMIT.capability, RUNS.namespace, { changeSet });

/** The level each field of the change set changes, where the change set clears no finding of its own to take it from. */
const LEVEL = Object.freeze({ intent: 'affordance', outcome: 'affordance', promise: 'affordance', given: 'scenario', when: 'scenario', then: 'scenario', role: 'physical' });
const WORDS = /^words\.(intent|outcome|promise)$/;

/** Where the change set names a staged change: its field, and the declaration it changes. @param {any} ch */
export function fieldOf(ch) {
  if (ch.kind === 'capability' && ch.verb === 'set' && WORDS.test(String(ch.field))) return { field: String(ch.field).slice(6), subject: ch.cap, kind: 'capability' };
  if (ch.kind === 'provider' && ch.verb === 'set' && ch.field === 'role' && ch.key) return { field: 'role', subject: ch.key, kind: 'provider' };
  if (ch.kind === 'given' || ch.kind === 'field') return { field: 'given', subject: ch.cap, kind: 'capability' };
  if (ch.kind === 'event') return { field: 'when', subject: ch.cap, kind: 'capability' };
  if (ch.kind === 'then' || ch.kind === 'variant') return { field: 'then', subject: ch.cap, kind: 'capability' };
  return null;
}

/** A value as the change set's words: text as it is, a part as its JSON without the workbench's marks. @param {any} v @returns {string | null} */
const text = (v) => (v == null ? null : typeof v === 'string' ? v : JSON.stringify(v, (k, x) => (k === '_state' || k === '_edits' ? undefined : x)));
/** What is declared now and what is proposed: a field of a part says which part and field. @param {any} ch @param {'before' | 'after'} side */
function valueOf(ch, side) {
  const v = text(ch[side]);
  if (v == null || ch.kind === 'capability' || ch.kind === 'provider' || ch.verb !== 'set' || !ch.field) return v;
  return `${ch.key ? `${ch.key} ` : ''}${ch.field}: ${v}`;
}
const slug = (/** @type {string} */ s) => String(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^[^a-z]+/, '').replace(/-+$/, '') || 'x';
const cut = (/** @type {string} */ s, /** @type {number} */ n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (/** @type {Date} */ d) => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

/**
 * The change set the staged changes make, and which of them it carries.
 * @param {any[]} changes the change set panel's staged changes (js/model.js stage)
 * @param {{ serial: number, day: Date, cleared: any[], keep: Record<string, string>, blocking: number, run: string | null, words: any, by: string }} o
 *   serial the change set's number; cleared the review findings it clears (js/ontology.js clearedOf); keep the findings the person kept from
 *   coming back; blocking how many findings block a run; words the change set panel's words (surface panels.changes)
 */
export function changeSetOf(changes, o) {
  const sent = changes.filter((ch) => fieldOf(ch)), kept = changes.filter((ch) => !fieldOf(ch)).map((ch) => ch.id);
  if (!sent.length) return { changeSet: null, sent: [], kept };
  const W = o.words, first = /** @type {any} */ (fieldOf(sent[0])), cleared = o.cleared ?? [];
  const level = cleared[0]?.rule.level ?? LEVEL[/** @type {keyof LEVEL} */ (first.field)];
  const rows = sent.map((ch) => { const f = /** @type {any} */ (fieldOf(ch)); return { field: f.field, subject: f.subject, current: valueOf(ch, 'before'), proposed: valueOf(ch, 'after') }; });
  const targets = [...new Set(rows.map((r) => `${slug(r.subject)}-${LEVEL[/** @type {keyof LEVEL} */ (r.field)]}`))].map((key) => ({ key }));
  const keptRule = Object.entries(o.keep ?? {}).find(([rule]) => cleared.some((x) => x.rule.id === rule));
  const id = `cs-${String(o.serial).padStart(4, '0')}`;
  const changeSet = {
    $schema: 'contracts/change-set.schema.json',
    id,
    title: cut(fill(W.setTitle, { id, n: rows.length, subject: first.subject }), 80),
    status: 'awaiting-decision',
    finding: cleared[0]?.rule.id ?? 'none',
    level,
    subject: { id: first.subject, kind: first.kind, to: `maintenance?open=${slug(sent[0].cap)}` },
    targets,
    about: cut(fill(W.setAbout, { n: rows.length, run: o.run ? o.run.slice(0, 8) : '—', fields: rows.map((r) => `${r.field} of ${r.subject}`).join(', ') }), 600),
    changes: rows,
    checks: [
      { id: 'no-finding-blocks', title: cut(W.noBlocking, 60), line: cut(o.blocking ? fill(W.blocking, { n: o.blocking }) : W.noBlocking, 200), state: o.blocking ? 'pending' : 'passed' },
      ...cleared.map((x) => ({ id: `clears-${slug(x.rule.id)}`, title: cut(String(x.rule.title ?? x.rule.short ?? x.rule.id), 60), line: cut(fill(W.clears, { title: x.rule.short ?? x.rule.id, id: x.cap }), 200), state: 'passed' })),
    ],
    recurrence: keptRule ? { rule: keptRule[0], scope: 'catalogue', on: keptRule[1] } : {},
    drafted: dayOf(o.day),
    by: cut(o.by, 120),
  };
  return { changeSet, sent: sent.map((ch) => ch.id), kept };
}

/**
 * What the estate answered a submission: its status and code, what holds it, and each change it was sent, read back by its index to the staged
 * change it was (sent), with the code that holds it or its receipt's disposition. Only a change whose receipt is COMMITTED was applied.
 * @param {any} output the run's output @param {string[]} sent @param {string | null} [code] the code the admission or the run ended with
 */
export function answerOf(output, sent, code = null) {
  if (!output || output.contractId !== 'ontology-change-set-submission.v1')
    return { status: null, code: output?.code ?? code ?? null, holds: [], openChecks: [], changes: [], committed: [], recurrence: null, changeSetId: null };
  const changes = (output.changes ?? []).map((/** @type {any} */ c) => ({
    id: sent[c.index] ?? null, field: c.field, subject: c.subject, code: c.code ?? null,
    disposition: c.receipt?.disposition ?? null, action: c.receipt?.result?.[0]?.[0]?.action ?? null,
  }));
  const r = output.recurrence;
  return {
    status: output.status, code: output.code ?? null, holds: output.holds ?? [], openChecks: output.openChecks ?? [], changes,
    committed: changes.filter((/** @type {any} */ c) => c.disposition === 'COMMITTED' && c.id).map((/** @type {any} */ c) => c.id),
    recurrence: r ? { rule: r.rule ?? null, registered: r.registered === true, code: r.code ?? null } : null,
    changeSetId: output.changeSetId ?? null,
  };
}

/**
 * The estate with what the estate committed settled: each committed change's part is as read again (its marks cleared for that field), every
 * other staged change stays as it was. The estate given is not changed. @param {any} E @param {any[]} done @param {any} D
 */
export function settled(E, done, D) {
  const next = { ...E, circuits: { ...E.circuits } }, copied = new Set();
  for (const ch of done) {
    if (!copied.has(ch.cap) && next.circuits[ch.cap]) { next.circuits[ch.cap] = JSON.parse(JSON.stringify(next.circuits[ch.cap])); copied.add(ch.cap); }
    const item = itemOf(next, ch.cap, ch.kind, ch.key ?? null, D);
    if (!item) continue;
    if (ch.verb === 'add' && item._state === 'added') { delete item._state; continue; }
    const edits = (item._edits ?? []).filter((/** @type {string} */ f) => f !== (ch.field ?? '*'));
    if (edits.length) item._edits = edits;
    else { delete item._edits; if (item._state === 'edited') delete item._state; }
  }
  return next;
}
