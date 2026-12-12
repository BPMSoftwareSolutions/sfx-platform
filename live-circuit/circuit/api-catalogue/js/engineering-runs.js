// @ts-check
/**
 * The runs the engineering areas admit, on the person's word alone: for each step of a change, the command of data/commands.json it calls and
 * its request, held to contracts/engineering.schema.json, whole at the input's root (hostAdmissionOf, POST /workspace/runs); and what each
 * run's answer means to the model (js/engineering.js), as the `ran` it folds in. Pure: the page sends the admission and follows the run.
 *
 *   requestOf(S, D, c, step)          { command, request } for a staged or drafted change at a step: preflight, commit, plan or apply
 *   loadRequestOf(S, D)               { command, request } of Google Cloud's load test: the cost of a request chosen and every declared load
 *   admissionOf(D, q)                 the admission POST /workspace/runs takes for it
 *   ranOf(q, r, at, ms)               what a run said: { ok, run, at, ms, answer } or { ok: false, code, absent }
 *   publishedOf(S, D, id)             whether a published read names a command as served (the active generation's commands, or the estate's)
 */
import { hostAdmissionOf } from '../../workbench/js/runs.js';
import { objectOf, statementOf } from './engineering.js';
import { absentCode } from './engineering-of.js';
import { changesOf } from './gcp.js';

/** The statuses each command answers when it did what it was asked. */
const DONE = Object.freeze({
  // A batch's own error is SQL Server's answer, drawn in Messages as SSMS draws it; the batches after it ran.
  'execute-estate-sql': ['EXECUTED', 'BATCH_FAILED'],
  // A run that ended before the cancel reached it is not canceled: its own answer stands.
  'cancel-estate-sql': ['CANCELED', 'ENDED'],
  'apply-estate-sql-change': ['PREFLIGHTED', 'COMMITTED'],
  'record-estate-sql-object': ['RECORDED'],
  'plan-infrastructure-change': ['PLANNED'],
  'apply-infrastructure-change': ['APPLIED'],
  'store-engineering-credential': ['STORED'],
  // The vault's answers (contracts/engineering.schema.json): a stale write is the vault's own refusal, drawn as it answered.
  'grant-credential': ['GRANTED'],
  'rotate-credential': ['ROTATED'],
  'revoke-credential': ['REVOKED'],
  // Asked for a value, the vault answers whether the reference is stored and never discloses it: that answer is the read done.
  'read-credential-non-disclosure': ['STORED', 'NOT_STORED', 'CREDENTIAL_VALUE_NOT_DISCLOSED'],
  'roll-out-api-revision': ['SERVED'],
  'plan-gke-workload': ['PLANNED'],
  'apply-gke-workload-plan': ['APPLIED'],
  'run-declared-load-test': ['MEASURED'],
});

/**
 * The command a change's step calls and its request.
 * @param {any} S @param {any} D @param {any} c the change @param {'preflight' | 'commit' | 'plan' | 'apply'} step
 * @returns {{ command: string, request: any }}
 */
export function requestOf(S, D, c, step) {
  if (c.area === 'sql' || c.area === 'identity') {
    if (c.verb === 'record') return { command: 'record-estate-sql-object', request: { database: 'estate', object: c.full, digest: objectOf(S, D, c.key)?.digest ?? null } };
    /** @type {any} */
    const request = { database: c.db, object: c.full, type: c.type, verb: c.verb, mode: step === 'commit' ? 'commit' : 'preflight', baseDigest: c.verb === 'create' ? null : c.base ?? null, statement: statementOf(D, c), digest: c.digest };
    if (request.mode === 'commit') request.preflightRunId = c.pre?.run ?? null;
    return { command: 'apply-estate-sql-change', request };
  }
  if (c.area === 'infrastructure') {
    return step === 'plan' || step === 'preflight'
      ? { command: 'plan-infrastructure-change', request: { path: c.key, baseDigest: c.base, text: c.text, digest: c.digest } }
      : { command: 'apply-infrastructure-change', request: { path: c.key, digest: c.digest, planDigest: c.pre?.planDigest ?? null } };
  }
  if (c.area === 'gcp') {
    // A tier's change goes to the commands its steps name for its verb: a scaling tier's to the GKE workload pair, a provisioning tier's to
    // the infrastructure pair, as its tier.
    const plan = step === 'plan' || step === 'preflight';
    const command = (D.surface.engineering.steps.gcp[c.verb] ?? []).find((/** @type {any} */ s) => s.id === (plan ? 'plan' : 'apply'))?.capability;
    if (!command) throw new Error(`no command ${plan ? 'plans' : 'applies'} a ${c.verb} of ${c.key}`);
    return { command, request: plan ? { tier: c.key, digest: c.digest, changes: changesOf(D, c) } : { tier: c.key, digest: c.digest, planDigest: c.pre?.planDigest ?? null } };
  }
  if (c.area === 'releases') return { command: 'roll-out-api-revision', request: c.verb === 'release' ? { commit: c.commit } : { revision: c.to } };
  throw new Error(`no command applies a change to ${c.area}`);
}

/** Google Cloud's load test and its request: the cost of a request it plays at and every load the strategy declares, in order. @param {any} S @param {any} D */
export const loadRequestOf = (S, D) => ({ command: D.kinds.areas.verbs.load.capability, request: { cost: S.form?.cost ?? S.G.cost, loads: D.scale.load.loads.map((/** @type {any} */ l) => l.id) } });

/** The admission POST /workspace/runs takes for a command: the request whole, at the input's root. @param {any} D @param {{ command: string, request: any }} q */
export const admissionOf = (D, q) => hostAdmissionOf(q.command, D.commands.namespace, q.request);

/**
 * What a run said, as the model folds it in: done, with its answer; refused, with the code its answer gives; or not run, with the code the
 * admission or the run answered, and whether that code says the command is not published.
 * @param {any} D @param {{ command: string }} q @param {{ runId?: string, output?: any, code?: string | null }} r @param {string} at @param {number} ms
 */
export function ranOf(D, q, r, at, ms) {
  const answer = r.output ?? null;
  const done = /** @type {Record<string, string[]>} */ (DONE)[q.command] ?? [];
  if (answer && done.includes(answer.status)) return { ok: true, run: /** @type {string} */ (r.runId), at, ms, answer, code: null, absent: false };
  const code = answer?.code ?? (answer?.status ? String(answer.status) : null) ?? r.code ?? 'RUN_UNFINISHED';
  return { ok: false, run: r.runId ?? null, at, ms, answer, code, absent: !answer && absentCode(D, r.code) };
}

/**
 * Whether a published read names a command as served: the commands of the catalogue's active generation where its receipts carry them, or
 * the estate's capabilities. Unread is not served: a credential's value is sent only to a command a read says is served.
 * @param {any} S @param {any} D @param {string} id
 */
export function publishedOf(S, D, id) {
  const active = (S.gens ?? []).find((/** @type {any} */ g) => g.id === S.pointer);
  return !!active?.commands?.includes(id) || (D.estate ?? []).includes(id);
}
