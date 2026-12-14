// @ts-check
/**
 * One question to a model, as any board asks it: the governed ask-model command, admitted on the person's press and followed to its answer.
 * An answer counts only where it is this question's own. Nothing is asked that could hold a credential.
 *
 *   questionFor(role, lineage, messages, subject)   the admission of one question, its identity its own words'
 *   modelReply(output, admission, outcome)          the model's value; null where it was not in the form asked for; undefined for none of ours
 *   holdsCredential(text), redacted(value)          text that could hold one, and a value with each withheld
 *   classifiedIn(value)                             a member that says it is classified, or names a secret
 *   askModel(admission, signal)                     the run, followed: { runId, output } or { runId?, code }
 */
import { hostAdmissionOf, RUNS, started } from '../../workbench/js/runs.js';
import { readEventStream } from '../../observe-panel.js';
import { canonical, sha256 } from './declaration.js';

/** Text that could hold a credential: a literal given to a name that says so, a bearer, a key block, a connection string, a token's form. */
const CREDENTIAL = [
  /\b(?:pass(?:word|wd)?|secret|token|api[-_]?key|credential|authorization)\w*["'`]?\s*[:=]\s*["'`][^"'`\s]{6,}["'`]/i,
  /\bbearer\s+[A-Za-z0-9._~+/-]{16,}/i, /-----BEGIN [A-Z ]*KEY-----/, /\b(?:AccountKey|Password|Pwd)=[^;\s]{4,}/i,
  /\b(?:gh[pousr]_|sk-|xox[abprs]-|AKIA|eyJ)[A-Za-z0-9_-]{12,}/,
];
/** @param {string} text */
export const holdsCredential = (text) => CREDENTIAL.some((form) => form.test(text));
/** The same with each text that could hold one withheld. @param {any} v @returns {any} */
export const redacted = (v) => (typeof v === 'string' ? CREDENTIAL.reduce((s, form) => s.replace(new RegExp(form.source, form.flags + 'g'), '(withheld)'), v) : Array.isArray(v) ? v.map(redacted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redacted(x)])) : v);
/** A member that says its value is classified, or names a secret. @param {any} x */
export const sensitive = (x) => !!x && typeof x === 'object' && (
  !!x['x-classification'] || !!x.schema?.['x-classification'] ||
  Object.keys(x).some((key) => /^(secret|credential|password|token|classified)(value)?$/i.test(key))
);
/** @param {any} v @returns {boolean} */
export const classifiedIn = (v) => sensitive(v) || (!!v && typeof v === 'object' && Object.values(v).some(classifiedIn));

/** @param {string} capability @param {string[]} lineage the runs this question follows @param {any[]} messages @param {string} subject what it is about */
export function questionFor(capability, lineage, messages, subject) {
  const requestId = sha256(canonical({ subject, lineage, messages }));
  return hostAdmissionOf(capability, RUNS.namespace, { requestId, requestLineage: [...lineage], modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', temperature: 0 } } });
}

/** @param {any} output @param {any} admission @param {string} outcome the contract the command answers in */
export function modelReply(output, admission, outcome) {
  const result = output?.contractId === outcome ? output.payload : output;
  if (result?.carrierType !== 'governed-model-response-evidence.v1' || result.requestId !== admission.input.requestId ||
      result.receipt?.requestId !== result.requestId || canonical(result.receipt.requestLineage) !== canonical(admission.input.requestLineage) ||
      (result.receipt.httpStatus != null && result.receipt.httpStatus !== 200) ||
      result.response?.format !== 'json') return undefined;
  if (result.disposition === 'RESPONSE_FORMAT_NOT_SATISFIED') return null;
  if (result.disposition !== 'MODEL_RESPONSE_OBTAINED' || !result.response.structuredValue) return undefined;
  return result.response.structuredValue;
}

/** @param {any} admission @param {AbortSignal} signal */
export function askModel(admission, signal) {
  const options = /** @type {const} */ ({ credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
  const call = async (/** @type {string} */ path, init = {}) => {
    signal.throwIfAborted();
    const response = await fetch(path, { ...options, ...init, signal });
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  const stream = async (/** @type {string} */ path, /** @type {any} */ on, /** @type {AbortSignal} */ stop) =>
    readEventStream(await fetch(path, { ...options, signal: AbortSignal.any([signal, stop]) }), on);
  return started(call, stream, admission, undefined, (ms) => { signal.throwIfAborted(); return new Promise((done) => setTimeout(done, ms)); });
}
