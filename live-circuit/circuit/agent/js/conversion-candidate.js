// @ts-check
// What answers the Prepare conversion candidate circuit on the page (agent/js/prepare-conversion-candidate.sej.json, written from
// frontend/data/interface/prepare-conversion-candidate.v1.feature): the runs made for the signed-in engineer, and where its answer is kept.
// The circuit decides what is read, what is written and why it stops. Nothing is decided here.
import { sha256 } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { inputAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { resolvedPort } from './page-provider.js';
import { PROVIDERS, bindingOf, candidateFile } from './project-verbs.js';

/** What a document kept under the project, or read back from it, is said to be doing. @param {any} request */
export const KEEPS = (request) => (request.operation === 'keep' ? 'Saving ' : 'Checking ') + request.kind;

/** Each run a circuit's provider makes for the signed-in engineer: its declaration read once, its request held to it, and the first failure kept
 * so the person sees why, not only that the circuit stopped.
 * @param {{ read: (path: string) => Promise<any>, invoke: (admission: any, says: string) => Promise<any> }} io */
export function askEstate(io) {
  /** @type {Map<string, Promise<any>>} */ const ports = new Map();
  /** @type {any} */ let failed = null;
  const portOf = (/** @type {string} */ provider) => { if (!ports.has(provider)) ports.set(provider, resolvedPort(provider, io.read)); return ports.get(provider); };
  const ask = (/** @type {string} */ provider, /** @type {(request: any) => string} */ says) => async (/** @type {any} */ request) => {
    try {
      const { input } = await portOf(provider), admission = inputAdmissionOf(provider, RUNS.namespace, input, request);
      if (validate(input.schema, admission.input).length) throw Error('Request does not match ' + input.contract);
      const run = await io.invoke(admission, says(request));
      if (!run.output) throw Error(provider + ' · ' + (run.code ?? 'RUN_FAILED'));
      return run.output;
    } catch (err) { failed ??= err; throw err; }
  };
  return { ask, portOf, failed: () => failed };
}

const linesOf = (/** @type {any} */ o) => (!o.line ? '' : o.end > o.line ? `lines ${o.line} to ${o.end}` : 'line ' + o.line);
/** Where a pass stands, as the engineer reads it: what is read, what is written, then each range left with its file, its lines and why.
 * @param {any} answer */
function saysOf({ counts, features, open }) {
  const left = Map.groupBy(open, (/** @type {any} */ o) => o.path + ' · ' + o.reason);
  return [`Files read: ${counts.read} of ${counts.files}`, ...(features.length ? ['Features written: ' + features.length] : []),
    ...[...left.values()].map(([o, ...more]) => [o.path, [o, ...more].map(linesOf).filter(Boolean).join(', '), o.reason].filter(Boolean).join(' · '))].join('\n');
}

// @capability:prepare-conversion-candidate.v1 @scenario:prepare @scenario:read-on @scenario:name-gaps @scenario:not-read @scenario:entry-not-read
//   @scenario:nothing-starts @scenario:not-kept
// @capability:view-project-file.v1 @scenario:transform-from-code
/** Read the import by rule, a pass at a time, until nothing is left. Then keep the candidate's index beside the binding that names it, together.
 * @param {any} D the imported repository
 * @param {{ read: (path: string) => Promise<any>, invoke: (admission: any, says: string) => Promise<any>, keep: (edits: any[]) => Promise<any>,
 *   passed: (says: string) => void }} io
 * @returns {Promise<string>} the project's provider file as it now stands */
export async function prepareCandidate(D, io) {
  const { repo, commit, entry } = D.project.from, files = Object.entries(D.code).map(([path, text]) => ({ path, text }));
  const { prepareConversionCandidate } = await openSej('agent/js/prepare-conversion-candidate.sej.json');
  const estate = askEstate(io), { ask } = estate;
  const providers = {
    'sql-database-reader': ask('sql-database-reader', () => 'Pinning the imported files'),
    'extract-file-mechanics': ask('extract-file-mechanics', (request) => 'Reading ' + request.path),
    'project-store-v2': ask('project-store-v2', KEEPS),
  };
  /** @type {any} */ let answer = { read: [] };
  do {
    try { answer = await prepareConversionCandidate(D.project.id, repo, commit, entry, files, answer.read, providers); } catch (err) { throw estate.failed() ?? err; }
    io.passed(saysOf(answer));
  } while (answer.status === 'MORE_TO_READ');
  if (answer.status !== 'PREPARED') throw Error(answer.why);
  const file = JSON.parse(D.providerText);
  file.verbs.transform = { ...bindingOf(D, 'transform'), candidate: sha256(answer.index + '\n') };
  const providerText = JSON.stringify(file, null, 2) + '\n';
  await io.keep([{ file: candidateFile(D), write: [answer.index] }, { file: PROVIDERS, write: providerText.trimEnd().split('\n') }]);
  return providerText;
}
