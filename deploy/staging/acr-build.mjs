// Build attempts have explicit ACR identities. Only a confirmed failed FROM
// pull with a transport error may be retried; uncertain submissions never are.
import { az, read, write, sleep, classified } from './common.mjs';

const terminal = new Set(['Succeeded', 'Failed', 'Canceled', 'Error', 'Timeout']);
export function submittedRunId(response, diagnostic) {
  // Azure CLI's generic --no-wait handler suppresses JSON output in some
  // versions. Its queue receipt still identifies this submission on stderr.
  // Never infer identity from the registry's latest run (other builds can race).
  const receipts = [...String(diagnostic?.stderr ?? '').matchAll(/^(?:WARNING: )?Queued a build with ID: ([a-z0-9]+)\s*$/gmi)].map(match => match[1]);
  if (typeof response === 'string' && /^[a-z0-9]+$/i.test(response)) receipts.push(response);
  const identities = [...new Set(receipts)];
  return identities.length === 1 ? identities[0] : null;
}
export function pullTransportFailure(log) {
  const step = [...String(log).matchAll(/^Step \d+\/\d+ : (.+)$/gm)].at(-1);
  if (!step?.[1].startsWith('FROM ')) return null;
  const line = String(log).slice(step.index).split(/\r?\n/).find(line => /(?:Get|Head) "https:\/\//.test(line)
    && /Client\.Timeout exceeded while awaiting headers|TLS handshake timeout|connection reset by peer|temporary failure in name resolution/i.test(line));
  return line?.slice(0, 1000) ?? null;
}

export async function buildCompositeImage({ registry, image, componentsImage, context }, dependencies = {}) {
  const call = dependencies.az ?? az, save = dependencies.write ?? write, load = dependencies.read ?? read;
  const wait = dependencies.sleep ?? sleep, now = dependencies.now ?? Date.now;
  const report = dependencies.report ?? console.log;
  const attempts = [], record = () => save('acr-build.json', { registry, image, attempts });
  const failure = (classification, code, attempt, detail) => classified(classification, code,
    `ACR run ${attempt.runId ?? 'unconfirmed'}: ${detail}; see acr-build.json and ${attempt.logFile ?? attempt.submitFile}`);
  for (let number = 1; number <= 2; number++) {
    const attempt = { number, submitFile: `acr-build-${number}-submit.json`, status: 'Submitting' };
    attempts.push(attempt); record();
    let id;
    try {
      // Query only the run identity: the full submission response can contain
      // a signed source URL. No credentials or secret build arguments are used.
      const response = await call(['acr', 'build', '-r', registry, '-t', image, '--platform', 'linux/amd64',
        '--build-arg', 'COMPONENTS_IMAGE=' + componentsImage, '--no-wait', '--no-logs', '--query', 'runId', context],
      { publicDiagnostic: attempt.submitFile, showWarnings: true });
      id = submittedRunId(response, load(attempt.submitFile));
    } catch {
      attempt.status = 'SubmissionUnconfirmed'; record();
      throw failure('unclassified', 'ACR_BUILD_SUBMISSION_UNCONFIRMED', attempt, 'submission outcome unknown; no resubmission');
    }
    if (typeof id !== 'string' || !/^[a-z0-9]+$/i.test(id)) {
      attempt.status = 'SubmissionUnconfirmed'; record();
      throw failure('unclassified', 'ACR_BUILD_ID_REQUIRED', attempt, 'no valid build identity returned; no resubmission');
    }
    attempt.runId = id; attempt.status = 'Queued'; record(); report(`ACR build ${number}/2: ${id}`);
    const deadline = now() + 900000;
    while (!terminal.has(attempt.status)) {
      if (now() >= deadline) {
        attempt.status = 'ObservationDeadlineExceeded'; record();
        throw failure('dependency-unavailable', 'ACR_BUILD_OBSERVATION_TIMEOUT', attempt, 'completion not confirmed; no resubmission');
      }
      let state;
      try {
        state = await call(['acr', 'task', 'show-run', '-r', registry, '--run-id', id,
          '--query', '{runId:runId,status:status,createTime:createTime,finishTime:finishTime}'],
        { publicDiagnostic: `acr-build-${number}-status.json`, timeout: 60000 });
      } catch {
        attempt.observationError = 'ACR_STATUS_UNAVAILABLE'; record();
        throw failure('dependency-unavailable', 'ACR_BUILD_STATUS_UNAVAILABLE', attempt, 'status unavailable; no resubmission');
      }
      if (state?.runId !== id || !['Queued', 'Started', 'Running', ...terminal].includes(state.status)) {
        attempt.observationError = 'ACR_STATUS_INVALID'; record();
        throw failure('unclassified', 'ACR_BUILD_STATUS_INVALID', attempt, 'unexpected build identity or status; no resubmission');
      }
      attempt.status = state.status; attempt.finishedAt = state.finishTime ?? null; record();
      // Poll an explicit completion condition. Elapsed time never proves success.
      if (!terminal.has(attempt.status)) await wait(3000);
    }
    attempt.logFile = `acr-build-${number}-log.json`;
    let log;
    try {
      log = await call(['acr', 'task', 'logs', '-r', registry, '--run-id', id],
        { publicDiagnostic: attempt.logFile, timeout: 60000 });
    } catch {
      attempt.logError = 'ACR_LOG_UNAVAILABLE'; record();
      throw failure('dependency-unavailable', 'ACR_BUILD_LOG_UNAVAILABLE', attempt, `${attempt.status}; build log unavailable; no resubmission`);
    }
    attempt.pullTransportError = attempt.status === 'Failed' ? pullTransportFailure(log) : null; record();
    if (attempt.status === 'Succeeded') { report(`ACR build ${id} succeeded; log: ${attempt.logFile}`); return { runId: id, attempts }; }
    if (attempt.pullTransportError && number < 2) {
      report(`ACR build ${id} failed pulling an image: ${attempt.pullTransportError}\nRetrying the confirmed failed build once.`);
      continue;
    }
    throw failure(attempt.pullTransportError ? 'dependency-unavailable' : 'unclassified', 'ACR_BUILD_FAILED', attempt,
      attempt.pullTransportError ?? attempt.status);
  }
}
